import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Role } from "@prisma/client";
import { prisma } from "../db";
import { config } from "../config";
import { HttpError, wrap } from "../middleware/error";
import { requireAuth } from "../middleware/auth";
import { generateOtp, sendOtp } from "../utils/otp";
import { hashToken, signAccess, signRefresh, verifyRefresh } from "../utils/jwt";

const r = Router();

const phone = z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number");

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Name is too short").max(60),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    phone,
    password: z.string().min(6, "Password must be at least 6 characters").max(100),
    role: z.enum(["CUSTOMER", "PROVIDER"]),
    provider: z
      .object({
        trade: z.enum(["ELECTRICIAN", "MECHANIC"]),
        skills: z.array(z.string().trim().min(1)).min(1, "Add at least one skill").max(10),
        pricePerVisit: z.number().int().min(50, "Minimum price is 50").max(10000),
        area: z.string().trim().min(2, "Enter your service area"),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        yearsExp: z.number().int().min(0).max(60).default(1),
        bio: z.string().max(400).default(""),
      })
      .optional(),
  })
  .refine((d) => d.role !== "PROVIDER" || !!d.provider, { message: "Provider details are required", path: ["provider"] });

async function createAndSendOtp(userId: string, phoneNo: string) {
  const code = generateOtp();
  await prisma.otp.deleteMany({ where: { userId } });
  await prisma.otp.create({
    data: { userId, codeHash: hashToken(code), expiresAt: new Date(Date.now() + 10 * 60 * 1000) },
  });
  try {
    await sendOtp(phoneNo, code);
  } catch (e) {
    console.error("OTP delivery failed:", e);
    throw new HttpError(502, "Could not send the OTP right now. Please try again.");
  }
  return config.exposeDevOtp ? code : undefined;
}

async function issueTokens(user: { id: string; role: Role }) {
  const accessToken = signAccess(user.id, user.role);
  const refreshToken = signRefresh(user.id);
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: hashToken(refreshToken), expiresAt: new Date(Date.now() + 7 * 864e5) },
  });
  // Opportunistic cleanup of expired tokens
  await prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  return { accessToken, refreshToken };
}

async function loadMe(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, include: { provider: true } });
  if (!u) throw new HttpError(401, "Account not found");
  const { passwordHash: _ph, ...safe } = u;
  return safe;
}

r.post(
  "/register",
  wrap(async (req, res) => {
    const d = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(d.password, 10);
    const user = await prisma.user.create({
      data: {
        name: d.name,
        email: d.email,
        phone: d.phone,
        passwordHash,
        role: d.role,
        ...(d.role === "PROVIDER" && d.provider
          ? { provider: { create: { ...d.provider, availability: "OFFLINE" as const } } }
          : {}),
      },
    });
    const devOtp = await createAndSendOtp(user.id, user.phone);
    res.status(201).json({ userId: user.id, devOtp });
  })
);

r.post(
  "/resend-otp",
  wrap(async (req, res) => {
    const { userId } = z.object({ userId: z.string() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.phoneVerified) throw new HttpError(400, "Nothing to verify");
    const devOtp = await createAndSendOtp(user.id, user.phone);
    res.json({ ok: true, devOtp });
  })
);

r.post(
  "/verify-otp",
  wrap(async (req, res) => {
    const { userId, code } = z.object({ userId: z.string(), code: z.string().length(6, "Enter the 6-digit code") }).parse(req.body);
    const otp = await prisma.otp.findFirst({ where: { userId } });
    if (!otp || otp.expiresAt < new Date()) throw new HttpError(400, "Code expired. Request a new one.");
    if (otp.attempts >= 5) {
      await prisma.otp.delete({ where: { id: otp.id } });
      throw new HttpError(429, "Too many attempts. Request a new code.");
    }
    if (otp.codeHash !== hashToken(code)) {
      await prisma.otp.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw new HttpError(400, "Incorrect code");
    }
    await prisma.otp.deleteMany({ where: { userId } });
    const user = await prisma.user.update({ where: { id: userId }, data: { phoneVerified: true } });
    const tokens = await issueTokens(user);
    res.json({ ...tokens, user: await loadMe(user.id) });
  })
);

r.post(
  "/login",
  wrap(async (req, res) => {
    const d = z
      .object({ email: z.string().trim().toLowerCase().email("Enter a valid email"), password: z.string().min(1, "Enter your password") })
      .parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: d.email } });
    if (!user || !(await bcrypt.compare(d.password, user.passwordHash))) throw new HttpError(401, "Invalid email or password");
    if (!user.phoneVerified) {
      const devOtp = await createAndSendOtp(user.id, user.phone);
      throw new HttpError(403, "Verify your phone number to continue", "OTP_REQUIRED", { userId: user.id, devOtp });
    }
    const tokens = await issueTokens(user);
    res.json({ ...tokens, user: await loadMe(user.id) });
  })
);

r.post(
  "/refresh",
  wrap(async (req, res) => {
    const { refreshToken } = z.object({ refreshToken: z.string() }).parse(req.body);
    let sub: string;
    try {
      sub = verifyRefresh(refreshToken).sub;
    } catch {
      throw new HttpError(401, "Session expired");
    }
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
    if (!stored || stored.expiresAt < new Date() || stored.userId !== sub) throw new HttpError(401, "Session expired");
    await prisma.refreshToken.delete({ where: { id: stored.id } }); // rotate
    const user = await prisma.user.findUnique({ where: { id: sub } });
    if (!user) throw new HttpError(401, "Account not found");
    res.json(await issueTokens(user));
  })
);

r.post(
  "/logout",
  wrap(async (req, res) => {
    const { refreshToken } = z.object({ refreshToken: z.string().optional() }).parse(req.body);
    if (refreshToken) await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(refreshToken) } });
    res.json({ ok: true });
  })
);

r.get(
  "/me",
  requireAuth,
  wrap(async (req, res) => {
    res.json(await loadMe(req.user!.id));
  })
);

export default r;

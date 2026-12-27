import { Router } from "express";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { config } from "../config";
import { HttpError, wrap } from "../middleware/error";
import { requireAuth, requireRole } from "../middleware/auth";
import { distanceKm } from "../utils/haversine";
import { publicProvider } from "../services/serialize";
import { broadcast, emitToUser } from "../socket";

const r = Router();
const withUser = { user: { select: { id: true, name: true } } } satisfies Prisma.ProviderProfileInclude;

if (config.cloudinary.enabled) {
  cloudinary.config({ cloud_name: config.cloudinary.name, api_key: config.cloudinary.key, api_secret: config.cloudinary.secret });
}
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^(image\/|application\/pdf)/.test(file.mimetype)),
});
function uploadBuffer(buf: Buffer): Promise<string> {
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: "fixnow/id-docs", resource_type: "auto" }, (err, result) =>
        err || !result ? reject(err ?? new Error("Upload failed")) : resolve(result.secure_url)
      )
      .end(buf);
  });
}

const searchSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radius: z.coerce.number().min(1).max(200).default(25),
  trade: z.enum(["ELECTRICIAN", "MECHANIC"]).optional(),
  q: z.string().trim().max(60).optional(),
  available: z.enum(["true", "false"]).optional(),
  sort: z.enum(["distance", "rating", "price"]).default("distance"),
});

// GET /api/providers - nearby search (bounding box in SQL, Haversine in code)
r.get(
  "/",
  wrap(async (req, res) => {
    const q = searchSchema.parse(req.query);
    const where: Prisma.ProviderProfileWhereInput = { verification: "VERIFIED" };
    if (q.trade) where.trade = q.trade;
    if (q.available === "true") where.availability = "ONLINE";

    const hasGeo = q.lat !== undefined && q.lng !== undefined;
    if (hasGeo) {
      const dLat = q.radius / 111;
      const dLng = q.radius / (111 * Math.max(Math.cos((q.lat! * Math.PI) / 180), 0.01));
      where.lat = { gte: q.lat! - dLat, lte: q.lat! + dLat };
      where.lng = { gte: q.lng! - dLng, lte: q.lng! + dLng };
    }

    const rows = await prisma.providerProfile.findMany({ where, include: withUser, take: 300 });
    const needle = q.q?.toLowerCase();
    const list = rows
      .map((p) => ({ p, d: hasGeo ? distanceKm(q.lat!, q.lng!, p.lat, p.lng) : undefined }))
      .filter(
        (x) =>
          (x.d === undefined || x.d <= q.radius) &&
          (!needle || `${x.p.user.name} ${x.p.area} ${x.p.skills.join(" ")}`.toLowerCase().includes(needle))
      );

    list.sort((a, b) => {
      if (q.sort === "price") return a.p.pricePerVisit - b.p.pricePerVisit;
      if (q.sort === "rating" || a.d === undefined || b.d === undefined) return b.p.ratingAvg - a.p.ratingAvg;
      return a.d - b.d;
    });

    res.json(list.map((x) => publicProvider(x.p, x.d !== undefined ? Math.round(x.d * 10) / 10 : undefined)));
  })
);

// ---- Provider's own profile (must be registered before "/:id") ----
const patchSchema = z.object({
  availability: z.enum(["ONLINE", "BUSY", "OFFLINE"]).optional(),
  bio: z.string().max(400).optional(),
  skills: z.array(z.string().trim().min(1)).min(1, "Add at least one skill").max(10).optional(),
  pricePerVisit: z.number().int().min(50).max(10000).optional(),
  area: z.string().trim().min(2).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  yearsExp: z.number().int().min(0).max(60).optional(),
});

r.get(
  "/me",
  requireAuth,
  requireRole("PROVIDER"),
  wrap(async (req, res) => {
    const p = await prisma.providerProfile.findUnique({ where: { userId: req.user!.id } });
    if (!p) throw new HttpError(404, "Profile not found");
    res.json(p);
  })
);

r.patch(
  "/me",
  requireAuth,
  requireRole("PROVIDER"),
  wrap(async (req, res) => {
    const data = patchSchema.parse(req.body);
    const p = await prisma.providerProfile.update({ where: { userId: req.user!.id }, data });
    if (data.availability) broadcast("provider:availability", { id: p.id, availability: p.availability });
    res.json(p);
  })
);

r.post(
  "/me/id-document",
  requireAuth,
  requireRole("PROVIDER"),
  upload.single("file"),
  wrap(async (req, res) => {
    if (!config.cloudinary.enabled) throw new HttpError(501, "Uploads are not configured on this server (set CLOUDINARY_* env vars)");
    if (!req.file) throw new HttpError(400, "Attach an image or PDF (max 5 MB)");
    const url = await uploadBuffer(req.file.buffer);
    const p = await prisma.providerProfile.update({
      where: { userId: req.user!.id },
      data: { idDocUrl: url, verification: "PENDING" },
    });
    res.json(p);
  })
);

r.get(
  "/me/calls",
  requireAuth,
  requireRole("PROVIDER"),
  wrap(async (req, res) => {
    const me = await prisma.providerProfile.findUnique({ where: { userId: req.user!.id } });
    if (!me) throw new HttpError(404, "Profile not found");
    const calls = await prisma.callRequest.findMany({
      where: { providerId: me.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { customer: { select: { id: true, name: true } } },
    });
    res.json(calls);
  })
);

r.patch(
  "/me/calls/:id/done",
  requireAuth,
  requireRole("PROVIDER"),
  wrap(async (req, res) => {
    const me = await prisma.providerProfile.findUnique({ where: { userId: req.user!.id } });
    if (!me) throw new HttpError(404, "Profile not found");
    await prisma.callRequest.updateMany({ where: { id: req.params.id, providerId: me.id }, data: { status: "DONE" } });
    res.json({ ok: true });
  })
);

// ---- Public profile ----
r.get(
  "/:id",
  wrap(async (req, res) => {
    const p = await prisma.providerProfile.findUnique({ where: { id: req.params.id }, include: withUser });
    if (!p || p.verification !== "VERIFIED") throw new HttpError(404, "Professional not found");
    const reviews = await prisma.review.findMany({
      where: { providerId: p.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { customer: { select: { name: true } } },
    });
    res.json({ ...publicProvider(p), reviews });
  })
);

r.post(
  "/:id/call-request",
  requireAuth,
  requireRole("CUSTOMER"),
  wrap(async (req, res) => {
    const p = await prisma.providerProfile.findUnique({ where: { id: req.params.id } });
    if (!p || p.verification !== "VERIFIED") throw new HttpError(404, "Professional not found");
    const recent = await prisma.callRequest.findFirst({
      where: { customerId: req.user!.id, providerId: p.id, status: "PENDING", createdAt: { gt: new Date(Date.now() - 10 * 60 * 1000) } },
    });
    if (recent) throw new HttpError(409, "You already requested a call a moment ago");
    const call = await prisma.callRequest.create({ data: { customerId: req.user!.id, providerId: p.id } });
    const me = await prisma.user.findUnique({ where: { id: req.user!.id }, select: { name: true } });
    emitToUser(p.userId, "call:requested", { id: call.id, customerName: me?.name ?? "A customer" });
    res.status(201).json({ ok: true });
  })
);

export default r;

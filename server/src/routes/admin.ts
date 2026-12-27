import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { HttpError, wrap } from "../middleware/error";
import { requireAuth, requireRole } from "../middleware/auth";

const r = Router();
r.use(requireAuth, requireRole("ADMIN"));

r.get(
  "/stats",
  wrap(async (_req, res) => {
    const [customers, providers, pending, bookings, completed, openDisputes, revenue] = await Promise.all([
      prisma.user.count({ where: { role: "CUSTOMER" } }),
      prisma.providerProfile.count(),
      prisma.providerProfile.count({ where: { verification: "PENDING" } }),
      prisma.booking.count(),
      prisma.booking.count({ where: { status: "COMPLETED" } }),
      prisma.dispute.count({ where: { status: "OPEN" } }),
      prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
    ]);
    res.json({ customers, providers, pending, bookings, completed, openDisputes, revenue: revenue._sum.amount ?? 0 });
  })
);

r.get(
  "/providers",
  wrap(async (req, res) => {
    const status = z.enum(["PENDING", "VERIFIED", "REJECTED"]).optional().parse(req.query.status);
    const rows = await prisma.providerProfile.findMany({
      where: status ? { verification: status } : {},
      include: { user: { select: { id: true, name: true, email: true, phone: true, createdAt: true } } },
      orderBy: { user: { createdAt: "desc" } },
      take: 200,
    });
    res.json(rows);
  })
);

r.patch(
  "/providers/:id/verification",
  wrap(async (req, res) => {
    const { verification } = z.object({ verification: z.enum(["VERIFIED", "REJECTED", "PENDING"]) }).parse(req.body);
    const p = await prisma.providerProfile.update({
      where: { id: req.params.id },
      data: { verification, ...(verification !== "VERIFIED" ? { availability: "OFFLINE" as const } : {}) },
    });
    res.json(p);
  })
);

r.get(
  "/disputes",
  wrap(async (_req, res) => {
    const rows = await prisma.dispute.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        raisedBy: { select: { name: true } },
        booking: { select: { id: true, issue: true, price: true, provider: { select: { user: { select: { name: true } } } } } },
      },
    });
    res.json(rows);
  })
);

r.patch(
  "/disputes/:id/resolve",
  wrap(async (req, res) => {
    const d = await prisma.dispute.update({ where: { id: req.params.id }, data: { status: "RESOLVED" } }).catch(() => null);
    if (!d) throw new HttpError(404, "Dispute not found");
    res.json(d);
  })
);

r.get(
  "/bookings",
  wrap(async (_req, res) => {
    const rows = await prisma.booking.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        customer: { select: { name: true } },
        provider: { select: { user: { select: { name: true } } } },
      },
    });
    res.json(rows);
  })
);

export default r;

import { Router } from "express";
import { BookingStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { HttpError, wrap } from "../middleware/error";
import { requireAuth, requireRole } from "../middleware/auth";
import { emitToUser } from "../socket";
import { bookingInclude, serializeBooking } from "../services/serialize";
import { dispatch } from "../services/dispatch";

const r = Router();
r.use(requireAuth);

const createSchema = z.object({
  providerId: z.string(),
  issue: z.string().trim().min(4, "Describe the issue").max(500),
  address: z.string().trim().min(4, "Enter the service address").max(200),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  scheduledAt: z.coerce.date(),
  urgent: z.boolean().default(false),
});

r.post(
  "/",
  requireRole("CUSTOMER"),
  wrap(async (req, res) => {
    const { providerId, ...d } = createSchema.parse(req.body);
    if (d.scheduledAt.getTime() < Date.now() - 5 * 60 * 1000) throw new HttpError(400, "Pick a time in the future");
    const provider = await prisma.providerProfile.findUnique({ where: { id: providerId } });
    if (!provider || provider.verification !== "VERIFIED") throw new HttpError(404, "Professional not found");
    if (provider.availability === "OFFLINE") throw new HttpError(400, "This professional is offline right now");
    const booking = await prisma.booking.create({
      data: { ...d, customerId: req.user!.id, providerId: provider.id, trade: provider.trade, price: provider.pricePerVisit },
      include: bookingInclude,
    });
    const payload = serializeBooking(booking);
    emitToUser(provider.userId, "booking:new", payload);
    res.status(201).json(payload);
  })
);

// Emergency SOS: auto-dispatch to the nearest available pro (cascades on timeout/reject)
r.post(
  "/sos",
  requireRole("CUSTOMER"),
  wrap(async (req, res) => {
    const d = z
      .object({
        trade: z.enum(["ELECTRICIAN", "MECHANIC"]),
        issue: z.string().trim().min(4, "Describe what happened").max(500),
        address: z.string().trim().min(2).max(200).default("Shared live location"),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      })
      .parse(req.body);
    const active = await prisma.booking.findFirst({ where: { customerId: req.user!.id, sos: true, status: "REQUESTED" } });
    if (active) throw new HttpError(409, "You already have an active SOS request");
    const b = await prisma.booking.create({
      data: { ...d, customerId: req.user!.id, scheduledAt: new Date(), urgent: true, sos: true },
    });
    await dispatch(b.id);
    const full = await prisma.booking.findUnique({ where: { id: b.id }, include: bookingInclude });
    res.status(201).json(serializeBooking(full!));
  })
);

r.get(
  "/mine",
  requireRole("CUSTOMER", "PROVIDER"),
  wrap(async (req, res) => {
    let where;
    if (req.user!.role === "CUSTOMER") {
      where = { customerId: req.user!.id };
    } else {
      const me = await prisma.providerProfile.findUnique({ where: { userId: req.user!.id } });
      if (!me) throw new HttpError(404, "Profile not found");
      where = { providerId: me.id };
    }
    const rows = await prisma.booking.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: bookingInclude });
    res.json(rows.map(serializeBooking));
  })
);

r.get(
  "/:id",
  wrap(async (req, res) => {
    const b = await prisma.booking.findUnique({ where: { id: req.params.id }, include: bookingInclude });
    if (!b || (b.customerId !== req.user!.id && b.provider?.user.id !== req.user!.id)) throw new HttpError(404, "Booking not found");
    res.json(serializeBooking(b));
  })
);

const providerFlow: Partial<Record<BookingStatus, BookingStatus[]>> = {
  REQUESTED: ["ACCEPTED", "REJECTED"],
  ACCEPTED: ["ON_THE_WAY"],
  ON_THE_WAY: ["COMPLETED"],
};

r.patch(
  "/:id/status",
  wrap(async (req, res) => {
    const { status } = z.object({ status: z.enum(["ACCEPTED", "REJECTED", "ON_THE_WAY", "COMPLETED", "CANCELLED"]) }).parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: req.params.id }, include: bookingInclude });
    if (!b) throw new HttpError(404, "Booking not found");

    const isCustomer = b.customerId === req.user!.id;
    const isProvider = b.provider?.user.id === req.user!.id;
    if (!isCustomer && !isProvider) throw new HttpError(404, "Booking not found");

    if (isProvider) {
      if (!(providerFlow[b.status] ?? []).includes(status)) throw new HttpError(400, `Cannot move from ${b.status} to ${status}`);
    } else if (!(status === "CANCELLED" && (b.status === "REQUESTED" || b.status === "ACCEPTED"))) {
      throw new HttpError(400, "You can only cancel a booking before the job starts");
    }

    // SOS rejected -> offer to the next nearest pro instead of failing the request
    if (isProvider && status === "REJECTED" && b.sos) {
      await prisma.booking.update({ where: { id: b.id }, data: { providerId: null } });
      await dispatch(b.id);
      return res.json({ ok: true });
    }

    const updated = await prisma.booking.update({ where: { id: b.id }, data: { status }, include: bookingInclude });
    if (status === "COMPLETED" && b.providerId) {
      await prisma.providerProfile.update({ where: { id: b.providerId }, data: { jobsDone: { increment: 1 } } });
    }
    const payload = serializeBooking(updated);
    emitToUser(updated.customerId, "booking:update", payload);
    if (updated.provider) emitToUser(updated.provider.user.id, "booking:update", payload);
    res.json(payload);
  })
);

r.post(
  "/:id/dispute",
  requireRole("CUSTOMER"),
  wrap(async (req, res) => {
    const { reason } = z.object({ reason: z.string().trim().min(10, "Please explain the problem (10+ characters)").max(1000) }).parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!b || b.customerId !== req.user!.id) throw new HttpError(404, "Booking not found");
    if (b.status === "REQUESTED") throw new HttpError(400, "You can only dispute accepted or completed jobs");
    const dispute = await prisma.dispute.create({ data: { bookingId: b.id, raisedById: req.user!.id, reason } });
    res.status(201).json(dispute);
  })
);

export default r;

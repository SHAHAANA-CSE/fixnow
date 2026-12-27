import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { HttpError, wrap } from "../middleware/error";
import { requireAuth, requireRole } from "../middleware/auth";

const r = Router();

r.post(
  "/",
  requireAuth,
  requireRole("CUSTOMER"),
  wrap(async (req, res) => {
    const d = z
      .object({
        bookingId: z.string(),
        rating: z.number().int().min(1, "Choose a star rating").max(5),
        comment: z.string().trim().min(4, "Write a short review").max(600),
      })
      .parse(req.body);

    const b = await prisma.booking.findUnique({ where: { id: d.bookingId }, include: { review: true } });
    if (!b || b.customerId !== req.user!.id) throw new HttpError(404, "Booking not found");
    if (b.status !== "COMPLETED" || !b.providerId) throw new HttpError(400, "You can review a job once it's completed");
    if (b.review) throw new HttpError(409, "You already reviewed this job");
    const providerId = b.providerId;

    const review = await prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: { bookingId: b.id, customerId: b.customerId, providerId, rating: d.rating, comment: d.comment },
      });
      const agg = await tx.review.aggregate({ where: { providerId }, _avg: { rating: true }, _count: true });
      await tx.providerProfile.update({
        where: { id: providerId },
        data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count },
      });
      return created;
    });
    res.status(201).json(review);
  })
);

export default r;

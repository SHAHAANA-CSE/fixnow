import { Router } from "express";
import { createHmac, timingSafeEqual } from "crypto";
import Razorpay from "razorpay";
import { z } from "zod";
import { prisma } from "../db";
import { config } from "../config";
import { HttpError, wrap } from "../middleware/error";
import { requireAuth, requireRole } from "../middleware/auth";
import { emitToUser } from "../socket";
import { bookingInclude, serializeBooking } from "../services/serialize";

const r = Router();
r.use(requireAuth, requireRole("CUSTOMER"));

const rzp = config.razorpay.enabled
  ? new Razorpay({ key_id: config.razorpay.keyId, key_secret: config.razorpay.keySecret })
  : null;

// Create a Razorpay order (or a demo order when no keys are configured)
r.post(
  "/order",
  wrap(async (req, res) => {
    const { bookingId } = z.object({ bookingId: z.string() }).parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!b || b.customerId !== req.user!.id) throw new HttpError(404, "Booking not found");
    if (b.paymentStatus === "PAID") throw new HttpError(409, "Already paid");
    if (!["ACCEPTED", "ON_THE_WAY", "COMPLETED"].includes(b.status) || b.price <= 0) {
      throw new HttpError(400, "You can pay once the professional accepts the job");
    }
    const amount = b.price * 100; // paise
    let orderId = `demo_${b.id}`;
    if (rzp) {
      const order = await rzp.orders.create({ amount, currency: "INR", receipt: b.id.slice(0, 40) });
      orderId = order.id;
    }
    await prisma.payment.upsert({
      where: { bookingId: b.id },
      create: { bookingId: b.id, orderId, amount: b.price },
      update: { orderId, amount: b.price, status: "CREATED" },
    });
    res.json({ demo: !rzp, orderId, amount, currency: "INR", keyId: config.razorpay.keyId || null });
  })
);

r.post(
  "/verify",
  wrap(async (req, res) => {
    const d = z
      .object({
        bookingId: z.string(),
        razorpay_order_id: z.string().optional(),
        razorpay_payment_id: z.string().optional(),
        razorpay_signature: z.string().optional(),
      })
      .parse(req.body);
    const b = await prisma.booking.findUnique({ where: { id: d.bookingId }, include: { payment: true } });
    if (!b || b.customerId !== req.user!.id || !b.payment) throw new HttpError(404, "Payment not found");

    let paymentId = `demo_pay_${Date.now()}`;
    if (rzp) {
      if (!d.razorpay_order_id || !d.razorpay_payment_id || !d.razorpay_signature || d.razorpay_order_id !== b.payment.orderId) {
        throw new HttpError(400, "Invalid payment details");
      }
      const expected = createHmac("sha256", config.razorpay.keySecret)
        .update(`${d.razorpay_order_id}|${d.razorpay_payment_id}`)
        .digest("hex");
      const a = Buffer.from(expected);
      const c = Buffer.from(d.razorpay_signature);
      if (a.length !== c.length || !timingSafeEqual(a, c)) throw new HttpError(400, "Payment signature mismatch");
      paymentId = d.razorpay_payment_id;
    }

    await prisma.payment.update({ where: { id: b.payment.id }, data: { status: "PAID", paymentId } });
    const updated = await prisma.booking.update({ where: { id: b.id }, data: { paymentStatus: "PAID" }, include: bookingInclude });
    const payload = serializeBooking(updated);
    emitToUser(updated.customerId, "booking:update", payload);
    if (updated.provider) emitToUser(updated.provider.user.id, "booking:update", payload);
    res.json(payload);
  })
);

export default r;

import { prisma } from "../db";
import { distanceKm } from "../utils/haversine";
import { emitToUser } from "../socket";
import { bookingInclude, serializeBooking } from "./serialize";

const timers = new Map<string, NodeJS.Timeout>();
const TIMEOUT_MS = 45_000;
const MAX_KM = 25;

/**
 * SOS dispatch: offers the job to the nearest ONLINE verified provider of the right trade.
 * If they don't accept within 45s (or reject), it cascades to the next nearest.
 */
export async function dispatch(bookingId: string): Promise<void> {
  const existing = timers.get(bookingId);
  if (existing) clearTimeout(existing);
  timers.delete(bookingId);

  const b = await prisma.booking.findUnique({ where: { id: bookingId }, include: bookingInclude });
  if (!b || b.status !== "REQUESTED" || !b.sos) return;

  // Take the job back from a provider who didn't respond in time
  if (b.provider) emitToUser(b.provider.user.id, "booking:released", { id: b.id });

  const candidates = await prisma.providerProfile.findMany({
    where: {
      trade: b.trade,
      verification: "VERIFIED",
      availability: "ONLINE",
      id: { notIn: b.triedProviderIds },
    },
  });
  const next = candidates
    .map((p) => ({ p, d: distanceKm(b.lat, b.lng, p.lat, p.lng) }))
    .filter((x) => x.d <= MAX_KM)
    .sort((x, y) => x.d - y.d)[0];

  if (!next) {
    const cleared = await prisma.booking.update({ where: { id: b.id }, data: { providerId: null }, include: bookingInclude });
    emitToUser(b.customerId, "booking:update", { ...serializeBooking(cleared), noProviders: true });
    return;
  }

  const updated = await prisma.booking.update({
    where: { id: b.id },
    data: { providerId: next.p.id, price: next.p.pricePerVisit, triedProviderIds: { push: next.p.id } },
    include: bookingInclude,
  });
  const payload = serializeBooking(updated);
  emitToUser(next.p.userId, "booking:new", payload);
  emitToUser(b.customerId, "booking:update", payload);
  timers.set(bookingId, setTimeout(() => void dispatch(bookingId), TIMEOUT_MS));
}

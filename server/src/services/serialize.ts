import { Prisma } from "@prisma/client";

export const bookingInclude = {
  customer: { select: { id: true, name: true } },
  provider: { include: { user: { select: { id: true, name: true } } } },
  review: true,
} satisfies Prisma.BookingInclude;

export type BookingFull = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

/** Public shape of a provider - never leaks the ID document URL or verification internals. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function publicProvider(p: any, distanceKm?: number) {
  return {
    id: p.id as string,
    userId: p.userId as string,
    name: (p.user?.name ?? "") as string,
    trade: p.trade as string,
    skills: p.skills as string[],
    bio: p.bio as string,
    yearsExp: p.yearsExp as number,
    pricePerVisit: p.pricePerVisit as number,
    area: p.area as string,
    lat: p.lat as number,
    lng: p.lng as number,
    availability: p.availability as string,
    ratingAvg: p.ratingAvg as number,
    ratingCount: p.ratingCount as number,
    jobsDone: p.jobsDone as number,
    verified: p.verification === "VERIFIED",
    distanceKm,
  };
}

export function serializeBooking(b: BookingFull) {
  const { provider, triedProviderIds: _tried, ...rest } = b;
  return { ...rest, provider: provider ? publicProvider(provider) : null };
}

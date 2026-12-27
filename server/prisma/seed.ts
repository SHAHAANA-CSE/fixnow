import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, TradeType, Availability, Verification } from "@prisma/client";

const prisma = new PrismaClient();
const PASSWORD = "Password@123";
const ADMIN_PASSWORD = "Admin@123";

// Centre of Koramangala, Bengaluru
const BASE = { lat: 12.9352, lng: 77.6245 };

const providers: {
  name: string; email: string; phone: string; trade: TradeType; skills: string[]; price: number; area: string;
  dLat: number; dLng: number; availability: Availability; verification: Verification; years: number; rating: number; count: number; jobs: number; bio: string;
}[] = [
  { name: "Ramesh Kumar", email: "ramesh@fixnow.dev", phone: "9100000001", trade: "ELECTRICIAN", skills: ["Wiring", "Switchboard repair", "Inverter install"], price: 250, area: "Koramangala", dLat: 0.004, dLng: 0.003, availability: "ONLINE", verification: "VERIFIED", years: 9, rating: 4.8, count: 132, jobs: 410, bio: "Licensed electrician. Fast, tidy work and honest quotes." },
  { name: "Suresh Babu", email: "suresh@fixnow.dev", phone: "9100000002", trade: "ELECTRICIAN", skills: ["Fan installation", "Rewiring", "Emergency call-out"], price: 220, area: "HSR Layout", dLat: -0.03, dLng: 0.012, availability: "BUSY", verification: "VERIFIED", years: 6, rating: 4.6, count: 98, jobs: 275, bio: "Available for night emergencies across south Bengaluru." },
  { name: "Manoj Verma", email: "manoj@fixnow.dev", phone: "9100000003", trade: "ELECTRICIAN", skills: ["Switchboard repair", "AC point wiring"], price: 200, area: "BTM Layout", dLat: -0.02, dLng: -0.01, availability: "ONLINE", verification: "VERIFIED", years: 3, rating: 4.3, count: 54, jobs: 96, bio: "Specialist in AC point and modular switch work." },
  { name: "Arjun Nair", email: "arjun@fixnow.dev", phone: "9100000004", trade: "MECHANIC", skills: ["Battery jump-start", "Brake repair", "Two-wheeler service"], price: 300, area: "Koramangala", dLat: 0.002, dLng: -0.004, availability: "ONLINE", verification: "VERIFIED", years: 11, rating: 4.9, count: 210, jobs: 640, bio: "Doorstep bike and car breakdown help, 11 years on the road." },
  { name: "Feroz Sheikh", email: "feroz@fixnow.dev", phone: "9100000005", trade: "MECHANIC", skills: ["Clutch work", "Doorstep servicing", "Oil change"], price: 280, area: "Indiranagar", dLat: 0.028, dLng: 0.025, availability: "ONLINE", verification: "VERIFIED", years: 7, rating: 4.5, count: 76, jobs: 301, bio: "Clutch, brake and routine servicing at your doorstep." },
  { name: "Vikas Patil", email: "vikas@fixnow.dev", phone: "9100000006", trade: "MECHANIC", skills: ["Four-wheeler breakdown", "Battery replacement"], price: 260, area: "Whitefield", dLat: 0.05, dLng: 0.1, availability: "OFFLINE", verification: "VERIFIED", years: 4, rating: 4.1, count: 39, jobs: 120, bio: "Four-wheeler breakdown and battery specialist." },
  { name: "Deepak Rao", email: "deepak@fixnow.dev", phone: "9100000007", trade: "ELECTRICIAN", skills: ["Rewiring", "Geyser install"], price: 230, area: "Marathahalli", dLat: 0.03, dLng: 0.07, availability: "OFFLINE", verification: "PENDING", years: 5, rating: 0, count: 0, jobs: 0, bio: "New on FixNow - awaiting verification." },
  { name: "Lokesh S", email: "lokesh@fixnow.dev", phone: "9100000008", trade: "MECHANIC", skills: ["Tyre repair", "Puncture fix"], price: 180, area: "Yelahanka", dLat: 0.12, dLng: 0.0, availability: "OFFLINE", verification: "PENDING", years: 2, rating: 0, count: 0, jobs: 0, bio: "Tyre and puncture specialist - awaiting verification." },
];

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10);
  const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

  await prisma.user.upsert({
    where: { email: "admin@fixnow.dev" },
    update: {},
    create: { name: "FixNow Admin", email: "admin@fixnow.dev", phone: "9000000000", passwordHash: adminHash, role: "ADMIN", phoneVerified: true },
  });

  const customer = await prisma.user.upsert({
    where: { email: "customer@fixnow.dev" },
    update: {},
    create: { name: "Anita Sharma", email: "customer@fixnow.dev", phone: "9000000001", passwordHash: hash, role: "CUSTOMER", phoneVerified: true },
  });

  const created: Record<string, { userId: string; profileId: string }> = {};
  for (const p of providers) {
    const user = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: {
        name: p.name, email: p.email, phone: p.phone, passwordHash: hash, role: "PROVIDER", phoneVerified: true,
        provider: {
          create: {
            trade: p.trade, skills: p.skills, bio: p.bio, yearsExp: p.years, pricePerVisit: p.price, area: p.area,
            lat: BASE.lat + p.dLat, lng: BASE.lng + p.dLng, availability: p.availability, verification: p.verification,
            ratingAvg: p.rating, ratingCount: p.count, jobsDone: p.jobs,
          },
        },
      },
      include: { provider: true },
    });
    created[p.email] = { userId: user.id, profileId: user.provider!.id };
  }

  // A completed + paid job and an active job so dashboards have content
  const existing = await prisma.booking.count({ where: { customerId: customer.id } });
  if (existing === 0) {
    const arjun = created["arjun@fixnow.dev"];
    const ramesh = created["ramesh@fixnow.dev"];
    await prisma.booking.create({
      data: {
        customerId: customer.id, providerId: arjun.profileId, trade: "MECHANIC", issue: "Car battery dead - needs jump-start",
        address: "4th Cross, Koramangala", lat: BASE.lat, lng: BASE.lng, scheduledAt: new Date(Date.now() - 3 * 864e5),
        status: "COMPLETED", price: 300, paymentStatus: "PAID", triedProviderIds: [],
      },
    });
    await prisma.booking.create({
      data: {
        customerId: customer.id, providerId: ramesh.profileId, trade: "ELECTRICIAN", issue: "Kitchen switchboard sparking",
        address: "12 Palm Grove, Koramangala", lat: BASE.lat, lng: BASE.lng, scheduledAt: new Date(Date.now() + 2 * 3600e3),
        status: "ACCEPTED", price: 250, triedProviderIds: [],
      },
    });
  }

  console.log("\nSeed complete.\n  Admin:    admin@fixnow.dev    /", ADMIN_PASSWORD, "\n  Customer: customer@fixnow.dev /", PASSWORD, "\n  Provider: ramesh@fixnow.dev   /", PASSWORD, "(also arjun@, feroz@, suresh@ ...)\n");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());

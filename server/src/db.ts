import { Prisma, PrismaClient } from "@prisma/client";

const RETRY_CODES = new Set(["P1001", "P1002", "P1008", "P1017"]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const base = new PrismaClient();

// Retries any query that fails because the Neon database is still waking up
export const prisma = base.$extends({
  query: {
    async $allOperations({ args, query }) {
      let lastErr: unknown;
      for (let attempt = 0; attempt < 6; attempt++) {
        try {
          return await query(args);
        } catch (e) {
          lastErr = e;
          const code = (e as { code?: string }).code;
          const retryable =
            e instanceof Prisma.PrismaClientInitializationError || (code !== undefined && RETRY_CODES.has(code));
          if (!retryable) throw e;
          await sleep(1500 * (attempt + 1));
        }
      }
      throw lastErr;
    },
  },
});

// Wakes the database when the server starts
export async function warmUp() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log("Database connected");
  } catch (e) {
    console.error("Database warm-up failed:", (e as Error).message);
  }
}

// Development only: ping every 4 minutes so Neon doesn't fall asleep while you work
if (process.env.NODE_ENV !== "production") {
  setInterval(() => {
    prisma.$queryRaw`SELECT 1`.catch(() => {});
  }, 4 * 60 * 1000).unref();
}
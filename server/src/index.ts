import express from "express";
import http from "http";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config";
import { errorHandler } from "./middleware/error";
import { initSocket } from "./socket";
import { warmUp } from "./db";
import authRoutes from "./routes/auth";
import providerRoutes from "./routes/providers";
import bookingRoutes from "./routes/bookings";
import chatRoutes from "./routes/chat";
import reviewRoutes from "./routes/reviews";
import paymentRoutes from "./routes/payments";
import adminRoutes from "./routes/admin";

const app = express();
app.set("trust proxy", 1); // behind Render's proxy
app.use(helmet());
app.use(cors({ origin: config.clientOrigins, credentials: true }));
app.use(express.json({ limit: "100kb" }));

app.get("/", (_req, res) => res.json({ name: "FixNow API", ok: true }));
app.get("/health", (_req, res) => res.json({ ok: true }));

const limiter = (windowMs: number, limit: number) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { error: "Too many requests, slow down." } });

app.use("/api", limiter(60_000, 300));
app.use("/api/auth", limiter(15 * 60_000, 60));

app.use("/api/auth", authRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin", adminRoutes);

app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use(errorHandler);

const server = http.createServer(app);
initSocket(server);
server.listen(config.port, () => {
  console.log(`FixNow API listening on :${config.port} (${config.isProd ? "production" : "development"})`);
  void warmUp();
});

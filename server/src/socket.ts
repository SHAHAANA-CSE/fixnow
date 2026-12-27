import http from "http";
import { Server } from "socket.io";
import { prisma } from "./db";
import { config } from "./config";
import { verifyAccess } from "./utils/jwt";

let io: Server | null = null;

export const emitToUser = (userId: string, event: string, payload: unknown) => {
  io?.to(`user:${userId}`).emit(event, payload);
};
export const broadcast = (event: string, payload: unknown) => {
  io?.emit(event, payload);
};

async function isBookingParticipant(userId: string, bookingId: string) {
  const b = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { customerId: true, status: true, provider: { select: { userId: true } } },
  });
  if (!b) return null;
  return {
    status: b.status,
    isCustomer: b.customerId === userId,
    isProvider: b.provider?.userId === userId,
  };
}

export function initSocket(server: http.Server) {
  io = new Server(server, { cors: { origin: config.clientOrigins, credentials: true } });

  // Anonymous connections are allowed (public live provider availability); private events need a valid token.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined | null;
    if (!token) return next();
    try {
      const p = verifyAccess(token);
      socket.data.userId = p.sub;
      socket.data.role = p.role;
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const uid = socket.data.userId as string | undefined;
    const role = socket.data.role as string | undefined;
    if (uid) socket.join(`user:${uid}`);

    socket.on("chat:send", async (data: { toUserId?: string; text?: string }, ack?: (r: unknown) => void) => {
      try {
        if (!uid) throw new Error("Please log in");
        const text = String(data?.text ?? "").trim().slice(0, 1000);
        if (!text || !data?.toUserId || data.toUserId === uid) throw new Error("Invalid message");
        const to = await prisma.user.findUnique({ where: { id: data.toUserId }, select: { id: true, role: true } });
        if (!to) throw new Error("User not found");
        const okPair = (role === "CUSTOMER" && to.role === "PROVIDER") || (role === "PROVIDER" && to.role === "CUSTOMER");
        if (!okPair) throw new Error("Chat is only available between customers and professionals");
        const msg = await prisma.message.create({ data: { senderId: uid, receiverId: to.id, text } });
        io?.to(`user:${to.id}`).to(`user:${uid}`).emit("chat:message", msg);
        ack?.({ ok: true });
      } catch (e) {
        ack?.({ ok: false, error: (e as Error).message });
      }
    });

    socket.on("booking:join", async (bookingId: string) => {
      if (!uid || typeof bookingId !== "string") return;
      const p = await isBookingParticipant(uid, bookingId);
      if (p && (p.isCustomer || p.isProvider)) socket.join(`booking:${bookingId}`);
    });

    // Provider shares live GPS while on the way to a job
    socket.on("location:update", async (d: { bookingId?: string; lat?: number; lng?: number }) => {
      if (!uid || !d?.bookingId || typeof d.lat !== "number" || typeof d.lng !== "number") return;
      const p = await isBookingParticipant(uid, d.bookingId);
      if (p?.isProvider && p.status === "ON_THE_WAY") {
        io?.to(`booking:${d.bookingId}`).emit("location:update", { bookingId: d.bookingId, lat: d.lat, lng: d.lng });
      }
    });
  });
}

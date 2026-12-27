import { Router } from "express";
import { prisma } from "../db";
import { HttpError, wrap } from "../middleware/error";
import { requireAuth, requireRole } from "../middleware/auth";

const r = Router();
r.use(requireAuth, requireRole("CUSTOMER", "PROVIDER"));

r.get(
  "/conversations",
  wrap(async (req, res) => {
    const me = req.user!.id;
    const msgs = await prisma.message.findMany({
      where: { OR: [{ senderId: me }, { receiverId: me }] },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    const last = new Map<string, (typeof msgs)[number]>();
    for (const m of msgs) {
      const other = m.senderId === me ? m.receiverId : m.senderId;
      if (!last.has(other)) last.set(other, m);
    }
    const users = await prisma.user.findMany({
      where: { id: { in: [...last.keys()] } },
      select: { id: true, name: true, role: true },
    });
    const out = users
      .map((u) => ({ user: u, last: last.get(u.id)! }))
      .sort((a, b) => +new Date(b.last.createdAt) - +new Date(a.last.createdAt));
    res.json(out);
  })
);

r.get(
  "/:userId/messages",
  wrap(async (req, res) => {
    const me = req.user!.id;
    const other = await prisma.user.findUnique({ where: { id: req.params.userId }, select: { id: true, name: true, role: true } });
    if (!other) throw new HttpError(404, "User not found");
    const rows = await prisma.message.findMany({
      where: { OR: [{ senderId: me, receiverId: other.id }, { senderId: other.id, receiverId: me }] },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    res.json({ user: other, messages: rows.reverse() });
  })
);

export default r;

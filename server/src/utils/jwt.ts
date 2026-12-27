import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "crypto";
import { Role } from "@prisma/client";
import { config } from "../config";

export interface AccessPayload {
  sub: string;
  role: Role;
}

export const signAccess = (id: string, role: Role) =>
  jwt.sign({ sub: id, role }, config.accessSecret, { expiresIn: "15m" });

export const signRefresh = (id: string) =>
  jwt.sign({ sub: id, jti: randomUUID() }, config.refreshSecret, { expiresIn: "7d" });

export const verifyAccess = (token: string) =>
  jwt.verify(token, config.accessSecret) as unknown as AccessPayload;

export const verifyRefresh = (token: string) =>
  jwt.verify(token, config.refreshSecret) as unknown as { sub: string };

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

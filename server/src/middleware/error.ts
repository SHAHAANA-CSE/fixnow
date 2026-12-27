import { NextFunction, Request, RequestHandler, Response } from "express";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import multer from "multer";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public extra?: Record<string, unknown>
  ) {
    super(message);
  }
}

/** Express 4 does not catch rejected promises - this forwards them to the error handler. */
export const wrap =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, code: err.code, ...err.extra });
  }
  if (err instanceof ZodError) {
    const i = err.issues[0];
    const where = i && i.path.length ? `${i.path.join(".")}: ` : "";
    return res.status(400).json({ error: i ? where + i.message : "Invalid input" });
  }
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 5 MB)" : err.message });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    const target = (err.meta?.target as string[] | string | undefined) ?? "record";
    return res.status(409).json({ error: `Already in use: ${Array.isArray(target) ? target.join(", ") : target}` });
  }
  console.error(err);
  return res.status(500).json({ error: "Something went wrong" });
}

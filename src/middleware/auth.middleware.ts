import { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../utils/jwt";
import { AppError } from "../utils/app-error";

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError("Authentication token missing", 401, "UNAUTHENTICATED");
  }

  const token = authHeader.slice("Bearer ".length);

  try {
    const payload = verifyAccessToken(token);
    req.user = { userId: payload.userId, role: payload.role };
    next();
  } catch {
    throw new AppError("Invalid or expired token", 401, "INVALID_TOKEN");
  }
}

/**
 * Same verification as `authenticate`, but reads the access token from a `?token=` query
 * param instead of the Authorization header. Used only for the SSE notification stream route,
 * since the browser's native EventSource API cannot set custom request headers.
 */
export function authenticateStream(req: Request, _res: Response, next: NextFunction): void {
  const token = typeof req.query.token === "string" ? req.query.token : undefined;

  if (!token) {
    throw new AppError("Authentication token missing", 401, "UNAUTHENTICATED");
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = { userId: payload.userId, role: payload.role };
    next();
  } catch {
    throw new AppError("Invalid or expired token", 401, "INVALID_TOKEN");
  }
}

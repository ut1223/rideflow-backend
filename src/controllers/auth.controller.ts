import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendSuccess } from "../utils/response";
import * as authService from "../services/auth.service";
import { AppError } from "../utils/app-error";

export const registerHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.register(req.body);
  sendSuccess(res, "User registered successfully", result, 201);
});

export const loginHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body);
  sendSuccess(res, "Login successful", result, 200);
});

export const refreshHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.refresh(req.body.refreshToken);
  sendSuccess(res, "Token refreshed successfully", result, 200);
});

export const logoutHandler = asyncHandler(async (_req: Request, res: Response) => {
  sendSuccess(res, "Logout successful", null, 200);
});

export const meHandler = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError("Authentication required", 401, "UNAUTHENTICATED");
  }
  const user = await authService.getCurrentUser(req.user.userId);
  sendSuccess(res, "Current user fetched successfully", user, 200);
});

import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendPaginated, sendSuccess } from "../utils/response";
import * as userService from "../services/user.service";
import { parsePagination } from "../utils/pagination";

export const getMeHandler = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.getProfile(req.user!.userId);
  sendSuccess(res, "Profile fetched successfully", user, 200);
});

export const updateMeHandler = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.updateProfile(req.user!.userId, req.body);
  sendSuccess(res, "Profile updated successfully", user, 200);
});

export const getMyRidesHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const { rides, meta } = await userService.getMyRides(req.user!.userId, pagination);
  sendPaginated(res, "Rides fetched successfully", rides, meta, 200);
});

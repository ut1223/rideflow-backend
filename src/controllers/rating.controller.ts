import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendSuccess } from "../utils/response";
import * as ratingService from "../services/rating.service";
import { parsePagination } from "../utils/pagination";

export const createRatingHandler = asyncHandler(async (req: Request, res: Response) => {
  const rating = await ratingService.createRating(req.user!.userId, req.body);
  sendSuccess(res, "Rating submitted successfully", rating, 201);
});

export const getDriverRatingsHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const result = await ratingService.getDriverRatings(req.params.driverId, pagination);
  sendSuccess(res, "Driver ratings fetched successfully", result, 200);
});

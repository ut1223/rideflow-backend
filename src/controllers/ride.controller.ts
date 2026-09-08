import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendPaginated, sendSuccess } from "../utils/response";
import * as rideService from "../services/ride.service";
import { parsePagination, parseSort } from "../utils/pagination";
import { RideStatusType } from "../constants/ride-status";

const SORTABLE_FIELDS = ["createdAt", "requestedAt", "status", "estimatedFare"];

export const estimateHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = rideService.estimate(req.body);
  sendSuccess(res, "Fare estimated successfully", result, 200);
});

export const requestRideHandler = asyncHandler(async (req: Request, res: Response) => {
  const ride = await rideService.requestRide(req.user!.userId, req.body);
  sendSuccess(res, "Ride requested successfully", ride, 201);
});

export const listRidesHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const sort = parseSort(req.query, SORTABLE_FIELDS, "createdAt");
  const status = req.query.status as RideStatusType | undefined;

  const { rides, meta } = await rideService.listRides(req.user!, { status }, pagination, sort);
  sendPaginated(res, "Rides fetched successfully", rides, meta, 200);
});

export const getRideHandler = asyncHandler(async (req: Request, res: Response) => {
  const ride = await rideService.getRideById(req.user!, req.params.id);
  sendSuccess(res, "Ride fetched successfully", ride, 200);
});

export const getRideHistoryHandler = asyncHandler(async (req: Request, res: Response) => {
  const history = await rideService.getRideHistory(req.user!, req.params.id);
  sendSuccess(res, "Ride history fetched successfully", history, 200);
});

export const acceptRideHandler = asyncHandler(async (req: Request, res: Response) => {
  const ride = await rideService.acceptRide(req.user!.userId, req.params.id);
  sendSuccess(res, "Ride accepted successfully", ride, 200);
});

export const arrivingHandler = asyncHandler(async (req: Request, res: Response) => {
  const ride = await rideService.markArriving(req.user!.userId, req.params.id);
  sendSuccess(res, "Ride marked as driver arriving", ride, 200);
});

export const arrivedHandler = asyncHandler(async (req: Request, res: Response) => {
  const ride = await rideService.markArrived(req.user!.userId, req.params.id);
  sendSuccess(res, "Ride marked as driver arrived", ride, 200);
});

export const startHandler = asyncHandler(async (req: Request, res: Response) => {
  const ride = await rideService.startRide(req.user!.userId, req.params.id);
  sendSuccess(res, "Ride started successfully", ride, 200);
});

export const completeHandler = asyncHandler(async (req: Request, res: Response) => {
  const ride = await rideService.completeRide(req.user!.userId, req.params.id);
  sendSuccess(res, "Ride completed successfully", ride, 200);
});

export const cancelHandler = asyncHandler(async (req: Request, res: Response) => {
  const ride = await rideService.cancelRide(req.user!, req.params.id);
  sendSuccess(res, "Ride cancelled successfully", ride, 200);
});

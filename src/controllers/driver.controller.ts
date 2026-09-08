import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendPaginated, sendSuccess } from "../utils/response";
import * as driverService from "../services/driver.service";
import { parsePagination } from "../utils/pagination";

export const createProfileHandler = asyncHandler(async (req: Request, res: Response) => {
  const driver = await driverService.createDriverProfile(
    req.user!.userId,
    req.body.licenseNumber
  );
  sendSuccess(res, "Driver profile created successfully", driver, 201);
});

export const getMeHandler = asyncHandler(async (req: Request, res: Response) => {
  const driver = await driverService.getDriverByUserId(req.user!.userId);
  sendSuccess(res, "Driver profile fetched successfully", driver, 200);
});

export const updateMeHandler = asyncHandler(async (req: Request, res: Response) => {
  const driver = await driverService.updateDriverProfile(req.user!.userId, req.body);
  sendSuccess(res, "Driver profile updated successfully", driver, 200);
});

export const updateStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  const driver = await driverService.setDriverStatus(req.user!.userId, req.body.isOnline);
  sendSuccess(res, "Driver status updated successfully", driver, 200);
});

export const addDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const document = await driverService.addDriverDocument(req.user!.userId, req.body);
  sendSuccess(res, "Document submitted successfully", document, 201);
});

export const getDocumentsHandler = asyncHandler(async (req: Request, res: Response) => {
  const documents = await driverService.getDriverDocuments(req.user!.userId);
  sendSuccess(res, "Documents fetched successfully", documents, 200);
});

export const getMyRidesHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const { rides, meta } = await driverService.getDriverRides(req.user!.userId, pagination);
  sendPaginated(res, "Rides fetched successfully", rides, meta, 200);
});

export const getEarningsHandler = asyncHandler(async (req: Request, res: Response) => {
  const earnings = await driverService.getDriverEarnings(req.user!.userId);
  sendSuccess(res, "Earnings fetched successfully", earnings, 200);
});

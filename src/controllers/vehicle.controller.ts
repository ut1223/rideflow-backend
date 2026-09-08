import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendSuccess } from "../utils/response";
import * as vehicleService from "../services/vehicle.service";

export const createVehicleHandler = asyncHandler(async (req: Request, res: Response) => {
  const vehicle = await vehicleService.createVehicle(req.user!.userId, req.body);
  sendSuccess(res, "Vehicle added successfully", vehicle, 201);
});

export const listVehiclesHandler = asyncHandler(async (req: Request, res: Response) => {
  const vehicles = await vehicleService.listVehicles(req.user!.userId);
  sendSuccess(res, "Vehicles fetched successfully", vehicles, 200);
});

export const getVehicleHandler = asyncHandler(async (req: Request, res: Response) => {
  const vehicle = await vehicleService.getVehicle(req.user!.userId, req.params.id);
  sendSuccess(res, "Vehicle fetched successfully", vehicle, 200);
});

export const updateVehicleHandler = asyncHandler(async (req: Request, res: Response) => {
  const vehicle = await vehicleService.updateVehicle(req.user!.userId, req.params.id, req.body);
  sendSuccess(res, "Vehicle updated successfully", vehicle, 200);
});

export const deleteVehicleHandler = asyncHandler(async (req: Request, res: Response) => {
  await vehicleService.deleteVehicle(req.user!.userId, req.params.id);
  res.status(204).send();
});

import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";

async function getOwnedDriverId(userId: string): Promise<string> {
  const driver = await prisma.driver.findUnique({ where: { userId } });
  if (!driver) {
    throw new AppError("Driver profile not found", 404, "DRIVER_PROFILE_NOT_FOUND");
  }
  return driver.id;
}

export async function createVehicle(
  userId: string,
  data: { vehicleType: string; brand: string; model: string; plateNumber: string; color: string }
) {
  const driverId = await getOwnedDriverId(userId);

  const existingPlate = await prisma.vehicle.findUnique({
    where: { plateNumber: data.plateNumber },
  });
  if (existingPlate) {
    throw new AppError("Plate number is already registered", 409, "PLATE_TAKEN");
  }

  return prisma.vehicle.create({
    data: { ...data, vehicleType: data.vehicleType as never, driverId },
  });
}

export async function listVehicles(userId: string) {
  const driverId = await getOwnedDriverId(userId);
  return prisma.vehicle.findMany({ where: { driverId } });
}

async function getOwnedVehicle(userId: string, vehicleId: string) {
  const driverId = await getOwnedDriverId(userId);
  const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });

  if (!vehicle) {
    throw new AppError("Vehicle not found", 404, "VEHICLE_NOT_FOUND");
  }
  if (vehicle.driverId !== driverId) {
    throw new AppError("You do not own this vehicle", 403, "FORBIDDEN");
  }

  return vehicle;
}

export async function getVehicle(userId: string, vehicleId: string) {
  return getOwnedVehicle(userId, vehicleId);
}

export async function updateVehicle(
  userId: string,
  vehicleId: string,
  data: { vehicleType?: string; brand?: string; model?: string; color?: string }
) {
  await getOwnedVehicle(userId, vehicleId);
  return prisma.vehicle.update({
    where: { id: vehicleId },
    data: { ...data, vehicleType: data.vehicleType as never },
  });
}

export async function deleteVehicle(userId: string, vehicleId: string) {
  await getOwnedVehicle(userId, vehicleId);
  await prisma.vehicle.delete({ where: { id: vehicleId } });
}

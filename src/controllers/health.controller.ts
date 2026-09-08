import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { prisma } from "../config/database";

export const healthHandler = asyncHandler(async (_req: Request, res: Response) => {
  let databaseConnected = true;
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    databaseConnected = false;
  }

  res.status(200).json({
    success: true,
    message: "RideFlow API is running",
    data: { databaseConnected },
  });
});

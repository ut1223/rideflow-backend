import { Request, Response } from "express";
import { asyncHandler } from "../utils/async-handler";
import { sendPaginated, sendSuccess } from "../utils/response";
import * as paymentService from "../services/payment.service";
import { parsePagination } from "../utils/pagination";

export const processPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  const payment = await paymentService.processPayment(
    req.user!,
    req.params.rideId,
    req.body.method
  );
  sendSuccess(res, "Payment processed successfully", payment, 200);
});

export const getPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  const payment = await paymentService.getPayment(req.user!, req.params.id);
  sendSuccess(res, "Payment fetched successfully", payment, 200);
});

export const listPaymentsHandler = asyncHandler(async (req: Request, res: Response) => {
  const pagination = parsePagination(req.query);
  const status = req.query.status as string | undefined;
  const { payments, meta } = await paymentService.listPayments(req.user!, { status }, pagination);
  sendPaginated(res, "Payments fetched successfully", payments, meta, 200);
});

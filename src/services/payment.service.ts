import { prisma } from "../config/database";
import { AppError } from "../utils/app-error";
import { ROLES } from "../constants/roles";
import { buildPaginationMeta, ParsedPagination } from "../utils/pagination";
import { createNotification } from "./notification.service";
import { sendEventToUser } from "../utils/sse";

interface AuthUser {
  userId: string;
  role: string;
}

// Simulated payment gateway. A real gateway (Razorpay/Stripe) can replace this
// function's body later without touching controllers or routes.
function simulateGatewayCharge(_amount: number, _method: string): "SUCCESS" | "FAILED" {
  return "SUCCESS";
}

export async function processPayment(user: AuthUser, rideId: string, method: string) {
  const payment = await prisma.payment.findUnique({
    where: { rideId },
    include: { ride: true },
  });

  if (!payment) {
    throw new AppError("Payment record not found for this ride", 404, "PAYMENT_NOT_FOUND");
  }

  if (user.role !== ROLES.ADMIN && payment.riderId !== user.userId) {
    throw new AppError("You do not have access to this payment", 403, "FORBIDDEN");
  }

  if (payment.status === "SUCCESS") {
    throw new AppError("Payment has already been processed", 400, "PAYMENT_ALREADY_PROCESSED");
  }

  const gatewayResult = simulateGatewayCharge(payment.amount, method);

  let pendingNotification: unknown = null;

  const updatedPayment = await prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: { status: gatewayResult, method: method as never },
    });

    await tx.ride.update({
      where: { id: payment.rideId },
      data: { paymentStatus: gatewayResult },
    });

    pendingNotification = await createNotification(tx, {
      userId: payment.riderId,
      title: gatewayResult === "SUCCESS" ? "Payment successful" : "Payment failed",
      message:
        gatewayResult === "SUCCESS"
          ? `Payment of ₹${payment.amount} was successful.`
          : `Payment of ₹${payment.amount} failed. Please try again.`,
      type: "PAYMENT",
    });

    return updatedPayment;
  });

  // Pushed only after the transaction above commits — see completeRide in ride.service.ts
  // for why this happens outside the transaction callback.
  sendEventToUser(payment.riderId, "notification", pendingNotification);

  return updatedPayment;
}

export async function getPayment(user: AuthUser, paymentId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) {
    throw new AppError("Payment not found", 404, "PAYMENT_NOT_FOUND");
  }
  if (user.role !== ROLES.ADMIN && payment.riderId !== user.userId) {
    throw new AppError("You do not have access to this payment", 403, "FORBIDDEN");
  }
  return payment;
}

export async function listPayments(
  user: AuthUser,
  filters: { status?: string },
  pagination: ParsedPagination
) {
  const where = {
    ...(user.role === ROLES.ADMIN ? {} : { riderId: user.userId }),
    ...(filters.status ? { status: filters.status as never } : {}),
  };

  const [payments, total] = await prisma.$transaction([
    prisma.payment.findMany({
      where,
      skip: pagination.skip,
      take: pagination.take,
      orderBy: { createdAt: "desc" },
    }),
    prisma.payment.count({ where }),
  ]);

  return { payments, meta: buildPaginationMeta(pagination.page, pagination.limit, total) };
}

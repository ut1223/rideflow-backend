import { RIDE_STATUS_TRANSITIONS, RideStatusType } from "../constants/ride-status";
import { AppError } from "./app-error";

export function assertValidTransition(
  currentStatus: RideStatusType,
  nextStatus: RideStatusType
): void {
  const allowedNextStatuses = RIDE_STATUS_TRANSITIONS[currentStatus];

  if (!allowedNextStatuses.includes(nextStatus)) {
    throw new AppError(
      `Cannot transition ride from ${currentStatus} to ${nextStatus}`,
      400,
      "INVALID_RIDE_STATUS"
    );
  }
}

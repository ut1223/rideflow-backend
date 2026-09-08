import { NextFunction, Request, Response } from "express";
import { RoleType } from "../constants/roles";
import { AppError } from "../utils/app-error";

export function authorize(...allowedRoles: RoleType[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError("Authentication required", 401, "UNAUTHENTICATED");
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError(
        "You do not have permission to perform this action",
        403,
        "FORBIDDEN"
      );
    }

    next();
  };
}

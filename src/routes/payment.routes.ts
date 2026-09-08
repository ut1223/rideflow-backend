import { Router } from "express";
import {
  processPaymentHandler,
  getPaymentHandler,
  listPaymentsHandler,
} from "../controllers/payment.controller";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";
import { validate } from "../middleware/validate.middleware";
import { processPaymentSchema } from "../validators/payment.validator";
import { ROLES } from "../constants/roles";

const router = Router();

router.use(authenticate);

router.post(
  "/:rideId/process",
  authorize(ROLES.RIDER, ROLES.ADMIN),
  validate(processPaymentSchema),
  processPaymentHandler
);
router.get("/:id", getPaymentHandler);
router.get("/", listPaymentsHandler);

export default router;

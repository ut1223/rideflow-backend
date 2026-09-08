import { Router } from "express";
import {
  estimateHandler,
  requestRideHandler,
  listRidesHandler,
  getRideHandler,
  getRideHistoryHandler,
  acceptRideHandler,
  arrivingHandler,
  arrivedHandler,
  startHandler,
  completeHandler,
  cancelHandler,
} from "../controllers/ride.controller";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";
import { validate } from "../middleware/validate.middleware";
import {
  estimateRideSchema,
  createRideSchema,
  cancelRideSchema,
} from "../validators/ride.validator";
import { ROLES } from "../constants/roles";

const router = Router();

router.use(authenticate);

router.post("/estimate", authorize(ROLES.RIDER), validate(estimateRideSchema), estimateHandler);
router.post("/", authorize(ROLES.RIDER), validate(createRideSchema), requestRideHandler);
router.get("/", listRidesHandler);
router.get("/:id", getRideHandler);
router.get("/:id/history", getRideHistoryHandler);

router.patch("/:id/accept", authorize(ROLES.DRIVER), acceptRideHandler);
router.patch("/:id/arriving", authorize(ROLES.DRIVER), arrivingHandler);
router.patch("/:id/arrived", authorize(ROLES.DRIVER), arrivedHandler);
router.patch("/:id/start", authorize(ROLES.DRIVER), startHandler);
router.patch("/:id/complete", authorize(ROLES.DRIVER), completeHandler);
router.patch(
  "/:id/cancel",
  authorize(ROLES.RIDER, ROLES.DRIVER, ROLES.ADMIN),
  validate(cancelRideSchema),
  cancelHandler
);

export default router;

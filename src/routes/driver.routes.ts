import { Router } from "express";
import {
  createProfileHandler,
  getMeHandler,
  updateMeHandler,
  updateStatusHandler,
  addDocumentHandler,
  getDocumentsHandler,
  getMyRidesHandler,
  getEarningsHandler,
} from "../controllers/driver.controller";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";
import { validate } from "../middleware/validate.middleware";
import {
  createDriverProfileSchema,
  updateDriverProfileSchema,
  updateDriverStatusSchema,
  addDriverDocumentSchema,
} from "../validators/driver.validator";
import { ROLES } from "../constants/roles";
import { getDriverRatingsHandler } from "../controllers/rating.controller";

const router = Router();

router.get("/:driverId/ratings", authenticate, getDriverRatingsHandler);

router.use(authenticate, authorize(ROLES.DRIVER));

router.post("/profile", validate(createDriverProfileSchema), createProfileHandler);
router.get("/me", getMeHandler);
router.patch("/me", validate(updateDriverProfileSchema), updateMeHandler);
router.patch("/me/status", validate(updateDriverStatusSchema), updateStatusHandler);
router.post("/me/documents", validate(addDriverDocumentSchema), addDocumentHandler);
router.get("/me/documents", getDocumentsHandler);
router.get("/me/rides", getMyRidesHandler);
router.get("/me/earnings", getEarningsHandler);

export default router;

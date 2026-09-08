import { Router } from "express";
import { getMeHandler, updateMeHandler, getMyRidesHandler } from "../controllers/user.controller";
import { authenticate } from "../middleware/auth.middleware";
import { validate } from "../middleware/validate.middleware";
import { updateProfileSchema } from "../validators/user.validator";

const router = Router();

router.use(authenticate);

router.get("/me", getMeHandler);
router.patch("/me", validate(updateProfileSchema), updateMeHandler);
router.get("/me/rides", getMyRidesHandler);

export default router;

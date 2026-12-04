import { Router } from "express";
import { currentBusinessMemberships } from "../controllers/business-account.controller.js";
import { requireAuth } from "../middlewares/auth.js";

const router = Router();

router.get("/business-accounts/me", requireAuth, currentBusinessMemberships);

export default router;

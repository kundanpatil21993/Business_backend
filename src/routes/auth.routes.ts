import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { env } from "../config/env.js";
import { adminLogin, currentUser, logout, otpLogin, passwordLogin, register, sendOtp } from "../controllers/auth.controller.js";
import { requireAuth } from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validate.js";

const router = Router();

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const emailSchema = z.string().trim().email().max(254).toLowerCase();
const passwordSchema = z
  .string()
  .min(1)
  .max(128)
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72);
const passwordLoginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
}).strict();
const sendOtpSchema = z.object({
  email: emailSchema,
  purpose: z.enum(["AUTHENTICATION", "EMAIL_VERIFICATION"]),
}).strict();
const addressSchema = z.object({
  addressLine1: z.string().trim().min(1).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  pinCode: z.string().regex(/^[1-9]\d{5}$/),
}).strict();
const registrationSchema = z.object({
  email: emailSchema,
  otp: z.string().regex(/^\d{6}$/),
  password: passwordSchema
    .min(8)
    .regex(/[A-Z]/, "Password must include an uppercase letter")
    .regex(/[0-9]/, "Password must include a number"),
  name: z.string().trim().min(2).max(160),
  organizationName: z.string().trim().min(2).max(160),
  organizationType: z.enum(["School", "College", "Coaching Class", "Office", "Hospital", "Other"]),
  contactPhone: z.string().trim().regex(/^\+?[0-9\s()-]{7,20}$/),
  gstin: z.string().trim().toUpperCase().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/).optional(),
  billingAddress: addressSchema,
  deliveryAddress: addressSchema,
}).strict();
const otpLoginSchema = z.object({
  email: emailSchema,
  otp: z.string().regex(/^\d{6}$/),
}).strict();

const loginRateLimit = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please try again later." },
});

const otpRateLimit = rateLimit({
  windowMs: env.OTP_RATE_LIMIT_WINDOW_MS,
  limit: env.OTP_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many code requests. Please try again later." },
});

router.post("/auth/business/login", loginRateLimit, validateBody(passwordLoginSchema), passwordLogin);
router.post("/auth/admin/login", loginRateLimit, validateBody(passwordLoginSchema), adminLogin);
router.post("/auth/send-otp", otpRateLimit, validateBody(sendOtpSchema), sendOtp);
router.post("/auth/business/register", otpRateLimit, validateBody(registrationSchema), register);
router.post("/auth/business/verify-otp", loginRateLimit, validateBody(otpLoginSchema), otpLogin);
router.get("/auth/me", requireAuth, currentUser);
router.post("/auth/logout", logout);

export default router;

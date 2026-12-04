import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { BusinessAuthOtpModel } from "../models/BusinessAuthOtp.js";
import { BusinessUserModel, type BusinessUserRole } from "../models/BusinessUser.js";
import type { AuthenticatedBusinessUser } from "../types/auth.js";
import { AppError } from "../utils/app-error.js";
import { issueAuthToken } from "../utils/auth.js";
import {
  assertEmailDeliveryConfigured,
  sendRegistrationCode,
  sendSignInCode,
} from "./email.service.js";

const genericOtpMessage = "If an active business account exists for this email, a sign-in code has been sent.";
const invalidCredentialsMessage = "Invalid email or password.";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

type OtpPurpose = "AUTHENTICATION" | "EMAIL_VERIFICATION";

async function createAndSendOtp(
  email: string,
  purpose: OtpPurpose,
  sendCode: (address: string, otp: string) => Promise<void>,
) {
  const now = new Date();
  const previous = await BusinessAuthOtpModel.findOne({ email }).exec();
  if (previous && previous.expiresAt > now) {
    const cooldownMs = env.OTP_RESEND_COOLDOWN_SECONDS * 1_000;
    if (now.getTime() - previous.lastSentAt.getTime() < cooldownMs) return;
    if (previous.purpose === purpose && previous.resendCount >= env.OTP_RESEND_LIMIT) return;
  }

  const otp = randomInt(100_000, 1_000_000).toString();
  const otpHash = await bcrypt.hash(otp, env.BCRYPT_ROUNDS);
  const isResend = Boolean(previous && previous.purpose === purpose && previous.expiresAt > now);
  const challenge = await BusinessAuthOtpModel.findOneAndUpdate(
    { email },
    {
      $set: {
        purpose,
        otpHash,
        attempts: 0,
        expiresAt: new Date(now.getTime() + env.OTP_EXPIRY_MINUTES * 60_000),
        lastSentAt: now,
        resendCount: isResend && previous ? previous.resendCount + 1 : 1,
      },
    },
    { upsert: true, new: true, runValidators: true },
  ).exec();

  try {
    await sendCode(email, otp);
  } catch (error) {
    await BusinessAuthOtpModel.deleteOne({ _id: challenge._id, otpHash }).exec();
    throw error;
  }
}

function toAuthenticatedUser(user: {
  id: string;
  name: string;
  email: string;
  role: BusinessUserRole;
}): AuthenticatedBusinessUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export async function loginWithPassword(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  const user = await BusinessUserModel.findOne({ email: normalizedEmail })
    .select("+passwordHash")
    .exec();

  if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(invalidCredentialsMessage, 401);
  }

  if (!user.emailVerified) {
    throw new AppError("Verify your email using a sign-in code.", 403);
  }

  const publicUser = toAuthenticatedUser(user);
  return {
    token: issueAuthToken(user.id, user.tokenVersion),
    user: publicUser,
  };
}

export async function loginAsBusinessAdmin(email: string, password: string) {
  const normalizedEmail = normalizeEmail(email);
  const user = await BusinessUserModel.findOne({ email: normalizedEmail })
    .select("+passwordHash")
    .exec();

  if (
    !user ||
    !user.isActive ||
    user.role !== "ADMIN" ||
    !(await bcrypt.compare(password, user.passwordHash))
  ) {
    throw new AppError(invalidCredentialsMessage, 401);
  }

  if (!user.emailVerified) {
    throw new AppError("Admin email verification is required.", 403);
  }

  logger.info({ userId: user.id }, "Business admin signed in");
  return {
    token: issueAuthToken(user.id, user.tokenVersion),
    user: toAuthenticatedUser(user),
  };
}

export async function sendAuthenticationOtp(email: string) {
  const normalizedEmail = normalizeEmail(email);
  assertEmailDeliveryConfigured();

  const user = await BusinessUserModel.findOne({ email: normalizedEmail })
    .select("isActive")
    .exec();

  if (!user || !user.isActive) return { message: genericOtpMessage };

  await createAndSendOtp(normalizedEmail, "AUTHENTICATION", sendSignInCode);
  return { message: genericOtpMessage };
}

export async function sendRegistrationOtp(email: string) {
  const normalizedEmail = normalizeEmail(email);
  assertEmailDeliveryConfigured();
  await createAndSendOtp(normalizedEmail, "EMAIL_VERIFICATION", sendRegistrationCode);
  return { message: "If this email can be registered, a verification code has been sent." };
}

export async function registerBusinessAccount(input: {
  email: string;
  otp: string;
  password: string;
  name: string;
  organizationName: string;
  organizationType: string;
  contactPhone: string;
  gstin?: string;
  billingAddress: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pinCode: string;
  };
  deliveryAddress: {
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    pinCode: string;
  };
}) {
  const email = normalizeEmail(input.email);
  const challenge = await BusinessAuthOtpModel.findOne({ email, purpose: "EMAIL_VERIFICATION" })
    .select("+otpHash")
    .exec();

  if (!challenge || challenge.expiresAt <= new Date()) {
    if (challenge) await BusinessAuthOtpModel.deleteOne({ _id: challenge._id }).exec();
    throw new AppError("Invalid or expired verification code.", 401);
  }

  if (challenge.attempts >= env.OTP_MAX_ATTEMPTS) {
    await BusinessAuthOtpModel.deleteOne({ _id: challenge._id }).exec();
    throw new AppError("Too many invalid codes. Request a new code.", 429);
  }

  if (!(await bcrypt.compare(input.otp, challenge.otpHash))) {
    await BusinessAuthOtpModel.updateOne({ _id: challenge._id }, { $inc: { attempts: 1 } }).exec();
    throw new AppError("Invalid or expired verification code.", 401);
  }

  const consumed = await BusinessAuthOtpModel.deleteOne({
    _id: challenge._id,
    otpHash: challenge.otpHash,
    attempts: { $lt: env.OTP_MAX_ATTEMPTS },
  }).exec();
  if (consumed.deletedCount !== 1) {
    throw new AppError("Invalid or expired verification code.", 401);
  }

  const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
  try {
    const user = await BusinessUserModel.create({
      name: input.name,
      email,
      passwordHash,
      role: "CLIENT",
      isActive: true,
      emailVerified: true,
      businessAccount: {
        organizationName: input.organizationName,
        legalName: input.organizationName,
        organizationType: input.organizationType,
        contactPersonName: input.name,
        contactEmail: email,
        contactPhone: input.contactPhone,
        gstin: input.gstin,
        billingAddress: input.billingAddress,
        deliveryAddress: input.deliveryAddress,
        status: "APPROVED",
      },
    });

    logger.info({ userId: user.id }, "Business account registered");
    return {
      token: issueAuthToken(user.id, user.tokenVersion),
      user: toAuthenticatedUser(user),
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError("An account already exists for this email. Please sign in.", 409);
    }
    throw error;
  }
}

export async function loginWithOtp(email: string, otp: string) {
  const normalizedEmail = normalizeEmail(email);
  const user = await BusinessUserModel.findOne({ email: normalizedEmail }).exec();
  const challenge = await BusinessAuthOtpModel.findOne({
    email: normalizedEmail,
    purpose: "AUTHENTICATION",
  })
    .select("+otpHash")
    .exec();

  if (!user || !user.isActive || !challenge) {
    throw new AppError("Invalid or expired sign-in code.", 401);
  }

  if (challenge.expiresAt <= new Date()) {
    await BusinessAuthOtpModel.deleteOne({ _id: challenge._id }).exec();
    throw new AppError("Invalid or expired sign-in code.", 401);
  }

  if (challenge.attempts >= env.OTP_MAX_ATTEMPTS) {
    await BusinessAuthOtpModel.deleteOne({ _id: challenge._id }).exec();
    throw new AppError("Too many invalid codes. Request a new code.", 429);
  }

  const matches = await bcrypt.compare(otp, challenge.otpHash);
  if (!matches) {
    await BusinessAuthOtpModel.updateOne(
      { _id: challenge._id },
      { $inc: { attempts: 1 } },
    ).exec();
    throw new AppError("Invalid or expired sign-in code.", 401);
  }

  const consumed = await BusinessAuthOtpModel.deleteOne({
    _id: challenge._id,
    otpHash: challenge.otpHash,
    attempts: { $lt: env.OTP_MAX_ATTEMPTS },
  }).exec();

  if (consumed.deletedCount !== 1) {
    throw new AppError("Invalid or expired sign-in code.", 401);
  }

  const verifiedUser = await BusinessUserModel.findOneAndUpdate(
    { _id: user._id, isActive: true, tokenVersion: user.tokenVersion },
    { $set: { emailVerified: true } },
    { new: true, runValidators: true },
  ).exec();

  if (!verifiedUser) {
    throw new AppError("Invalid or expired sign-in code.", 401);
  }

  logger.info({ userId: verifiedUser.id }, "Business user signed in with email code");
  return {
    token: issueAuthToken(verifiedUser.id, verifiedUser.tokenVersion),
    user: toAuthenticatedUser(verifiedUser),
  };
}

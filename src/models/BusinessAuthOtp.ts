import mongoose, { type Model } from "mongoose";

const { model, models, Schema } = mongoose;

interface BusinessAuthOtpFields {
  email: string;
  purpose: "AUTHENTICATION" | "EMAIL_VERIFICATION";
  otpHash: string;
  attempts: number;
  resendCount: number;
  expiresAt: Date;
  lastSentAt: Date;
}

const businessAuthOtpSchema = new Schema<BusinessAuthOtpFields>(
  {
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    purpose: { type: String, enum: ["AUTHENTICATION", "EMAIL_VERIFICATION"], default: "AUTHENTICATION", required: true },
    otpHash: { type: String, required: true, select: false },
    attempts: { type: Number, default: 0, min: 0, required: true },
    resendCount: { type: Number, default: 1, min: 1, required: true },
    expiresAt: { type: Date, required: true },
    lastSentAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "business_auth_otps" },
);

businessAuthOtpSchema.index({ email: 1 }, { unique: true });
businessAuthOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const BusinessAuthOtpModel =
  (models.BusinessAuthOtp as Model<BusinessAuthOtpFields> | undefined) ??
  model<BusinessAuthOtpFields>("BusinessAuthOtp", businessAuthOtpSchema);

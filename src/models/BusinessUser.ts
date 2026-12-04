import mongoose, { type HydratedDocument, type Model } from "mongoose";

const { model, models, Schema } = mongoose;

export type BusinessUserRole = "CLIENT" | "ADMIN";

interface BusinessUserFields {
  name: string;
  email: string;
  passwordHash: string;
  role: BusinessUserRole;
  isActive: boolean;
  emailVerified: boolean;
  tokenVersion: number;
}

const businessUserSchema = new Schema<BusinessUserFields>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["CLIENT", "ADMIN"], default: "CLIENT", required: true },
    isActive: { type: Boolean, default: true, required: true },
    emailVerified: { type: Boolean, default: false, required: true },
    tokenVersion: { type: Number, default: 0, min: 0, required: true },
  },
  { timestamps: true, collection: "business_users" },
);

businessUserSchema.index({ email: 1 }, { unique: true });

export type BusinessUserDocument = HydratedDocument<BusinessUserFields>;
export const BusinessUserModel =
  (models.BusinessUser as Model<BusinessUserFields> | undefined) ??
  model<BusinessUserFields>("BusinessUser", businessUserSchema);

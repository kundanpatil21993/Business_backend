import mongoose, { type HydratedDocument, type Model, type Types } from "mongoose";

const { model, models, Schema } = mongoose;

export type BusinessUserRole = "CLIENT" | "ADMIN";

export interface BusinessAddressFields {
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface BusinessAccountFields {
  _id?: Types.ObjectId;
  organizationName: string;
  legalName: string;
  organizationType: string;
  contactPersonName: string;
  contactEmail: string;
  contactPhone: string;
  gstin?: string;
  billingAddress: BusinessAddressFields;
  deliveryAddress: BusinessAddressFields;
  status: "APPROVED";
}

interface BusinessUserFields {
  name: string;
  email: string;
  passwordHash: string;
  role: BusinessUserRole;
  isActive: boolean;
  emailVerified: boolean;
  tokenVersion: number;
  businessAccount?: BusinessAccountFields;
  createdAt?: Date;
  updatedAt?: Date;
}

const businessAddressSchema = new Schema<BusinessAddressFields>(
  {
    addressLine1: { type: String, required: true, trim: true, maxlength: 200 },
    addressLine2: { type: String, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    pinCode: { type: String, required: true, match: /^[1-9]\d{5}$/ },
  },
  { _id: false },
);

const businessAccountSchema = new Schema<BusinessAccountFields>(
  {
    organizationName: { type: String, required: true, trim: true, maxlength: 160 },
    legalName: { type: String, required: true, trim: true, maxlength: 160 },
    organizationType: { type: String, required: true, trim: true, maxlength: 40 },
    contactPersonName: { type: String, required: true, trim: true, maxlength: 160 },
    contactEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    contactPhone: { type: String, required: true, trim: true, maxlength: 20 },
    gstin: { type: String, trim: true, uppercase: true, maxlength: 15 },
    billingAddress: { type: businessAddressSchema, required: true },
    deliveryAddress: { type: businessAddressSchema, required: true },
    status: { type: String, enum: ["APPROVED"], default: "APPROVED", required: true },
  },
  { timestamps: true },
);

const businessUserSchema = new Schema<BusinessUserFields>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["CLIENT", "ADMIN"], default: "CLIENT", required: true },
    isActive: { type: Boolean, default: true, required: true },
    emailVerified: { type: Boolean, default: false, required: true },
    tokenVersion: { type: Number, default: 0, min: 0, required: true },
    businessAccount: { type: businessAccountSchema },
  },
  { timestamps: true, collection: "business_users" },
);

businessUserSchema.index({ email: 1 }, { unique: true });

export type BusinessUserDocument = HydratedDocument<BusinessUserFields>;
export const BusinessUserModel =
  (models.BusinessUser as Model<BusinessUserFields> | undefined) ??
  model<BusinessUserFields>("BusinessUser", businessUserSchema);

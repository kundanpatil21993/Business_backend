import type { RequestHandler } from "express";
import { BusinessUserModel, type BusinessAccountFields } from "../models/BusinessUser.js";
import { asyncHandler } from "../utils/async-handler.js";
import { AppError } from "../utils/app-error.js";

const ownerPermissions = [
  "manage_organisation",
  "manage_members",
  "submit_requirements",
  "approve_quotations",
];

function toOwnerMembership(account: BusinessAccountFields) {
  const id = account._id?.toString();
  if (!id) throw new Error("Business account is missing its identifier");

  return {
    id,
    role: "OWNER_ADMIN" as const,
    permissions: ownerPermissions,
    account: {
      id,
      organizationName: account.organizationName,
      organizationType: account.organizationType,
      status: account.status,
      legalName: account.legalName,
      contactPersonName: account.contactPersonName,
      contactEmail: account.contactEmail,
      contactPhone: account.contactPhone,
      gstin: account.gstin,
      billingAddress: account.billingAddress,
      deliveryAddress: account.deliveryAddress,
    },
  };
}

export const currentBusinessMemberships: RequestHandler = asyncHandler(async (_req, res) => {
  const user = await BusinessUserModel.findById(res.locals.authUser?.id)
    .select("businessAccount")
    .exec();
  if (!user) throw new AppError("Unauthorized", 401);

  const memberships = user.businessAccount ? [toOwnerMembership(user.businessAccount)] : [];

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, memberships });
});

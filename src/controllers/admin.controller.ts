import type { RequestHandler } from "express";
import { Types } from "mongoose";
import { logger } from "../config/logger.js";
import { BusinessUserModel } from "../models/BusinessUser.js";
import { AppError } from "../utils/app-error.js";
import { asyncHandler } from "../utils/async-handler.js";

const customerFilter = {
  role: "CLIENT" as const,
  businessAccount: { $exists: true },
};

export const adminOverview: RequestHandler = asyncHandler(async (_req, res) => {
  const businessCustomers = await BusinessUserModel.countDocuments(customerFilter).exec();
  logger.info({ adminId: res.locals.authUser?.id, action: "admin.overview.read" }, "Business admin action");
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, businessCustomers });
});

export const adminBusinessCustomers: RequestHandler = asyncHandler(async (_req, res) => {
  logger.info({ adminId: res.locals.authUser?.id, action: "admin.business_customers.list" }, "Business admin action");
  const users = await BusinessUserModel.find(customerFilter)
    .select("name email businessAccount createdAt")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()
    .exec();

  const customers = users.flatMap((user) => {
    const account = user.businessAccount;
    if (!account?._id) return [];
    return [{
      id: account._id.toString(),
      organizationName: account.organizationName,
      contactPersonName: account.contactPersonName,
      email: user.email,
      contactPhone: account.contactPhone,
      organizationType: account.organizationType,
      registeredAt: user.createdAt?.toISOString() ?? null,
    }];
  });

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, customers });
});

export const adminUsers: RequestHandler = asyncHandler(async (_req, res) => {
  const users = await BusinessUserModel.find({ role: "ADMIN" })
    .select("name email role isActive emailVerified createdAt")
    .sort({ createdAt: 1 })
    .limit(100)
    .lean()
    .exec();

  logger.info({ adminId: res.locals.authUser?.id, action: "admin.users.list" }, "Business admin action");
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    users: users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt?.toISOString() ?? null,
    })),
  });
});

export const updateAdminUserRole: RequestHandler = asyncHandler(async (req, res) => {
  const target = await BusinessUserModel.findOne({ email: req.body.email })
    .select("role isActive emailVerified tokenVersion")
    .exec();
  if (!target) throw new AppError("No account found for that email.", 404);
  if (!target.isActive || !target.emailVerified) {
    throw new AppError("Only active, email-verified accounts can be assigned a role.", 409);
  }
  if (target.role === req.body.role) {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ success: true, role: target.role });
    return;
  }

  const currentAdminId = res.locals.authUser?.id;
  if (target.id === currentAdminId && req.body.role !== "ADMIN") {
    throw new AppError("You cannot remove your own admin access.", 409);
  }

  if (target.role === "ADMIN" && req.body.role === "CLIENT") {
    const activeAdminCount = await BusinessUserModel.countDocuments({
      role: "ADMIN",
      isActive: true,
      emailVerified: true,
    }).exec();
    if (activeAdminCount <= 1) {
      throw new AppError("At least one active admin must remain.", 409);
    }
  }

  const updated = await BusinessUserModel.findOneAndUpdate(
    {
      _id: new Types.ObjectId(target.id),
      role: target.role,
      tokenVersion: target.tokenVersion,
    },
    {
      $set: { role: req.body.role },
      $inc: { tokenVersion: 1 },
    },
    { new: true, runValidators: true },
  )
    .select("role")
    .exec();
  if (!updated) throw new AppError("This account changed while you were updating it. Refresh and try again.", 409);

  logger.info(
    {
      adminId: currentAdminId,
      targetUserId: target.id,
      role: updated.role,
      action: "admin.user.role.update",
    },
    "Business admin action",
  );
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ success: true, role: updated.role });
});

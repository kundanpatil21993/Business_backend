import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { BusinessAuthOtpModel } from "../models/BusinessAuthOtp.js";
import { BusinessUserModel } from "../models/BusinessUser.js";

mongoose.set("strictQuery", true);

export async function connectDatabase() {
  await mongoose.connect(env.DATABASE_URL);
  await Promise.all([
    BusinessUserModel.createIndexes(),
    BusinessAuthOtpModel.createIndexes(),
  ]);
  logger.info("Connected to the business database");
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}

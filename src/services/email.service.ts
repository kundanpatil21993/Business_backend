import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/app-error.js";

export function assertEmailDeliveryConfigured() {
  if (!env.ZOHO_ZEPTO_API_KEY || !env.ZOHO_ZEPTO_FROM_EMAIL) {
    throw new AppError("Email verification is temporarily unavailable", 503);
  }
}

async function sendCodeEmail(email: string, otp: string, subject: string, purpose: string) {
  assertEmailDeliveryConfigured();
  const expiryMinutes = env.OTP_EXPIRY_MINUTES;
  let response: Response;

  try {
    response = await fetch(env.ZOHO_ZEPTO_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Zoho-enczapikey ${env.ZOHO_ZEPTO_API_KEY}`,
      },
      body: JSON.stringify({
        from: {
          address: env.ZOHO_ZEPTO_FROM_EMAIL,
          name: env.ZOHO_ZEPTO_FROM_NAME,
        },
        to: [{ email_address: { address: email, name: email } }],
        subject,
        htmlbody: `<p>Your GoPaper Business ${purpose} code is <strong>${otp}</strong>.</p><p>It expires in ${expiryMinutes} minutes. Do not share this code with anyone.</p>`,
        textbody: `Your GoPaper Business ${purpose} code is ${otp}. It expires in ${expiryMinutes} minutes. Do not share this code with anyone.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    logger.error({ err: error }, "Business code email request failed");
    throw new AppError("Unable to send a code right now", 503);
  }

  if (!response.ok) {
    logger.error({ statusCode: response.status }, "Business code email provider rejected the request");
    throw new AppError("Unable to send a code right now", 503);
  }
}

export function sendSignInCode(email: string, otp: string) {
  return sendCodeEmail(email, otp, "Your GoPaper Business sign-in code", "sign-in");
}

export function sendRegistrationCode(email: string, otp: string) {
  return sendCodeEmail(email, otp, "Verify your GoPaper Business email", "email verification");
}

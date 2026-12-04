import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/app-error.js";

export function assertSignInEmailConfigured() {
  if (!env.ZOHO_ZEPTO_API_KEY || !env.ZOHO_ZEPTO_FROM_EMAIL) {
    throw new AppError("Email sign-in is temporarily unavailable", 503);
  }
}

export async function sendSignInCode(email: string, otp: string) {
  assertSignInEmailConfigured();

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
        subject: "Your GoPaper Business sign-in code",
        htmlbody: `<p>Your GoPaper Business sign-in code is <strong>${otp}</strong>.</p><p>It expires in ${expiryMinutes} minutes. Do not share this code with anyone.</p>`,
        textbody: `Your GoPaper Business sign-in code is ${otp}. It expires in ${expiryMinutes} minutes. Do not share this code with anyone.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    logger.error({ err: error }, "Sign-in code email request failed");
    throw new AppError("Unable to send a sign-in code right now", 503);
  }

  if (!response.ok) {
    logger.error({ statusCode: response.status }, "Sign-in code email provider rejected the request");
    throw new AppError("Unable to send a sign-in code right now", 503);
  }
}

import "dotenv/config";

const isProd = process.env.NODE_ENV === "production";

if (isProd && (!process.env.JWT_ACCESS_SECRET || !process.env.JWT_REFRESH_SECRET)) {
  throw new Error("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in production");
}

const otpProvider = (process.env.OTP_PROVIDER ?? "console") as "console" | "fast2sms" | "twilio";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  isProd,
  clientOrigins: (process.env.CLIENT_URL ?? "http://localhost:5173")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, "")),
  accessSecret: process.env.JWT_ACCESS_SECRET ?? "dev-access-secret",
  refreshSecret: process.env.JWT_REFRESH_SECRET ?? "dev-refresh-secret",
  otpProvider,
  exposeDevOtp: otpProvider === "console" && (!isProd || process.env.SHOW_DEV_OTP === "true"),
  fast2smsKey: process.env.FAST2SMS_API_KEY ?? "",
  twilioSid: process.env.TWILIO_ACCOUNT_SID ?? "",
  twilioToken: process.env.TWILIO_AUTH_TOKEN ?? "",
  twilioFrom: process.env.TWILIO_FROM ?? "",
  cloudinary: {
    name: process.env.CLOUDINARY_CLOUD_NAME ?? "",
    key: process.env.CLOUDINARY_API_KEY ?? "",
    secret: process.env.CLOUDINARY_API_SECRET ?? "",
    enabled: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET),
  },
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID ?? "",
    keySecret: process.env.RAZORPAY_KEY_SECRET ?? "",
    enabled: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
  },
};

import { randomInt } from "crypto";
import { config } from "../config";

export const generateOtp = () => String(randomInt(100000, 1000000));

/** Sends an OTP via the configured provider. "console" just logs it (development). */
export async function sendOtp(phone: string, code: string): Promise<void> {
  if (config.otpProvider === "fast2sms") {
    const url =
      `https://www.fast2sms.com/dev/bulkV2?authorization=${encodeURIComponent(config.fast2smsKey)}` +
      `&route=otp&variables_values=${code}&numbers=${phone}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Fast2SMS request failed (${res.status})`);
    return;
  }
  if (config.otpProvider === "twilio") {
    const body = new URLSearchParams({
      To: `+91${phone}`,
      From: config.twilioFrom,
      Body: `Your FixNow verification code is ${code}. It is valid for 10 minutes.`,
    });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${config.twilioSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(`${config.twilioSid}:${config.twilioToken}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!res.ok) throw new Error(`Twilio request failed (${res.status})`);
    return;
  }
  console.log(`\n[OTP] ${phone} -> ${code}\n`);
}

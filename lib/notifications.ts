import { Resend } from "resend";
import { getSiteSettings } from "@/lib/store";
import { normalizeWhatsAppDigits, SECONDARY_PHONE_NUMBER } from "@/lib/settings";

export const DISPATCH_WHATSAPP_PHONE = (
  process.env.WHATSAPP_NOTIFY_TO || "436602276300"
).replace(/[^0-9]/g, "");

export const DISPATCH_EMAIL = (
  process.env.NOTIFICATION_EMAIL || "info@taxizell.at"
)
  .replace(/^["']|["']$/g, "")
  .trim();

export const RESEND_FROM_EMAIL = (
  process.env.RESEND_FROM_EMAIL || "First Class Drive <info@taxizell.at>"
)
  .replace(/^["']|["']$/g, "")
  .trim();

export function normalizeInternationalWhatsAppDigits(phone: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  // Convert international 00-prefixed numbers (e.g. 0043...) to E.164 digits (43...)
  return digits.startsWith("00") ? digits.slice(2) : digits;
}

export function buildWhatsAppUrl(message: string, phoneOverride?: string): string {
  const digits = normalizeInternationalWhatsAppDigits(phoneOverride || DISPATCH_WHATSAPP_PHONE);
  return `https://wa.me/${digits || DISPATCH_WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
}

async function resolveNotificationConfig() {
  try {
    const { settings } = await getSiteSettings();
    return {
      companyName: settings.companyName || "First Class Drive",
      dispatchEmail: settings.supportEmail || DISPATCH_EMAIL,
      phoneNumber: settings.phoneNumber || "+43 660 2276300",
      whatsappPhone: normalizeInternationalWhatsAppDigits(settings.whatsappNumber || settings.phoneNumber) || DISPATCH_WHATSAPP_PHONE,
      emailEnabled: settings.emailNotifications,
      whatsappEnabled: settings.whatsappNotifications,
    };
  } catch {
    return {
      companyName: "First Class Drive",
      dispatchEmail: DISPATCH_EMAIL,
      phoneNumber: "+43 660 2276300",
      whatsappPhone: DISPATCH_WHATSAPP_PHONE,
      emailEnabled: true,
      whatsappEnabled: true,
    };
  }
}

interface DispatchEmailOptions {
  subject: string;
  html: string;
  replyTo?: string;
  customerCopyTo?: string;
  customerCopySubject?: string;
}

export interface EmailSendResult {
  sent: boolean;
  simulated?: boolean;
  disabled?: boolean;
  error?: string;
}

export interface WhatsAppSendResult {
  sent: boolean;
  disabled?: boolean;
  provider?: string;
  whatsappUrl: string | null;
  error?: string;
}

export async function sendDispatchEmail({
  subject,
  html,
  replyTo,
  customerCopyTo,
  customerCopySubject,
}: DispatchEmailOptions): Promise<void> {
  const cfg = await resolveNotificationConfig();
  if (!cfg.emailEnabled) return;

  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.log(
      `[EMAIL SIMULATION] Target: ${cfg.dispatchEmail} | Subject: ${subject}. Set RESEND_API_KEY to send live emails.`
    );
    return;
  }

  try {
    const resend = new Resend(resendApiKey);
    const { error } = await resend.emails.send({
      from: RESEND_FROM_EMAIL,
      to: [cfg.dispatchEmail],
      replyTo,
      subject,
      html,
    });

    if (error) {
      console.error("Resend dispatch email error:", error);
    }

    if (customerCopyTo && customerCopySubject) {
      try {
        const { error: customerError } = await resend.emails.send({
          from: RESEND_FROM_EMAIL,
          to: [customerCopyTo],
          subject: customerCopySubject,
          html,
        });
        if (customerError) {
          console.error("Resend customer copy error:", customerError);
        }
      } catch (customerErr) {
        console.error("Resend customer copy failed:", customerErr);
      }
    }
  } catch (err) {
    console.error("Resend email error:", err);
  }
}

/**
 * Sends a transactional email directly to a customer (e.g., on booking/rental status change).
 */
export async function sendCustomerEmail({
  to,
  subject,
  html,
  replyTo,
}: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<EmailSendResult> {
  const trimmedTo = to.trim();
  if (!trimmedTo) {
    return { sent: false, error: "Customer email is empty." };
  }

  const cfg = await resolveNotificationConfig();
  if (!cfg.emailEnabled) {
    return { sent: false, disabled: true };
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.log(
      `[CUSTOMER EMAIL SIMULATION] Target: ${trimmedTo} | Subject: ${subject}. Set RESEND_API_KEY to send live emails.`
    );
    return { sent: false, simulated: true };
  }

  try {
    const resend = new Resend(resendApiKey);
    const { error } = await resend.emails.send({
      from: RESEND_FROM_EMAIL,
      to: [trimmedTo],
      replyTo: replyTo || cfg.dispatchEmail,
      subject,
      html,
    });

    if (error) {
      console.error("Resend customer status email error:", error);
      return { sent: false, error: error.message || "Resend API error" };
    }
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Email request failed";
    console.error("Customer email error:", err);
    return { sent: false, error: message };
  }
}

async function deliverWhatsAppViaProvider(
  phoneDigits: string,
  message: string,
  options: { callMeBotKey?: string }
): Promise<{ sent: boolean; provider?: string; error?: string }> {
  // 1. Meta WhatsApp Cloud API
  const cloudToken = process.env.WHATSAPP_CLOUD_ACCESS_TOKEN;
  const cloudPhoneId = process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID;
  if (cloudToken && cloudPhoneId) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${cloudPhoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cloudToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: phoneDigits,
            type: "text",
            text: { body: message },
          }),
        }
      );
      if (!res.ok) {
        const text = await res.text();
        console.error("WhatsApp Cloud API error:", res.status, text);
        return { sent: false, provider: "meta", error: `HTTP ${res.status}` };
      }
      return { sent: true, provider: "meta" };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Request failed";
      console.error("WhatsApp Cloud API request failed:", err);
      return { sent: false, provider: "meta", error: errMsg };
    }
  }

  // 2. Twilio WhatsApp API
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM;
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
      const fromFormatted = twilioFrom.startsWith("whatsapp:")
        ? twilioFrom
        : `whatsapp:${twilioFrom}`;
      const params = new URLSearchParams({
        From: fromFormatted,
        To: `whatsapp:+${phoneDigits}`,
        Body: message,
      });

      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }
      );
      if (!res.ok) {
        const text = await res.text();
        console.error("Twilio WhatsApp error:", res.status, text);
        return { sent: false, provider: "twilio", error: `HTTP ${res.status}` };
      }
      return { sent: true, provider: "twilio" };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Request failed";
      console.error("Twilio WhatsApp request failed:", err);
      return { sent: false, provider: "twilio", error: errMsg };
    }
  }

  // 3. TextMeBot API (sends from your connected WhatsApp number to any recipient)
  const textMeBotKey = process.env.TEXTMEBOT_API_KEY?.trim();
  if (textMeBotKey) {
    try {
      const url = `https://api.textmebot.com/send.php?recipient=${encodeURIComponent(
        `+${phoneDigits}`
      )}&apikey=${encodeURIComponent(textMeBotKey)}&text=${encodeURIComponent(
        message
      )}&json=yes`;
      const res = await fetch(url);
      const rawText = await res.text();
      if (!res.ok) {
        console.error("TextMeBot WhatsApp error:", res.status, rawText);
        return { sent: false, provider: "textmebot", error: `HTTP ${res.status}` };
      }
      try {
        const parsed = JSON.parse(rawText) as { status?: string; message?: string };
        if (parsed.status && parsed.status.toLowerCase() !== "success") {
          console.error("TextMeBot API error:", parsed);
          return {
            sent: false,
            provider: "textmebot",
            error: parsed.message || "TextMeBot returned error",
          };
        }
      } catch {
        if (/error|not connected|invalid/i.test(rawText)) {
          console.error("TextMeBot API error:", rawText);
          return { sent: false, provider: "textmebot", error: rawText.slice(0, 120) };
        }
      }
      return { sent: true, provider: "textmebot" };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Request failed";
      console.error("TextMeBot request failed:", err);
      return { sent: false, provider: "textmebot", error: errMsg };
    }
  }

  // 4. CallMeBot API (dispatch phone only; API keys are bound to a single registered recipient)
  const { callMeBotKey } = options;
  if (callMeBotKey) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=+${phoneDigits}&text=${encodeURIComponent(
        message
      )}&apikey=${encodeURIComponent(callMeBotKey)}`;
      const res = await fetch(url);
      if (!res.ok) {
        const text = await res.text();
        console.error("CallMeBot WhatsApp error:", res.status, text);
        return { sent: false, provider: "callmebot", error: `HTTP ${res.status}` };
      }
      return { sent: true, provider: "callmebot" };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Request failed";
      console.error("CallMeBot request failed:", err);
      return { sent: false, provider: "callmebot", error: errMsg };
    }
  }

  // 5. Generic Webhook (e.g. n8n, Evolution API, WPPConnect on VPS)
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: `+${phoneDigits}`,
          phone: phoneDigits,
          message,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        console.error("WhatsApp webhook error:", res.status, text);
        return { sent: false, provider: "webhook", error: `HTTP ${res.status}` };
      }
      return { sent: true, provider: "webhook" };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Request failed";
      console.error("WhatsApp webhook request failed:", err);
      return { sent: false, provider: "webhook", error: errMsg };
    }
  }

  return { sent: false };
}

/**
 * Sends a dispatch WhatsApp message through the configured server-side provider.
 */
export async function sendAutomaticWhatsApp(
  message: string,
  { includeSecondary = false }: { includeSecondary?: boolean } = {}
): Promise<void> {
  const cfg = await resolveNotificationConfig();
  if (!cfg.whatsappEnabled) return;

  const pingwaKey = process.env.PINGWA_API_KEY?.trim();
  if (pingwaKey) {
    try {
      const response = await fetch("https://pingwa.dev/v1/notify", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${pingwaKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: message }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        console.warn(`[WHATSAPP NOTICE] Pingwa dispatch failed with HTTP ${response.status}.`);
      }
    } catch {
      console.warn("[WHATSAPP NOTICE] Pingwa dispatch request failed.");
    }
    return;
  }

  const recipients = [
    { phone: cfg.whatsappPhone, callMeBotKey: process.env.CALLMEBOT_API_KEY },
  ];
  const secondaryPhone = normalizeInternationalWhatsAppDigits(SECONDARY_PHONE_NUMBER);
  if (includeSecondary && secondaryPhone !== cfg.whatsappPhone) {
    recipients.push({
      phone: secondaryPhone,
      callMeBotKey: process.env.CALLMEBOT_SECONDARY_API_KEY,
    });
  }

  await Promise.all(recipients.map(async ({ phone, callMeBotKey }) => {
    const result = await deliverWhatsAppViaProvider(phone, message, { callMeBotKey });
    if (!result.sent) {
      console.warn(
        `[WHATSAPP NOTICE] Dispatch delivery to +${phone} failed: ${result.error || "no automatic provider configured for this recipient"}.`
      );
    }
  }));
}

/**
 * Automatically sends a WhatsApp status message to a customer's phone number when a multi-recipient
 * provider is configured, and always returns a pre-filled click-to-chat wa.me URL fallback.
 */
export async function sendCustomerWhatsApp(
  customerPhone: string,
  message: string
): Promise<WhatsAppSendResult> {
  const digits = normalizeInternationalWhatsAppDigits(customerPhone);
  if (digits.length < 6) {
    return { sent: false, whatsappUrl: null, error: "Invalid customer phone number." };
  }

  const whatsappUrl = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  const cfg = await resolveNotificationConfig();
  if (!cfg.whatsappEnabled) {
    return { sent: false, disabled: true, whatsappUrl };
  }

  const result = await deliverWhatsAppViaProvider(digits, message, {});

  if (!result.sent && !result.provider) {
    console.log(
      `[CUSTOMER WHATSAPP NOTICE] Target: +${digits}. No multi-recipient WhatsApp provider configured; wa.me URL returned for admin.`
    );
  }

  return {
    sent: result.sent,
    provider: result.provider,
    whatsappUrl,
    error: result.error,
  };
}

export { resolveNotificationConfig };

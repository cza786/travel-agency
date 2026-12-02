import { Resend } from "resend";
import { getSiteSettings } from "@/lib/store";
import { normalizeWhatsAppDigits } from "@/lib/settings";

export const DISPATCH_WHATSAPP_PHONE = (
  process.env.WHATSAPP_NOTIFY_TO || "436602276300"
).replace(/[^0-9]/g, "");

export const DISPATCH_EMAIL =
  process.env.NOTIFICATION_EMAIL || "info@taxizell.at";

export const RESEND_FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || "First Class Drive <info@taxizell.at>";

export function buildWhatsAppUrl(message: string, phoneOverride?: string): string {
  const digits = normalizeWhatsAppDigits(phoneOverride || DISPATCH_WHATSAPP_PHONE);
  return `https://wa.me/${digits || DISPATCH_WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
}

async function resolveNotificationConfig() {
  try {
    const { settings } = await getSiteSettings();
    return {
      dispatchEmail: settings.supportEmail || DISPATCH_EMAIL,
      whatsappPhone: normalizeWhatsAppDigits(settings.whatsappNumber || settings.phoneNumber) || DISPATCH_WHATSAPP_PHONE,
      emailEnabled: settings.emailNotifications,
      whatsappEnabled: settings.whatsappNotifications,
    };
  } catch {
    return {
      dispatchEmail: DISPATCH_EMAIL,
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
 * Automatically sends a WhatsApp message to the configured dispatch WhatsApp number
 * using the configured server-side provider (Meta Cloud API, Twilio, CallMeBot, or custom webhook).
 */
export async function sendAutomaticWhatsApp(message: string): Promise<void> {
  const cfg = await resolveNotificationConfig();
  if (!cfg.whatsappEnabled) return;
  const phone = cfg.whatsappPhone;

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
            to: phone,
            type: "text",
            text: { body: message },
          }),
        }
      );
      if (!res.ok) {
        console.error("WhatsApp Cloud API error:", res.status, await res.text());
      }
      return;
    } catch (err) {
      console.error("WhatsApp Cloud API request failed:", err);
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
        To: `whatsapp:+${phone}`,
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
        console.error("Twilio WhatsApp error:", res.status, await res.text());
      }
      return;
    } catch (err) {
      console.error("Twilio WhatsApp request failed:", err);
    }
  }

  // 3. CallMeBot API
  const callMeBotKey = process.env.CALLMEBOT_API_KEY;
  if (callMeBotKey) {
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=+${phone}&text=${encodeURIComponent(
        message
      )}&apikey=${encodeURIComponent(callMeBotKey)}`;
      const res = await fetch(url);
      if (!res.ok) {
        console.error("CallMeBot WhatsApp error:", res.status, await res.text());
      }
      return;
    } catch (err) {
      console.error("CallMeBot request failed:", err);
    }
  }

  // 4. Generic Webhook (e.g. n8n, Evolution API, WPPConnect on VPS)
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: `+${phone}`,
          phone,
          message,
        }),
      });
      if (!res.ok) {
        console.error("WhatsApp webhook error:", res.status, await res.text());
      }
      return;
    } catch (err) {
      console.error("WhatsApp webhook request failed:", err);
    }
  }

  console.log(
    `[WHATSAPP NOTICE] Target: +${phone}. No automatic WhatsApp provider configured; click-to-chat wa.me URL returned to customer.`
  );
}

import { Resend } from "resend";

export const DISPATCH_WHATSAPP_PHONE = (
  process.env.WHATSAPP_NOTIFY_TO || "436602276300"
).replace(/[^0-9]/g, "");

export const DISPATCH_EMAIL =
  process.env.NOTIFICATION_EMAIL || "info@zelttaxi.at";

export const RESEND_FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || "First Class Drive <onboarding@resend.dev>";

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${DISPATCH_WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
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
  const resendApiKey = process.env.RESEND_API_KEY;
  if (!resendApiKey) {
    console.log(
      `[EMAIL SIMULATION] Target: ${DISPATCH_EMAIL} | Subject: ${subject}. Set RESEND_API_KEY to send live emails.`
    );
    return;
  }

  try {
    const resend = new Resend(resendApiKey);
    const { error } = await resend.emails.send({
      from: RESEND_FROM_EMAIL,
      to: [DISPATCH_EMAIL],
      replyTo,
      subject,
      html,
    });

    if (error) {
      console.error("Resend dispatch email error:", error);
    }

    if (customerCopyTo && customerCopySubject) {
      try {
        await resend.emails.send({
          from: RESEND_FROM_EMAIL,
          to: [customerCopyTo],
          subject: customerCopySubject,
          html,
        });
      } catch {
        // Non-fatal: customer confirmation copy failure shouldn't block booking
      }
    }
  } catch (err) {
    console.error("Resend email error:", err);
  }
}

/**
 * Automatically sends a WhatsApp message to DISPATCH_WHATSAPP_PHONE (+43 660 2276300)
 * using the configured server-side provider (Meta Cloud API, Twilio, CallMeBot, or custom webhook).
 */
export async function sendAutomaticWhatsApp(message: string): Promise<void> {
  const phone = DISPATCH_WHATSAPP_PHONE;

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

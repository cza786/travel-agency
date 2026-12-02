"use server";

import { insertContactMessage } from "@/lib/store";
import { escapeHtml } from "@/lib/sanitize";
import { sendAutomaticWhatsApp, sendDispatchEmail } from "@/lib/notifications";

export interface ContactFormState {
  success: boolean;
  message?: string;
  error?: string;
}

export async function submitContactMessage(formData: FormData): Promise<ContactFormState> {
  const name = formData.get("name")?.toString().trim();
  const email = formData.get("email")?.toString().trim();
  const message = formData.get("message")?.toString().trim();
  const locale = formData.get("locale")?.toString() || "de";

  if (!name || name.length < 2) {
    return {
      success: false,
      error: locale === "de" ? "Bitte geben Sie Ihren Namen ein." : locale === "ar" ? "يرجى إدخال اسمك." : "Please enter your name.",
    };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      success: false,
      error: locale === "de" ? "Bitte geben Sie eine gültige E-Mail-Adresse ein." : locale === "ar" ? "يرجى إدخال بريد إلكتروني صحيح." : "Please enter a valid email address.",
    };
  }

  if (!message || message.length < 5) {
    return {
      success: false,
      error: locale === "de" ? "Bitte verfassen Sie eine kurze Nachricht." : locale === "ar" ? "يرجى كتابة رسالتك." : "Please write a brief message.",
    };
  }

  try {
    const dbRes = await insertContactMessage({
      name,
      email,
      message,
      locale,
    });
    if (!dbRes.ok) {
      console.error("Contact message persistence failed:", dbRes.error);
    }
  } catch (dbErr) {
    console.error("Contact message persistence error:", dbErr);
  }

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeLocale = escapeHtml(locale);
  const safeMessage = escapeHtml(message);

  const waMessage = [
    `*First Class Drive – Kontaktanfrage*`,
    `----------------------------------------`,
    `👤 *Name:* ${name}`,
    `✉️ *E-Mail:* ${email}`,
    `🌐 *Sprache:* ${locale}`,
    `💬 *Nachricht:* ${message}`,
  ].join("\n");

  const html = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; background: #080A0C; color: #E4E7EC; padding: 24px; border-radius: 12px; border: 1px solid #2E343E;">
            <h2 style="color: #DFBA73; margin-top: 0;">Neue Kontaktanfrage</h2>
            <p><strong>Name:</strong> ${safeName}</p>
            <p><strong>E-Mail:</strong> ${safeEmail}</p>
            <p><strong>Sprache:</strong> ${safeLocale}</p>
            <hr style="border: 0; border-top: 1px solid #2E343E; margin: 20px 0;" />
            <p><strong>Nachricht:</strong></p>
            <div style="background: #101318; padding: 16px; border-radius: 8px; border: 1px solid #2E343E; white-space: pre-wrap;">${safeMessage}</div>
          </div>
        `;

  await Promise.allSettled([
    sendDispatchEmail({
      subject: `Neue Kontaktanfrage von ${safeName}`,
      html,
      replyTo: email,
    }),
    sendAutomaticWhatsApp(waMessage),
  ]);

  return {
    success: true,
    message: locale === "de"
      ? "Vielen Dank! Ihre Nachricht wurde erfolgreich übermittelt. Wir melden uns in Kürze bei Ihnen."
      : locale === "ar"
      ? "شكراً لتواصلك معنا! تم إرسال رسالتك بنجاح وسنقوم بالرد عليك في أقرب وقت."
      : "Thank you! Your message has been sent successfully. We will get back to you shortly.",
  };
}

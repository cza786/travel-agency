"use server";

import { rentalFormSchema, RentalResponse } from "@/lib/rentalSchema";
import { query } from "@/lib/db";
import { escapeHtml } from "@/lib/sanitize";
import {
  buildWhatsAppUrl,
  sendAutomaticWhatsApp,
  sendDispatchEmail,
} from "@/lib/notifications";

export async function submitRentalInquiry(formData: unknown): Promise<RentalResponse> {
  const result = rentalFormSchema.safeParse(formData);

  if (!result.success) {
    const errorMsg = result.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ");
    return {
      success: false,
      error: errorMsg || "Invalid form data",
    };
  }

  const data = result.data;
  const referenceId = `FCD-RENT-${Math.floor(100000 + Math.random() * 900000)}`;

  // Construct WhatsApp dispatch message
  const waMessage = [
    `*First Class Drive – Mietwagenanfrage #${referenceId}*`,
    `----------------------------------------`,
    `👤 *Name:* ${data.name}`,
    `✉️ *E-Mail:* ${data.email}`,
    `📞 *Telefon:* ${data.phone}`,
    `📍 *Abholort / Zustelladresse:* ${data.pickup}`,
    `📅 *Mietbeginn:* ${data.startDate}`,
    `⏱️ *Mietende:* ${data.endDate}`,
    data.notes ? `📝 *Gewünschtes Fahrzeug / Notizen:* ${data.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const whatsappUrl = buildWhatsAppUrl(waMessage);

  // Persist to PostgreSQL Database
  try {
    await query(
      `INSERT INTO public.rentals (
        reference_id, name, email, phone, pickup, start_date, end_date, notes, locale, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        referenceId,
        data.name,
        data.email,
        data.phone,
        data.pickup,
        data.startDate,
        data.endDate,
        data.notes || null,
        data.locale,
        "pending",
      ]
    );
  } catch (dbErr) {
    console.error("PostgreSQL rental insert error:", dbErr);
  }

  // Email & WhatsApp Dispatch
  const safePickup = escapeHtml(data.pickup);
  const safeStartDate = escapeHtml(data.startDate);
  const safeEndDate = escapeHtml(data.endDate);
  const safeNotes = data.notes ? escapeHtml(data.notes) : null;
  const safeName = escapeHtml(data.name);
  const safeEmail = escapeHtml(data.email);
  const safePhone = escapeHtml(data.phone);

  const htmlContent = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background-color: #080A0C; color: #E4E7EC; border: 1px solid #2E343E; border-radius: 12px; overflow: hidden; padding: 24px;">
          <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid #2E343E;">
            <h1 style="color: #FFFFFF; font-size: 20px; letter-spacing: 2px; margin: 0 0 6px 0;">FIRST CLASS DRIVE</h1>
            <p style="color: #DFBA73; font-size: 13px; font-weight: 600; margin: 0 0 4px 0;">MIETWAGEN & EXKLUSIVE FAHRZEUGVERMIETUNG</p>
            <p style="color: #9CA3AF; font-size: 12px; margin: 0;">Zell am See, Österreich • Mietwagenanfrage #${referenceId}</p>
          </div>
          
          <div style="padding: 24px 0;">
            <h2 style="color: #FFFFFF; font-size: 16px; margin-top: 0;">Mietdaten</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF; width: 160px;">Abholort / Zustellung:</td>
                <td style="padding: 8px 0; color: #FFFFFF; font-weight: 600;">${safePickup}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">Mietbeginn:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safeStartDate}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">Mietende:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safeEndDate}</td>
              </tr>
              ${safeNotes ? `
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF; vertical-align: top;">Fahrzeug / Notizen:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safeNotes}</td>
              </tr>
              ` : ""}
            </table>

            <h2 style="color: #FFFFFF; font-size: 16px; margin-top: 24px;">Kontaktdaten</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF; width: 160px;">Name:</td>
                <td style="padding: 8px 0; color: #FFFFFF; font-weight: 600;">${safeName}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">E-Mail:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safeEmail}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">Telefonnummer:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safePhone}</td>
              </tr>
            </table>
          </div>

          <div style="text-align: center; padding-top: 20px; border-top: 1px solid #2E343E; color: #6B7280; font-size: 12px;">
            <p style="margin: 0;">First Class Drive • Zell am See, Österreich</p>
          </div>
        </div>
      `;

  await Promise.allSettled([
    sendDispatchEmail({
      subject: `Neue Mietwagenanfrage #${referenceId} - ${data.name}`,
      html: htmlContent,
      replyTo: data.email,
      customerCopyTo: data.email,
      customerCopySubject: `Ihre Mietwagenanfrage #${referenceId} – First Class Drive Zell am See`,
    }),
    sendAutomaticWhatsApp(waMessage),
  ]);

  return {
    success: true,
    referenceId,
    whatsappUrl,
    message: "Ihre Mietwagenanfrage wurde erfolgreich übermittelt.",
  };
}

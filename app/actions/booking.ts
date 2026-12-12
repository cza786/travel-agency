"use server";

import { bookingFormSchema, BookingResponse } from "@/lib/bookingSchema";
import { getSiteSettings, insertBooking } from "@/lib/store";
import { escapeHtml } from "@/lib/sanitize";
import {
  buildWhatsAppUrl,
  sendAutomaticWhatsApp,
  sendDispatchEmail,
} from "@/lib/notifications";

export async function submitBookingInquiry(formData: unknown): Promise<BookingResponse> {
  const result = bookingFormSchema.safeParse(formData);

  if (!result.success) {
    const errorMsg = result.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ");
    return {
      success: false,
      error: errorMsg || "Invalid form data",
    };
  }

  const data = result.data;
  const referenceId = `FCD-${Math.floor(100000 + Math.random() * 900000)}`;

  const waMessage = [
    `*First Class Drive – Buchungsanfrage #${referenceId}*`,
    `----------------------------------------`,
    `👤 *Kunde:* ${data.fullName}`,
    `📞 *Tel:* ${data.phone}`,
    `✉️ *E-Mail:* ${data.email}`,
    `📍 *Von:* ${data.pickup}`,
    `🏁 *Nach:* ${data.dropoff}`,
    `📅 *Datum & Zeit:* ${data.date} um ${data.time}`,
    data.flightNumber ? `✈️ *Flugnummer:* ${data.flightNumber}` : null,
    `👥 *Passagiere:* ${data.passengers} | 🧳 *Gepäck:* ${data.luggage}`,
    `🚘 *Fahrzeug:* ${data.vehicle}`,
    data.notes ? `📝 *Notizen:* ${data.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  let whatsappPhone: string | undefined;
  let companyName = "First Class Drive";
  try {
    const { settings } = await getSiteSettings();
    whatsappPhone = settings.whatsappNumber || settings.phoneNumber;
    companyName = settings.companyName || companyName;
  } catch {
    // fallback to defaults
  }

  const whatsappUrl = buildWhatsAppUrl(waMessage, whatsappPhone);

  try {
    const dbRes = await insertBooking({
      referenceId,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      pickup: data.pickup,
      dropoff: data.dropoff,
      date: data.date,
      time: data.time,
      flightNumber: data.flightNumber,
      passengers: data.passengers,
      luggage: data.luggage,
      vehicle: data.vehicle,
      notes: data.notes,
      locale: data.locale,
    });
    if (!dbRes.ok) {
      console.error("Booking persistence failed:", dbRes.error);
    }
  } catch (dbErr) {
    console.error("Booking persistence error:", dbErr);
  }

  const safePickup = escapeHtml(data.pickup);
  const safeDropoff = escapeHtml(data.dropoff);
  const safeFullName = escapeHtml(data.fullName);
  const safePhone = escapeHtml(data.phone);
  const safeEmail = escapeHtml(data.email);
  const safeVehicle = escapeHtml(data.vehicle);
  const safeDate = escapeHtml(data.date);
  const safeTime = escapeHtml(data.time);
  const safeFlight = data.flightNumber ? escapeHtml(data.flightNumber) : null;
  const safeNotes = data.notes ? escapeHtml(data.notes) : null;
  const safeCompany = escapeHtml(companyName);

  const htmlContent = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background-color: #080A0C; color: #E4E7EC; border: 1px solid #2E343E; border-radius: 12px; overflow: hidden; padding: 24px;">
          <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid #2E343E;">
            <h1 style="color: #FFFFFF; font-size: 20px; letter-spacing: 2px; margin: 0 0 6px 0;">${safeCompany.toUpperCase()}</h1>
            <p style="color: #9CA3AF; font-size: 13px; margin: 0;">Zell am See, Österreich • Buchungsanfrage #${referenceId}</p>
          </div>
          
          <div style="padding: 24px 0;">
            <h2 style="color: #FFFFFF; font-size: 16px; margin-top: 0;">Fahrtdaten</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF; width: 140px;">Abholadresse:</td>
                <td style="padding: 8px 0; color: #FFFFFF; font-weight: 600;">${safePickup}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">Zieladresse:</td>
                <td style="padding: 8px 0; color: #FFFFFF; font-weight: 600;">${safeDropoff}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">Datum & Uhrzeit:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safeDate} um ${safeTime} Uhr</td>
              </tr>
              ${safeFlight ? `<tr><td style="padding: 8px 0; color: #9CA3AF;">Flugnummer:</td><td style="padding: 8px 0; color: #FFFFFF;">${safeFlight}</td></tr>` : ""}
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">Fahrgäste & Gepäck:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${Number(data.passengers) || 1} Personen · ${Number(data.luggage) || 0} Gepäckstücke</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">Gewünschtes Fahrzeug:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safeVehicle}</td>
              </tr>
            </table>

            <h2 style="color: #FFFFFF; font-size: 16px; margin-top: 24px;">Kontaktdaten</h2>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF; width: 140px;">Name:</td>
                <td style="padding: 8px 0; color: #FFFFFF; font-weight: 600;">${safeFullName}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">Telefon:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safePhone}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #9CA3AF;">E-Mail:</td>
                <td style="padding: 8px 0; color: #FFFFFF;">${safeEmail}</td>
              </tr>
            </table>

            ${safeNotes ? `
              <h2 style="color: #FFFFFF; font-size: 16px; margin-top: 24px;">Anmerkungen / Sondergepäck</h2>
              <div style="background-color: #14171C; border: 1px solid #2E343E; border-radius: 8px; padding: 12px; font-size: 14px; color: #B8BFC9;">
                ${safeNotes}
              </div>
            ` : ""}
          </div>

          <div style="text-align: center; padding-top: 20px; border-top: 1px solid #2E343E; font-size: 12px; color: #9CA3AF;">
            ${safeCompany} Zell am See • 24/7 VIP Chauffeur & Transfers
          </div>
        </div>
      `;

  await Promise.allSettled([
    sendDispatchEmail({
      subject: `Neue Buchungsanfrage #${referenceId} – ${data.pickup} -> ${data.dropoff}`,
      html: htmlContent,
      replyTo: data.email,
      customerCopyTo: data.email,
      customerCopySubject: `Ihre Buchungsanfrage #${referenceId} – ${companyName} Zell am See`,
    }),
    sendAutomaticWhatsApp(waMessage, { includeSecondary: true }),
  ]);

  return {
    success: true,
    referenceId,
    whatsappUrl,
    message: "Booking inquiry received successfully",
  };
}

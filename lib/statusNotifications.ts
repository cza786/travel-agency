import { escapeHtml } from "@/lib/sanitize";
import type { BookingRow, ContactMessageRow, RentalRow } from "@/lib/store";
import {
  resolveNotificationConfig,
  sendCustomerEmail,
  sendCustomerWhatsApp,
  type EmailSendResult,
  type WhatsAppSendResult,
} from "@/lib/notifications";

export type NotifiableStatus = "confirmed" | "cancelled" | "completed";
type SupportedLocale = "de" | "en" | "ar";

export interface StatusNotificationResult {
  triggered: boolean;
  status: string;
  customerEmail?: string;
  customerPhone?: string;
  email?: EmailSendResult;
  whatsapp?: WhatsAppSendResult;
}

interface StatusCopy {
  badge: string;
  accentColor: string;
  badgeBg: string;
  badgeBorder: string;
  subjectPrefix: string;
  greeting: (name: string) => string;
  bookingIntro: (ref: string) => string;
  rentalIntro: (ref: string) => string;
  closing: string;
}

interface LocaleLabels {
  reference: string;
  pickup: string;
  dropoff: string;
  dateTime: string;
  vehicle: string;
  rentalStart: string;
  rentalEnd: string;
  notes: string;
  questions: string;
  footerTagline: string;
}

const LOCALE_LABELS: Record<SupportedLocale, LocaleLabels> = {
  de: {
    reference: "Referenz",
    pickup: "Abholadresse",
    dropoff: "Zieladresse",
    dateTime: "Datum & Uhrzeit",
    vehicle: "Fahrzeug",
    rentalStart: "Mietbeginn",
    rentalEnd: "Mietende",
    notes: "Hinweise / Fahrzeug",
    questions: "Bei Fragen erreichen Sie uns jederzeit unter",
    footerTagline: "Zell am See, Österreich • 24/7 VIP Chauffeur & Transfers",
  },
  en: {
    reference: "Reference",
    pickup: "Pickup Location",
    dropoff: "Destination",
    dateTime: "Date & Time",
    vehicle: "Vehicle",
    rentalStart: "Rental Start",
    rentalEnd: "Rental End",
    notes: "Notes / Vehicle",
    questions: "If you have any questions, reach us anytime at",
    footerTagline: "Zell am See, Austria • 24/7 VIP Chauffeur & Transfers",
  },
  ar: {
    reference: "رقم المرجع",
    pickup: "موقع الانطلاق",
    dropoff: "الوجهة",
    dateTime: "التاريخ والوقت",
    vehicle: "المركبة",
    rentalStart: "بداية الإيجار",
    rentalEnd: "نهاية الإيجار",
    notes: "ملاحظات / المركبة",
    questions: "لأي استفسار يمكنكم التواصل معنا في أي وقت عبر",
    footerTagline: "زيل أم سي، النمسا • خدمة سائق خاص VIP على مدار الساعة",
  },
};

const STATUS_COPY: Record<SupportedLocale, Record<NotifiableStatus, StatusCopy>> = {
  de: {
    confirmed: {
      badge: "Bestätigt",
      accentColor: "#34D399",
      badgeBg: "#0D2818",
      badgeBorder: "#059669",
      subjectPrefix: "Bestätigt",
      greeting: (name) => `Sehr geehrte(r) ${name},`,
      bookingIntro: (ref) =>
        `vielen Dank! Ihre Transfer-Buchung (#${ref}) wurde bestätigt. Unser Chauffeur wird pünktlich zur vereinbarten Zeit für Sie bereitstehen.`,
      rentalIntro: (ref) =>
        `vielen Dank! Ihre Mietwagenanfrage (#${ref}) wurde bestätigt. Ihr Fahrzeug wird wie vereinbart für Sie vorbereitet.`,
      closing: "Wir freuen uns darauf, Sie begrüßen zu dürfen!",
    },
    cancelled: {
      badge: "Storniert",
      accentColor: "#F87171",
      badgeBg: "#2D1214",
      badgeBorder: "#DC2626",
      subjectPrefix: "Storniert",
      greeting: (name) => `Sehr geehrte(r) ${name},`,
      bookingIntro: (ref) =>
        `hiermit informieren wir Sie, dass Ihre Transfer-Buchung (#${ref}) storniert wurde.`,
      rentalIntro: (ref) =>
        `hiermit informieren wir Sie, dass Ihre Mietwagenanfrage (#${ref}) storniert wurde.`,
      closing: "Falls dies ein Versehen war oder Sie eine neue Buchung wünschen, kontaktieren Sie uns bitte jederzeit.",
    },
    completed: {
      badge: "Abgeschlossen",
      accentColor: "#60A5FA",
      badgeBg: "#182335",
      badgeBorder: "#3B82F6",
      subjectPrefix: "Abgeschlossen",
      greeting: (name) => `Sehr geehrte(r) ${name},`,
      bookingIntro: (ref) =>
        `Ihre Fahrt (#${ref}) wurde erfolgreich abgeschlossen. Vielen Dank, dass Sie mit uns gereist sind!`,
      rentalIntro: (ref) =>
        `Ihre Fahrzeugmiete (#${ref}) wurde erfolgreich abgeschlossen. Vielen Dank für Ihr Vertrauen!`,
      closing: "Wir hoffen, Sie hatten eine angenehme Fahrt und freuen uns auf ein Wiedersehen.",
    },
  },
  en: {
    confirmed: {
      badge: "Confirmed",
      accentColor: "#34D399",
      badgeBg: "#0D2818",
      badgeBorder: "#059669",
      subjectPrefix: "Confirmed",
      greeting: (name) => `Dear ${name},`,
      bookingIntro: (ref) =>
        `great news! Your transfer reservation (#${ref}) has been confirmed. Our chauffeur will be ready for you at the scheduled pickup time.`,
      rentalIntro: (ref) =>
        `great news! Your car rental reservation (#${ref}) has been confirmed and your vehicle is scheduled as requested.`,
      closing: "We look forward to welcoming you!",
    },
    cancelled: {
      badge: "Cancelled",
      accentColor: "#F87171",
      badgeBg: "#2D1214",
      badgeBorder: "#DC2626",
      subjectPrefix: "Cancelled",
      greeting: (name) => `Dear ${name},`,
      bookingIntro: (ref) =>
        `we are writing to inform you that your transfer reservation (#${ref}) has been cancelled.`,
      rentalIntro: (ref) =>
        `we are writing to inform you that your car rental reservation (#${ref}) has been cancelled.`,
      closing: "If you have any questions or would like to rebook, please reach out to us anytime.",
    },
    completed: {
      badge: "Completed",
      accentColor: "#60A5FA",
      badgeBg: "#182335",
      badgeBorder: "#3B82F6",
      subjectPrefix: "Completed",
      greeting: (name) => `Dear ${name},`,
      bookingIntro: (ref) =>
        `your transfer (#${ref}) has been marked as completed. Thank you for riding with us!`,
      rentalIntro: (ref) =>
        `your car rental (#${ref}) has been marked as completed. Thank you for choosing us!`,
      closing: "We hope you had a pleasant experience and look forward to serving you again.",
    },
  },
  ar: {
    confirmed: {
      badge: "تم التأكيد",
      accentColor: "#34D399",
      badgeBg: "#0D2818",
      badgeBorder: "#059669",
      subjectPrefix: "تأكيد الحجز",
      greeting: (name) => `مرحباً ${name}،`,
      bookingIntro: (ref) =>
        `يسعدنا إبلاغك بتأكيد حجز التوصيل الخاص بك (#${ref}). سيكون سائقنا جاهزاً في الموعد المحدد.`,
      rentalIntro: (ref) =>
        `يسعدنا إبلاغك بتأكيد حجز استئجار السيارة الخاص بك (#${ref}) وفق التفاصيل المطلوبة.`,
      closing: "نتطلع لخدمتكم قريباً!",
    },
    cancelled: {
      badge: "ملغي",
      accentColor: "#F87171",
      badgeBg: "#2D1214",
      badgeBorder: "#DC2626",
      subjectPrefix: "إلغاء الحجز",
      greeting: (name) => `مرحباً ${name}،`,
      bookingIntro: (ref) =>
        `نود إعلامك بأنه قد تم إلغاء حجز التوصيل الخاص بك (#${ref}).`,
      rentalIntro: (ref) =>
        `نود إعلامك بأنه قد تم إلغاء حجز استئجار السيارة الخاص بك (#${ref}).`,
      closing: "في حال وجود أي استفسار أو رغبة في إعادة الحجز، يرجى التواصل معنا في أي وقت.",
    },
    completed: {
      badge: "مكتمل",
      accentColor: "#60A5FA",
      badgeBg: "#182335",
      badgeBorder: "#3B82F6",
      subjectPrefix: "اكتملت الرحلة",
      greeting: (name) => `مرحباً ${name}،`,
      bookingIntro: (ref) =>
        `تم إتمام رحلتك (#${ref}) بنجاح. شكراً لاختيارك لنا!`,
      rentalIntro: (ref) =>
        `تم إتمام فترة استئجار السيارة (#${ref}) بنجاح. شكراً لثقتكم بنا!`,
      closing: "نتمنى أن تكون تجربتك معنا قد نالت إعجابك ويسعدنا خدمتك مجدداً.",
    },
  },
};

function resolveLocale(rawLocale?: string | null): SupportedLocale {
  const lower = (rawLocale || "").toLowerCase();
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("ar")) return "ar";
  return "de";
}

function isNotifiableStatus(status: string): status is NotifiableStatus {
  return status === "confirmed" || status === "cancelled" || status === "completed";
}

function buildDetailRows(
  type: "booking" | "rental",
  entry: BookingRow | RentalRow,
  labels: LocaleLabels
): Array<{ label: string; value: string }> {
  if (type === "booking") {
    const b = entry as BookingRow;
    return [
      { label: labels.reference, value: `#${b.reference_id}` },
      { label: labels.pickup, value: b.pickup },
      { label: labels.dropoff, value: b.dropoff },
      { label: labels.dateTime, value: `${b.date} · ${b.time}` },
      { label: labels.vehicle, value: b.vehicle },
    ];
  }

  const r = entry as RentalRow;
  const rows = [
    { label: labels.reference, value: `#${r.reference_id}` },
    { label: labels.pickup, value: r.pickup },
    { label: labels.rentalStart, value: r.start_date },
    { label: labels.rentalEnd, value: r.end_date },
  ];
  if (r.notes) {
    rows.push({ label: labels.notes, value: r.notes });
  }
  return rows;
}

/**
 * Sends a localized email and WhatsApp message to the customer's email/phone
 * when a booking or rental transitions to confirmed, cancelled, or completed.
 */
export async function notifyCustomerStatusChange(
  type: "booking" | "rental" | "message",
  entry: BookingRow | RentalRow | ContactMessageRow,
  newStatus: string
): Promise<StatusNotificationResult> {
  if (type === "message" || !isNotifiableStatus(newStatus)) {
    return { triggered: false, status: newStatus };
  }

  const record = entry as BookingRow | RentalRow;
  const customerName =
    type === "booking" ? (record as BookingRow).full_name : (record as RentalRow).name;
  const locale = resolveLocale(record.locale);
  const copy = STATUS_COPY[locale][newStatus];
  const labels = LOCALE_LABELS[locale];
  const cfg = await resolveNotificationConfig();

  const intro =
    type === "booking"
      ? copy.bookingIntro(record.reference_id)
      : copy.rentalIntro(record.reference_id);
  const detailRows = buildDetailRows(type, record, labels);

  const subject = `${copy.subjectPrefix} #${record.reference_id} – ${cfg.companyName}`;

  const waMessage = [
    `*${cfg.companyName} – ${copy.badge} (#${record.reference_id})*`,
    `----------------------------------------`,
    copy.greeting(customerName),
    intro,
    "",
    ...detailRows.map((row) => `• *${row.label}:* ${row.value}`),
    "",
    copy.closing,
    `📞 ${cfg.phoneNumber} | ✉️ ${cfg.dispatchEmail}`,
  ].join("\n");

  const dirAttr = locale === "ar" ? ' dir="rtl"' : "";
  const alignStyle = locale === "ar" ? "text-align: right;" : "text-align: left;";
  const htmlRows = detailRows
    .map(
      (row) => `
      <tr>
        <td style="padding: 8px 0; color: #9CA3AF; width: 150px; ${alignStyle}">${escapeHtml(row.label)}:</td>
        <td style="padding: 8px 0; color: #FFFFFF; font-weight: 600; ${alignStyle}">${escapeHtml(row.value)}</td>
      </tr>`
    )
    .join("");

  const html = `
    <div${dirAttr} style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; background-color: #080A0C; color: #E4E7EC; border: 1px solid #2E343E; border-radius: 12px; overflow: hidden; padding: 24px;">
      <div style="text-align: center; padding-bottom: 20px; border-bottom: 1px solid #2E343E;">
        <h1 style="color: #FFFFFF; font-size: 20px; letter-spacing: 2px; margin: 0 0 10px 0;">${escapeHtml(cfg.companyName.toUpperCase())}</h1>
        <span style="display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; background-color: ${copy.badgeBg}; color: ${copy.accentColor}; border: 1px solid ${copy.badgeBorder};">
          ${escapeHtml(copy.badge)} • #${escapeHtml(record.reference_id)}
        </span>
      </div>

      <div style="padding: 24px 0; ${alignStyle}">
        <p style="margin: 0 0 12px 0; font-size: 15px; color: #FFFFFF; font-weight: 600;">
          ${escapeHtml(copy.greeting(customerName))}
        </p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #D1D5DB;">
          ${escapeHtml(intro)}
        </p>

        <div style="background-color: #10141C; border: 1px solid #1F2633; border-radius: 8px; padding: 12px 16px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            ${htmlRows}
          </table>
        </div>

        <p style="margin: 20px 0 8px 0; font-size: 14px; line-height: 1.6; color: #D1D5DB;">
          ${escapeHtml(copy.closing)}
        </p>
        <p style="margin: 0; font-size: 13px; color: #9CA3AF;">
          ${escapeHtml(labels.questions)} <a href="mailto:${escapeHtml(cfg.dispatchEmail)}" style="color: #DFBA73; text-decoration: none;">${escapeHtml(cfg.dispatchEmail)}</a> · ${escapeHtml(cfg.phoneNumber)}
        </p>
      </div>

      <div style="text-align: center; padding-top: 20px; border-top: 1px solid #2E343E; font-size: 12px; color: #9CA3AF;">
        ${escapeHtml(cfg.companyName)} • ${escapeHtml(labels.footerTagline)}
      </div>
    </div>
  `;

  const [emailSettled, waSettled] = await Promise.allSettled([
    sendCustomerEmail({
      to: record.email,
      subject,
      html,
      replyTo: cfg.dispatchEmail,
    }),
    sendCustomerWhatsApp(record.phone, waMessage),
  ]);

  const emailResult: EmailSendResult =
    emailSettled.status === "fulfilled"
      ? emailSettled.value
      : { sent: false, error: "Unexpected email error" };

  const whatsappResult: WhatsAppSendResult =
    waSettled.status === "fulfilled"
      ? waSettled.value
      : { sent: false, whatsappUrl: null, error: "Unexpected WhatsApp error" };

  return {
    triggered: true,
    status: newStatus,
    customerEmail: record.email,
    customerPhone: record.phone,
    email: emailResult,
    whatsapp: whatsappResult,
  };
}

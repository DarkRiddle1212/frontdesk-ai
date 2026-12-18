export type AppointmentStatus =
  | "confirmed"
  | "pending"
  | "done"
  | "cancelled"
  | "no-show";

export type Appointment = {
  id: string;
  customer: string;
  service: string;
  date: string; // yyyy-mm-dd
  time: string; // HH:mm 24h
  phone: string;
  note?: string;
  source: "walk-in" | "phone" | "online" | "voice-agent";
  status: AppointmentStatus;
};

export type EnquiryStatus =
  | "new"
  | "summarised"
  | "escalated"
  | "resolved"
  | "booked";

export type Enquiry = {
  id: string;
  channel: "missed-call" | "call" | "whatsapp";
  customer: string;
  phone: string;
  receivedAt: string;
  transcript: string;
  summary: string;
  suggestedAction: string;
  status: EnquiryStatus;
};

export type Service = {
  id: string;
  name: string;
  durationMins: number;
  priceNaira: number;
};

export type BusinessSettings = {
  name: string;
  area: string;
  city: string;
  openTime: string; // HH:mm
  closeTime: string; // HH:mm
};

export type Reminder = {
  id: string;
  appointmentId: string;
  customer: string;
  service: string;
  kind: "day-before" | "morning-of";
  channel: "sms" | "whatsapp";
  scheduledFor: string; // yyyy-mm-ddTHH:mm
  status: "queued" | "sent" | "dismissed";
};

export const DEFAULT_SETTINGS: BusinessSettings = {
  name: "BrightSmile Dental",
  area: "Lekki",
  city: "Lagos",
  openTime: "09:00",
  closeTime: "17:30",
};

export function seedServices(): Service[] {
  return [
    { id: "consultation", name: "Dental consultation", durationMins: 30, priceNaira: 10000 },
    { id: "cleaning", name: "Cleaning & polishing", durationMins: 45, priceNaira: 25000 },
    { id: "whitening", name: "Teeth whitening", durationMins: 60, priceNaira: 80000 },
    { id: "braces", name: "Braces review", durationMins: 30, priceNaira: 15000 },
    { id: "emergency", name: "Tooth pain / emergency", durationMins: 30, priceNaira: 10000 },
  ];
}

export function formatPrice(naira: number): string {
  return `₦${naira.toLocaleString("en-NG")}`;
}

/** Booking start times inside opening hours, every 45 minutes. */
export function generateSlots(openTime: string, closeTime: string): string[] {
  const toMins = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const slots: string[] = [];
  for (let t = toMins(openTime); t + 30 <= toMins(closeTime); t += 45) {
    const h = Math.floor(t / 60);
    const m = t % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return slots;
}

export function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Reminder entries for an appointment: WhatsApp the evening before,
 * SMS on the morning. Simulated in the demo — nothing is sent.
 */
export function remindersForAppointment(a: Appointment): Reminder[] {
  return [
    {
      id: `r-${a.id}-day-before`,
      appointmentId: a.id,
      customer: a.customer,
      service: a.service,
      kind: "day-before",
      channel: "whatsapp",
      scheduledFor: `${shiftDate(a.date, -1)}T18:00`,
      status: "queued",
    },
    {
      id: `r-${a.id}-morning-of`,
      appointmentId: a.id,
      customer: a.customer,
      service: a.service,
      kind: "morning-of",
      channel: "sms",
      scheduledFor: `${a.date}T07:30`,
      status: "queued",
    },
  ];
}

/** Demo seed data for a fictional Lagos dental clinic. Not real customers. */
export function seedAppointments(): Appointment[] {
  const today = todayISO();
  return [
    { id: "a1", customer: "Adaeze Okafor", service: "Cleaning & polishing", date: today, time: "09:00", phone: "0803 555 0142", source: "phone", status: "done" },
    { id: "a2", customer: "Tunde Bakare", service: "Dental consultation", date: today, time: "10:30", phone: "0812 555 0198", source: "online", status: "confirmed", note: "First visit. Asked about payment by transfer." },
    { id: "a3", customer: "Funke Adeyemi", service: "Braces review", date: today, time: "13:00", phone: "0705 555 0117", source: "walk-in", status: "confirmed" },
    { id: "a4", customer: "Ibrahim Musa", service: "Tooth pain / emergency", date: today, time: "14:30", phone: "0906 555 0163", source: "voice-agent", status: "pending", note: "Booked by the voice agent after a missed call. Needs confirmation." },
    { id: "a5", customer: "Chiamaka Eze", service: "Teeth whitening", date: today, time: "16:00", phone: "0814 555 0129", source: "online", status: "confirmed" },
  ];
}

export function seedReminders(appointments: Appointment[]): Reminder[] {
  return appointments
    .filter((a) => a.status === "confirmed" || a.status === "pending")
    .flatMap(remindersForAppointment);
}

export function seedEnquiries(): Enquiry[] {
  return [
    {
      id: "e1",
      channel: "missed-call",
      customer: "Unknown caller",
      phone: "0809 555 0171",
      receivedAt: "08:12",
      transcript:
        "Caller rang twice before opening hours. No voicemail left. The voice agent sent a WhatsApp follow-up asking what they needed.",
      summary:
        "Two missed calls before opening, no message. Follow-up sent on WhatsApp; awaiting reply.",
      suggestedAction: "Wait for WhatsApp reply, or call back after 10:00.",
      status: "summarised",
    },
    {
      id: "e2",
      channel: "call",
      customer: "Mrs Bello",
      phone: "0810 555 0155",
      receivedAt: "09:47",
      transcript:
        "“Good morning, my daughter has had tooth pain since last night. She is seven. Can the dentist see her today? We are in Ajah, traffic is bad, so please not too early.”",
      summary:
        "Mother requesting a same-day appointment for her 7-year-old daughter with tooth pain since last night. Travelling from Ajah; prefers a later slot.",
      suggestedAction: "Offer the 14:30 emergency slot and confirm by phone — child in pain, human should handle.",
      status: "escalated",
    },
    {
      id: "e3",
      channel: "whatsapp",
      customer: "Segun A.",
      phone: "0703 555 0138",
      receivedAt: "10:05",
      transcript:
        "“Hello, how much is cleaning and do you open on Saturday? I work weekdays.”",
      summary:
        "Asking the price of cleaning and Saturday opening hours. Weekday work schedule.",
      suggestedAction: "Reply with cleaning price and Saturday hours; offer Saturday 10:30.",
      status: "new",
    },
    {
      id: "e4",
      channel: "call",
      customer: "Mr Okonkwo",
      phone: "0805 555 0104",
      receivedAt: "10:21",
      transcript:
        "“I did whitening with you in October. My gums feel sensitive. Is that normal or should I come in?”",
      summary:
        "Returning whitening patient reporting gum sensitivity, asking whether a visit is needed.",
      suggestedAction: "Dentist to advise; book a review if sensitivity lasts beyond a week.",
      status: "summarised",
    },
  ];
}

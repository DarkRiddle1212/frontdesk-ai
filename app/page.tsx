"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Appointment,
  AppointmentStatus,
  BusinessSettings,
  DEFAULT_SETTINGS,
  Enquiry,
  EnquiryStatus,
  Reminder,
  Service,
  formatPrice,
  generateSlots,
  remindersForAppointment,
  seedAppointments,
  seedEnquiries,
  seedReminders,
  seedServices,
  todayISO,
} from "../lib/data";

const STORE_KEY = "frontdesk-ai-demo-v2";
const OLD_STORE_KEY = "frontdesk-ai-demo-v1";

type Store = {
  appointments: Appointment[];
  enquiries: Enquiry[];
  settings: BusinessSettings;
  services: Service[];
  reminders: Reminder[];
};

function seedStore(): Store {
  const appointments = seedAppointments();
  return {
    appointments,
    enquiries: seedEnquiries(),
    settings: { ...DEFAULT_SETTINGS },
    services: seedServices(),
    reminders: seedReminders(appointments),
  };
}

function loadStore(): Store {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Store;
      if (
        Array.isArray(parsed.appointments) &&
        Array.isArray(parsed.enquiries) &&
        Array.isArray(parsed.services) &&
        Array.isArray(parsed.reminders) &&
        parsed.settings
      ) {
        // Keep demo appointments on today's date so the demo always reads "today".
        const today = todayISO();
        parsed.appointments = parsed.appointments.map((a) =>
          a.id.startsWith("a") && a.date < today ? { ...a, date: today } : a,
        );
        return parsed;
      }
    }
    // Migrate the phase 1 store, keeping bookings and enquiry states.
    const oldRaw = window.localStorage.getItem(OLD_STORE_KEY);
    if (oldRaw) {
      const old = JSON.parse(oldRaw) as {
        appointments: Appointment[];
        enquiries: Enquiry[];
      };
      if (Array.isArray(old.appointments) && Array.isArray(old.enquiries)) {
        const today = todayISO();
        const appointments = old.appointments.map((a) =>
          a.id.startsWith("a") && a.date < today ? { ...a, date: today } : a,
        );
        return {
          appointments,
          enquiries: old.enquiries,
          settings: { ...DEFAULT_SETTINGS },
          services: seedServices(),
          reminders: seedReminders(appointments),
        };
      }
    }
  } catch {
    /* fall through to seed */
  }
  return seedStore();
}

const ENQUIRY_STATUS_LABEL: Record<EnquiryStatus, string> = {
  new: "New",
  summarised: "AI summary ready",
  escalated: "With a human",
  resolved: "Resolved",
  booked: "Booked",
};

const CHANNEL_LABEL: Record<Enquiry["channel"], string> = {
  "missed-call": "Missed call",
  call: "Phone call",
  whatsapp: "WhatsApp",
};

function formatTime(t: string): string {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatScheduled(scheduledFor: string): string {
  const [date, time] = scheduledFor.split("T");
  return `${formatDate(date)}, ${formatTime(time)}`;
}

export default function Home() {
  const [store, setStore] = useState<Store | null>(null);
  const [selectedId, setSelectedId] = useState<string>("e2");
  const [notice, setNotice] = useState<string>("");
  const [channelFilter, setChannelFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [convertingId, setConvertingId] = useState<string | null>(null);

  // Booking form state
  const [service, setService] = useState<string>("");
  const [date, setDate] = useState<string>(todayISO());
  const [slot, setSlot] = useState<string>("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Settings draft state
  const [settingsDraft, setSettingsDraft] = useState<BusinessSettings | null>(null);
  const [servicesDraft, setServicesDraft] = useState<Service[]>([]);
  const [settingsError, setSettingsError] = useState("");

  const dashboardRef = useRef<HTMLElement>(null);
  const bookingRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const loaded = loadStore();
    setStore(loaded);
    setSettingsDraft({ ...loaded.settings });
    setServicesDraft(loaded.services.map((s) => ({ ...s })));
    setService(loaded.services[0]?.name ?? "");
  }, []);

  useEffect(() => {
    if (store) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
  }, [store]);

  const today = todayISO();
  const settings = store?.settings ?? DEFAULT_SETTINGS;
  const services = store?.services ?? seedServices();
  const slots = useMemo(
    () => generateSlots(settings.openTime, settings.closeTime),
    [settings.openTime, settings.closeTime],
  );

  const todays = useMemo(
    () =>
      (store?.appointments ?? [])
        .filter((a) => a.date === today)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [store, today],
  );
  const upcoming = useMemo(
    () =>
      (store?.appointments ?? [])
        .filter((a) => a.date > today)
        .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)),
    [store, today],
  );
  const takenSlots = useMemo(
    () =>
      new Set(
        (store?.appointments ?? [])
          .filter((a) => a.date === date && a.status !== "cancelled")
          .map((a) => a.time),
      ),
    [store, date],
  );
  const filteredEnquiries = useMemo(
    () =>
      (store?.enquiries ?? []).filter(
        (e) =>
          (channelFilter === "all" || e.channel === channelFilter) &&
          (statusFilter === "all" || e.status === statusFilter),
      ),
    [store, channelFilter, statusFilter],
  );
  const selected = store?.enquiries.find((e) => e.id === selectedId) ?? null;
  const queuedReminders = useMemo(
    () =>
      (store?.reminders ?? [])
        .filter((r) => r.status === "queued")
        .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)),
    [store],
  );

  // Day summary, computed from the current demo state.
  const summary = {
    appointmentsToday: todays.filter((a) => a.status !== "cancelled").length,
    openEnquiries:
      store?.enquiries.filter(
        (e) => e.status !== "resolved" && e.status !== "booked",
      ).length ?? 0,
    pendingConfirmations:
      store?.appointments.filter((a) => a.status === "pending").length ?? 0,
    remindersQueued: queuedReminders.length,
  };

  function setEnquiryStatus(id: string, status: EnquiryStatus) {
    setStore((s) =>
      s
        ? {
            ...s,
            enquiries: s.enquiries.map((e) =>
              e.id === id ? { ...e, status } : e,
            ),
          }
        : s,
    );
    setNotice(
      status === "escalated"
        ? "Handed to a human. The AI summary and transcript go with it."
        : status === "resolved"
          ? "Marked resolved."
          : "Updated.",
    );
  }

  function convertEnquiry(enquiry: Enquiry) {
    setConvertingId(enquiry.id);
    setName(enquiry.customer === "Unknown caller" ? "" : enquiry.customer);
    setPhone(enquiry.phone);
    setNote(enquiry.summary);
    setErrors({});
    setNotice(
      `Booking form prefilled from ${enquiry.customer}'s enquiry. Choose a service, date and time to finish.`,
    );
    bookingRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  function setAppointmentStatus(id: string, status: AppointmentStatus) {
    setStore((s) => {
      if (!s) return s;
      const appointment = s.appointments.find((a) => a.id === id);
      let reminders = s.reminders;
      if (status === "cancelled" || status === "done" || status === "no-show") {
        reminders = reminders.map((r) =>
          r.appointmentId === id && r.status === "queued"
            ? { ...r, status: "dismissed" as const }
            : r,
        );
      }
      if (status === "confirmed" && appointment) {
        const existing = new Set(
          reminders.filter((r) => r.appointmentId === id).map((r) => r.id),
        );
        reminders = [
          ...reminders,
          ...remindersForAppointment(appointment).filter(
            (r) => !existing.has(r.id),
          ),
        ];
      }
      return {
        ...s,
        appointments: s.appointments.map((a) =>
          a.id === id ? { ...a, status } : a,
        ),
        reminders,
      };
    });
    const labels: Record<AppointmentStatus, string> = {
      confirmed: "Appointment confirmed. Reminders are queued.",
      pending: "Appointment set back to pending.",
      done: "Marked done.",
      cancelled: "Appointment cancelled. The slot is free again and its reminders were dismissed.",
      "no-show": "Marked as no-show.",
    };
    setNotice(labels[status]);
  }

  function setReminderStatus(id: string, status: Reminder["status"]) {
    setStore((s) =>
      s
        ? {
            ...s,
            reminders: s.reminders.map((r) =>
              r.id === id ? { ...r, status } : r,
            ),
          }
        : s,
    );
    setNotice(
      status === "sent"
        ? "Reminder marked sent (simulated in demo — nothing was actually sent)."
        : "Reminder dismissed.",
    );
  }

  function confirmBooking(ev: React.FormEvent) {
    ev.preventDefault();
    const errs: Record<string, string> = {};
    if (!service) errs.service = "Choose a service.";
    if (!slot) errs.slot = "Choose a time slot.";
    if (name.trim().length < 2) errs.name = "Enter the customer's name.";
    if (phone.replace(/\D/g, "").length < 10)
      errs.phone = "Enter a valid Nigerian phone number.";
    if (date < today) errs.date = "Choose today or a later date.";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    const booking: Appointment = {
      id: `b${Date.now()}`,
      customer: name.trim(),
      service,
      date,
      time: slot,
      phone: phone.trim(),
      note: note.trim() || undefined,
      source: "online",
      status: "confirmed",
    };
    setStore((s) =>
      s
        ? {
            ...s,
            appointments: [...s.appointments, booking],
            reminders: [...s.reminders, ...remindersForAppointment(booking)],
            enquiries: convertingId
              ? s.enquiries.map((e) =>
                  e.id === convertingId ? { ...e, status: "booked" as const } : e,
                )
              : s.enquiries,
          }
        : s,
    );
    setNotice(
      `Booked: ${booking.customer}, ${booking.service}, ${formatDate(booking.date)} at ${formatTime(booking.time)}. Day-before WhatsApp and morning-of SMS reminders are queued (simulated in demo).`,
    );
    setName("");
    setPhone("");
    setNote("");
    setSlot("");
    setConvertingId(null);
    dashboardRef.current?.scrollIntoView({ behavior: "smooth" });
  }

  function saveSettings(ev: React.FormEvent) {
    ev.preventDefault();
    if (!settingsDraft) return;
    const cleanedServices = servicesDraft
      .map((s) => ({ ...s, name: s.name.trim() }))
      .filter((s) => s.name.length > 0);
    if (settingsDraft.name.trim().length < 2) {
      setSettingsError("Enter the business name.");
      return;
    }
    if (settingsDraft.closeTime <= settingsDraft.openTime) {
      setSettingsError("Closing time must be after opening time.");
      return;
    }
    if (cleanedServices.length === 0) {
      setSettingsError("Keep at least one service.");
      return;
    }
    if (
      cleanedServices.some(
        (s) => !(s.durationMins > 0) || !(s.priceNaira >= 0),
      )
    ) {
      setSettingsError("Each service needs a duration above 0 and a price of ₦0 or more.");
      return;
    }
    setSettingsError("");
    const nextSettings = {
      ...settingsDraft,
      name: settingsDraft.name.trim(),
      area: settingsDraft.area.trim(),
      city: settingsDraft.city.trim(),
    };
    setStore((s) =>
      s ? { ...s, settings: nextSettings, services: cleanedServices } : s,
    );
    setServicesDraft(cleanedServices);
    if (!cleanedServices.some((s) => s.name === service)) {
      setService(cleanedServices[0].name);
    }
    setSlot("");
    setNotice(
      `Settings saved. ${nextSettings.name} now shows across the dashboard and booking form.`,
    );
  }

  function resetDemo() {
    window.localStorage.removeItem(STORE_KEY);
    window.localStorage.removeItem(OLD_STORE_KEY);
    const fresh = seedStore();
    setStore(fresh);
    setSettingsDraft({ ...fresh.settings });
    setServicesDraft(fresh.services.map((s) => ({ ...s })));
    setService(fresh.services[0]?.name ?? "");
    setSelectedId("e2");
    setConvertingId(null);
    setNotice("Demo data reset.");
  }

  function renderAppointment(a: Appointment, showDate: boolean) {
    return (
      <li key={a.id} className="appt">
        <span className="appt-time">
          {showDate ? formatDate(a.date) : formatTime(a.time)}
          {showDate ? <small>{formatTime(a.time)}</small> : null}
        </span>
        <span className="appt-main">
          <strong>{a.customer}</strong>
          <small>
            {a.service} · {a.phone} · via {a.source}
          </small>
          {a.note ? <small className="appt-note">{a.note}</small> : null}
          {(a.status === "pending" || a.status === "confirmed") && (
            <span className="appt-actions">
              {a.status === "pending" && (
                <button
                  type="button"
                  className="btn btn-primary btn-small"
                  onClick={() => setAppointmentStatus(a.id, "confirmed")}
                >
                  Confirm
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => setAppointmentStatus(a.id, "done")}
              >
                Mark done
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => setAppointmentStatus(a.id, "no-show")}
              >
                No-show
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => setAppointmentStatus(a.id, "cancelled")}
              >
                Cancel
              </button>
            </span>
          )}
        </span>
        <span className={`pill pill-${a.status}`}>{a.status}</span>
      </li>
    );
  }

  return (
    <>
      <header className="topbar">
        <a className="brand" href="#top">
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M4 20V9.5L12 4l8 5.5V20h-5.5v-6h-5v6H4Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
          FrontDesk AI
        </a>
        <nav aria-label="Page">
          <a href="#dashboard">Live demo</a>
          <a href="#book">Book a visit</a>
          <a href="#settings">Settings</a>
          <a href="#how">How it works</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-text">
            <h1>Never miss a customer again.</h1>
            <p>
              FrontDesk AI answers enquiries, books appointments and follows up
              missed calls for Nigerian clinics and small businesses.
            </p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#book">
                Try the booking demo
              </a>
              <a className="btn btn-ghost" href="#dashboard">
                See today&apos;s front desk
              </a>
            </div>
            <p className="hero-note">
              Demo below uses sample data for a fictional Lagos dental clinic.
            </p>
          </div>
          <div className="hero-ledger" aria-hidden="true">
            <p className="ledger-title">Today at the front desk</p>
            <ul>
              {(store ? todays.slice(0, 4) : seedAppointments().slice(0, 4)).map(
                (a) => (
                  <li key={a.id}>
                    <span className="ledger-time">{formatTime(a.time)}</span>
                    <span>
                      {a.customer}
                      <small>{a.service}</small>
                    </span>
                    <span className={`pill pill-${a.status}`}>{a.status}</span>
                  </li>
                ),
              )}
            </ul>
          </div>
        </section>

        <section
          className="dashboard"
          id="dashboard"
          ref={dashboardRef}
          aria-labelledby="dashboard-heading"
        >
          <div className="section-head">
            <h2 id="dashboard-heading">
              {settings.name}, {settings.area} — today
            </h2>
            <p>
              Demo data for {settings.name} in {settings.area}, {settings.city},
              open {formatTime(settings.openTime)} to{" "}
              {formatTime(settings.closeTime)}. Bookings you make below appear
              here and stay saved on this device.
            </p>
          </div>

          <dl className="day-summary" aria-label="Day summary">
            <div>
              <dt>Appointments today</dt>
              <dd>{summary.appointmentsToday}</dd>
            </div>
            <div>
              <dt>Open enquiries</dt>
              <dd>{summary.openEnquiries}</dd>
            </div>
            <div>
              <dt>Pending confirmations</dt>
              <dd>{summary.pendingConfirmations}</dd>
            </div>
            <div>
              <dt>Reminders queued</dt>
              <dd>{summary.remindersQueued}</dd>
            </div>
          </dl>

          <p className="notice" role="status" aria-live="polite">
            {notice}
          </p>

          <div className="dash-grid">
            <div className="panel">
              <h3>Appointments</h3>
              <ol className="appt-list">
                {todays.map((a) => renderAppointment(a, false))}
              </ol>
              {upcoming.length > 0 && (
                <>
                  <h4>Coming up</h4>
                  <ol className="appt-list">
                    {upcoming.map((a) => renderAppointment(a, true))}
                  </ol>
                </>
              )}
            </div>

            <div className="panel">
              <h3>Enquiries &amp; missed calls</h3>
              <div className="filter-row">
                <div className="field">
                  <label htmlFor="channel-filter">Channel</label>
                  <select
                    id="channel-filter"
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                  >
                    <option value="all">All channels</option>
                    <option value="missed-call">Missed call</option>
                    <option value="call">Phone call</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="status-filter">Status</label>
                  <select
                    id="status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    {Object.entries(ENQUIRY_STATUS_LABEL).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {filteredEnquiries.length === 0 ? (
                <p className="empty-note">No enquiries match these filters.</p>
              ) : (
                <ul className="enq-list">
                  {filteredEnquiries.map((e) => (
                    <li key={e.id}>
                      <button
                        type="button"
                        className={`enq ${e.id === selectedId ? "enq-active" : ""}`}
                        onClick={() => setSelectedId(e.id)}
                        aria-pressed={e.id === selectedId}
                      >
                        <span className="enq-main">
                          <strong>{e.customer}</strong>
                          <small>
                            {CHANNEL_LABEL[e.channel]} · {e.receivedAt} · {e.phone}
                          </small>
                        </span>
                        <span className={`pill pill-${e.status}`}>
                          {ENQUIRY_STATUS_LABEL[e.status]}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {selected && (
                <article className="summary" aria-labelledby="summary-heading">
                  <h4 id="summary-heading">
                    {selected.customer} — AI summary{" "}
                    <span className="demo-tag">simulated in demo</span>
                  </h4>
                  <p>{selected.summary}</p>
                  <p className="summary-action">
                    <strong>Suggested next step:</strong> {selected.suggestedAction}
                  </p>
                  <details>
                    <summary>What the customer said</summary>
                    <p className="transcript">{selected.transcript}</p>
                  </details>
                  <div className="summary-actions">
                    {selected.status !== "resolved" &&
                      selected.status !== "booked" && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => convertEnquiry(selected)}
                        >
                          Convert to booking
                        </button>
                      )}
                    {selected.status !== "escalated" &&
                      selected.status !== "resolved" &&
                      selected.status !== "booked" && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setEnquiryStatus(selected.id, "escalated")}
                        >
                          Hand to a human
                        </button>
                      )}
                    {selected.status === "escalated" && (
                      <p className="escalated-note">
                        A human has this one. They can see the summary and
                        transcript above.
                      </p>
                    )}
                    {selected.status === "booked" && (
                      <p className="escalated-note">
                        Booked from this enquiry. See appointments.
                      </p>
                    )}
                    {selected.status !== "resolved" &&
                      selected.status !== "booked" && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setEnquiryStatus(selected.id, "resolved")}
                        >
                          Mark resolved
                        </button>
                      )}
                  </div>
                </article>
              )}
            </div>
          </div>

          <div className="panel reminder-panel">
            <h3>
              Reminder queue{" "}
              <span className="demo-tag">simulated in demo</span>
            </h3>
            <p className="panel-note">
              Each confirmed booking queues a WhatsApp reminder the evening
              before and an SMS on the morning. Nothing is actually sent in
              this demo.
            </p>
            {queuedReminders.length === 0 ? (
              <p className="empty-note">No reminders queued.</p>
            ) : (
              <ol className="reminder-list">
                {queuedReminders.map((r) => (
                  <li key={r.id} className="reminder">
                    <span className="reminder-main">
                      <strong>{r.customer}</strong>
                      <small>
                        {r.service} ·{" "}
                        {r.kind === "day-before" ? "Day before" : "Morning of"} ·{" "}
                        {r.channel === "whatsapp" ? "WhatsApp" : "SMS"} ·{" "}
                        {formatScheduled(r.scheduledFor)}
                      </small>
                    </span>
                    <span className="appt-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        onClick={() => setReminderStatus(r.id, "sent")}
                      >
                        Mark sent
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-small"
                        onClick={() => setReminderStatus(r.id, "dismissed")}
                      >
                        Dismiss
                      </button>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <button type="button" className="reset" onClick={resetDemo}>
            Reset demo data
          </button>
        </section>

        <section
          className="booking"
          id="book"
          ref={bookingRef}
          aria-labelledby="book-heading"
        >
          <div className="section-head">
            <h2 id="book-heading">Book a visit at {settings.name}</h2>
            <p>
              This is the customer-facing side. Confirm a booking and watch it
              land on the front desk above, with reminders queued.
            </p>
          </div>
          <form className="book-form" onSubmit={confirmBooking} noValidate>
            <fieldset>
              <legend>Choose a service</legend>
              <div className="service-grid">
                {services.map((s) => (
                  <label
                    key={s.id}
                    className={`service ${service === s.name ? "service-active" : ""}`}
                  >
                    <input
                      type="radio"
                      name="service"
                      value={s.name}
                      checked={service === s.name}
                      onChange={() => setService(s.name)}
                    />
                    <span>
                      <strong>{s.name}</strong>
                      <small>
                        {s.durationMins} min · {formatPrice(s.priceNaira)}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
              {errors.service && <p className="error">{errors.service}</p>}
            </fieldset>

            <div className="field">
              <label htmlFor="date">Date</label>
              <input
                id="date"
                type="date"
                value={date}
                min={today}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSlot("");
                }}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? "date-error" : undefined}
              />
              {errors.date && (
                <p className="error" id="date-error">
                  {errors.date}
                </p>
              )}
            </div>

            <fieldset>
              <legend>
                Time (open {formatTime(settings.openTime)}–
                {formatTime(settings.closeTime)})
              </legend>
              <div className="slot-grid">
                {slots.map((t) => {
                  const taken = takenSlots.has(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      className={`slot ${slot === t ? "slot-active" : ""}`}
                      disabled={taken}
                      aria-pressed={slot === t}
                      onClick={() => setSlot(t)}
                    >
                      {formatTime(t)}
                      {taken ? <small>booked</small> : null}
                    </button>
                  );
                })}
              </div>
              {errors.slot && <p className="error">{errors.slot}</p>}
            </fieldset>

            <div className="field-row">
              <div className="field">
                <label htmlFor="name">Your name</label>
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "name-error" : undefined}
                />
                {errors.name && (
                  <p className="error" id="name-error">
                    {errors.name}
                  </p>
                )}
              </div>
              <div className="field">
                <label htmlFor="phone">Phone (for reminders)</label>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="0803 000 0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "phone-error" : undefined}
                />
                {errors.phone && (
                  <p className="error" id="phone-error">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>

            <div className="field">
              <label htmlFor="note">Anything we should know? (optional)</label>
              <textarea
                id="note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-large">
              Confirm booking
            </button>
          </form>
        </section>

        <section
          className="settings"
          id="settings"
          aria-labelledby="settings-heading"
        >
          <div className="section-head">
            <h2 id="settings-heading">Business settings</h2>
            <p>
              The owner&apos;s side. Changes save on this device and update the
              dashboard and booking form straight away.
            </p>
          </div>
          {settingsDraft && (
            <form className="book-form" onSubmit={saveSettings} noValidate>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="biz-name">Business name</label>
                  <input
                    id="biz-name"
                    type="text"
                    value={settingsDraft.name}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, name: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="biz-area">Area</label>
                  <input
                    id="biz-area"
                    type="text"
                    value={settingsDraft.area}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, area: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="biz-city">City</label>
                  <input
                    id="biz-city"
                    type="text"
                    value={settingsDraft.city}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, city: e.target.value })
                    }
                  />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="biz-open">Opens</label>
                    <input
                      id="biz-open"
                      type="time"
                      value={settingsDraft.openTime}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          openTime: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="biz-close">Closes</label>
                    <input
                      id="biz-close"
                      type="time"
                      value={settingsDraft.closeTime}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          closeTime: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              <fieldset>
                <legend>Services</legend>
                <div className="service-editor">
                  {servicesDraft.map((s, index) => (
                    <div className="service-row" key={s.id}>
                      <div className="field">
                        <label htmlFor={`service-name-${s.id}`}>Service name</label>
                        <input
                          id={`service-name-${s.id}`}
                          type="text"
                          value={s.name}
                          onChange={(e) =>
                            setServicesDraft(
                              servicesDraft.map((item, i) =>
                                i === index
                                  ? { ...item, name: e.target.value }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`service-duration-${s.id}`}>
                          Minutes
                        </label>
                        <input
                          id={`service-duration-${s.id}`}
                          type="number"
                          min="5"
                          step="5"
                          value={s.durationMins}
                          onChange={(e) =>
                            setServicesDraft(
                              servicesDraft.map((item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      durationMins: Number(e.target.value),
                                    }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`service-price-${s.id}`}>Price (₦)</label>
                        <input
                          id={`service-price-${s.id}`}
                          type="number"
                          min="0"
                          step="500"
                          value={s.priceNaira}
                          onChange={(e) =>
                            setServicesDraft(
                              servicesDraft.map((item, i) =>
                                i === index
                                  ? {
                                      ...item,
                                      priceNaira: Number(e.target.value),
                                    }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-small service-remove"
                        onClick={() =>
                          setServicesDraft(
                            servicesDraft.filter((_, i) => i !== index),
                          )
                        }
                        aria-label={`Remove ${s.name || "service"}`}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() =>
                    setServicesDraft([
                      ...servicesDraft,
                      {
                        id: `s${Date.now()}`,
                        name: "",
                        durationMins: 30,
                        priceNaira: 10000,
                      },
                    ])
                  }
                >
                  Add a service
                </button>
              </fieldset>

              {settingsError && <p className="error">{settingsError}</p>}
              <button type="submit" className="btn btn-primary btn-large">
                Save settings
              </button>
            </form>
          )}
        </section>

        <section className="how" id="how" aria-labelledby="how-heading">
          <div className="section-head">
            <h2 id="how-heading">How it works</h2>
          </div>
          <ol className="how-grid">
            <li>
              <h3>Customer reaches out</h3>
              <p>
                A call, a missed call, or a WhatsApp message. Nothing sits
                unanswered because the front desk was busy.
              </p>
            </li>
            <li>
              <h3>AI summarises, human decides</h3>
              <p>
                Every enquiry arrives with a short summary and a suggested next
                step. Anything sensitive is handed to a person.
              </p>
            </li>
            <li>
              <h3>Booked and reminded</h3>
              <p>
                Appointments land on one calendar, with SMS and WhatsApp
                reminders so customers actually show up.
              </p>
            </li>
          </ol>
          <p className="how-note">
            Built by Owoade Emmanuel for the AWS Amplify and Twilio Voice AI
            hackathons. This demo runs on sample data; the voice agent and live
            AI summaries are the next phase.
          </p>
        </section>
      </main>

      <footer className="footer">
        <p>FrontDesk AI — demo build, sample data only.</p>
      </footer>
    </>
  );
}

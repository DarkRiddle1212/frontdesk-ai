# FrontDesk AI

A front-desk dashboard for Nigerian clinics and small businesses: bookings,
appointment reminders, missed-call follow-up, AI enquiry summaries, and human
escalation when a person should handle it.

Built by **Owoade Emmanuel** for two hackathons, one product:

- **AWS Amplify Your Ideas** — submission due **16 Jan 2027, 08:59 WAT**
  (15 Jan 2027, 23:59 PST). Needs a live Amplify URL, public GitHub repo,
  a demo video under 3 minutes, and a 500+ word article.
- **Twilio Voice AI Hackathon (Devpost, Track 1: The Voice AI Agent)** —
  submission due **26 Jan 2027, 02:00 WAT**. The voice agent phase plugs into
  this dashboard. $25 promo credits were requested 18 Dec 2026 and are still
  processing (no credits are issued 23 Dec – 4 Jan; an identity check may be
  emailed).

## Honest status (18 Dec 2026)

This is a **working local demo**, not a live product yet:

- All clinic data is **sample data** for a fictional Lagos dental clinic
  ("BrightSmile Dental, Lekki"). Names and phone numbers are made up.
- AI summaries are **simulated** (pre-written in the demo data and labelled
  "simulated in demo" in the UI). No live AI model is connected.
- No Twilio number, calls, SMS, or WhatsApp messages are sent. Reminders are
  queued in the UI and labelled simulated; marking one "sent" sends nothing.
- All state persists in the browser's `localStorage` only (phase 1 data is
  migrated automatically). There is no backend, auth, or multi-user support.
- Nothing has been deployed or pushed, and no AWS or Twilio resources have
  been created for this app. Emmanuel chose to keep building locally first.

What does work (phase 2, all local):

- Landing page and a dashboard with a day summary strip computed from the
  current demo state (appointments today, open enquiries, pending
  confirmations, reminders queued) — computed, not marketing metrics.
- Appointment actions: confirm pending bookings, mark done, no-show, or
  cancel; a cancelled slot frees up in the booking flow and its queued
  reminders are dismissed.
- Enquiries/missed calls with channel and status filters, transcript + AI
  summary detail, convert-to-booking (prefills the booking form and marks
  the enquiry Booked on confirm), hand-to-human escalation, and resolve.
- Reminder queue: every confirmed booking queues a day-before WhatsApp and
  a morning-of SMS reminder (simulated, labelled); mark sent or dismiss.
- Business settings: edit clinic name, area/city, opening hours (booking
  slots regenerate from them), and services (add/edit/remove with duration
  and price). Dashboard and booking form reflect changes immediately.
- Full booking flow (service → date/time slot → customer details → confirm)
  where the new booking and its reminders appear on the dashboard and
  everything survives a page reload.

## Run it locally

Requires Node.js 20+ (built and verified on Node 24).

```bash
cd frontdesk-ai
npm install
npm run dev        # http://localhost:3000
```

Production build:

```bash
npm run build
npm run start      # http://localhost:3000
```

## Project layout

```
app/
  layout.tsx     Root layout + metadata
  page.tsx       Landing, dashboard, booking, reminders, settings (client)
  globals.css    Design tokens (:root) and all styles — no CSS framework
lib/
  data.ts        Types, settings/services/reminder seeds, slot generation
preview.png             Landing screenshot (1280×800)
preview-dashboard.png   Dashboard screenshot
```

Design follows Emmanuel's saved Hallmark + UI/UX Pro Max skills: colours and
fonts only via `:root` tokens, no purple-blue gradient, no emoji icons, no
invented metrics or testimonials, visible focus states, 44px touch targets,
reduced-motion support, `overflow-x: clip`.

## Architecture plan

### Phase 1 — AWS Amplify (due 16 Jan 2027)

- **Hosting:** Amplify Hosting (Gen 2) connected to the public GitHub repo,
  Next.js SSR/static build on the free tier. This gives the live URL the
  submission requires.
- **Auth:** Amplify Auth (Cognito) — clinic owner/staff sign-in; the public
  booking page stays open, the dashboard requires login.
- **Data:** Amplify Data (AppSync + DynamoDB) with models mirroring
  `lib/data.ts`: `Business` (settings), `Service`, `Appointment`, `Enquiry`,
  `Reminder`. Replace the
  `localStorage` store in `app/page.tsx` with generated Data client calls;
  the UI components stay the same.
- **AI summaries:** a server route / Amplify Function calling an LLM API
  (key in Amplify environment variables, never in the repo) to summarise
  enquiry transcripts into the summary + suggested-action shape already in
  the UI. Keep the "simulated" label until this is live.
- **Reminders:** scheduled function (EventBridge) sending SMS/WhatsApp
  reminders before appointments. Start with one provider; log every send on
  the appointment record.
- **Submission assets:** public repo with this README, <3-minute demo video
  (book a visit → see it on the dashboard → escalate an enquiry), 500+ word
  article including running-cost notes (free tier), category tag, and proof
  of the Amplify skill in AWS Agent Toolkit.

### Phase 2 — Twilio Voice AI (due 26 Jan 2027)

- Buy/assign a Twilio number once promo credits land; point its voice webhook
  at a Next.js API route (deployed on Amplify) or a Twilio Function.
- **Voice agent:** Twilio Voice + ConversationRelay (or `<Gather>` speech
  input for a simpler first cut) — greet, identify intent (book / price /
  hours / pain), collect name + service + preferred time, check slot
  availability against Amplify Data, create the appointment with
  `source: "voice-agent"`, and confirm by SMS.
- **Missed calls:** status callback creates an `Enquiry` with
  `channel: "missed-call"` and triggers a WhatsApp/SMS follow-up, exactly as
  the demo data describes.
- **Escalation:** sensitive intents (child in pain, complaints, anything the
  agent is unsure about) set `status: "escalated"` and notify staff; the
  dashboard already renders this state.
- **Judging readiness:** a working number judges can call, a test script in
  the Devpost submission, and a fallback demo video in case of network issues.

### After the hackathons

Pilot with one real clinic (dental/specialist first), paid pilot before
monthly pricing, and only then multi-business tenancy, payments, and
WhatsApp Business API onboarding.

## Submission checklist

### AWS Amplify Your Ideas (16 Jan 2027, 08:59 WAT)

- [ ] Public GitHub repo pushed
- [ ] Deployed on Amplify free tier; live URL verified logged-out
- [ ] Dashboard behind auth; public booking page open
- [ ] Real data layer (Amplify Data) replacing localStorage
- [ ] Demo video under 3 minutes
- [ ] 500+ word article with running-cost section
- [ ] Category tag + Amplify skill proof in AWS Agent Toolkit
- [ ] Submitted via "Your project" before the deadline

### Twilio Voice AI (26 Jan 2027, 02:00 WAT)

- [ ] Promo credits received; identity check completed if requested
- [ ] Twilio number obtained and webhook connected
- [ ] Voice agent books a real appointment end-to-end
- [ ] Missed-call follow-up working
- [ ] Escalation path tested
- [ ] Devpost submission with call-in number, test script, demo video

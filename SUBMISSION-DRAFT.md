# FrontDesk AI — submission pack draft

Prepared 18 Dec 2026, after phase 2. Nothing here has been published or
submitted. Placeholders in [brackets] must be replaced with verified facts
before use. Do not remove the honesty notes until the features they describe
are actually live.

## 1. AWS Amplify article draft (500+ words, needs live URL + costs)

### The front desk should not go quiet when the phone does

I am Emmanuel, a full-stack developer in Nigeria. I built FrontDesk AI for a
problem I keep seeing in small clinics and service businesses here: the work
does not stop when the receptionist is busy, but the bookings do. A patient
calls while staff are with someone else. A WhatsApp message comes in after
closing. Someone books, forgets, and does not show up. Each one is small. Added
together, they are lost money and a messy day.

FrontDesk AI puts that front-desk work in one place. A customer can see the
services a clinic offers, what each one costs, how long it takes, and which
time slots are still open. They pick a slot, leave their name and phone
number, and the booking appears on the clinic dashboard straight away. Staff
can confirm it, mark it done, cancel it, or record a no-show. When a booking
is cancelled, the slot opens up again for somebody else. That sounds basic,
but it is the part many small businesses are still doing from memory, paper,
or scattered chat threads.

The dashboard also keeps enquiries from getting buried. Missed calls, phone
enquiries, and WhatsApp messages sit in one list with filters, so staff can
see what still needs attention. Each enquiry carries a short summary and a
suggested next step. In the current demo those summaries are simulated and
labelled as such in the interface. I did not want the demo to pretend a model
was connected when it was not. The next build step is a server-side summary
route, with the API key kept in environment variables, so a real transcript
can be turned into the same summary shape the dashboard already uses.

Reminders are handled the same honest way for now. Every confirmed booking
queues a day-before WhatsApp reminder and a morning-of SMS reminder. In the
demo, nothing is sent, and the queue says so. Staff can still see what would
go out, mark an item sent, or dismiss it. When a booking is cancelled or
finished, its queued reminders are dismissed too, so nobody gets reminded
about an appointment that no longer exists.

Business owners can edit their own details without touching code. Clinic
name, area, opening hours, and services can all be changed in settings, and
the booking page updates from those changes. If opening hours change, the
available slots change with them. If a new service is added with its duration
and price, customers can book it immediately.

I built the app with Next.js and TypeScript. [After deployment: describe the
Amplify setup that is actually live here — hosting, auth, and data models —
and link the live URL and public repository.] The design follows two rules I
care about: no invented metrics, and no decoration that gets in the way of
the work. The dashboard shows counts computed from the current bookings and
enquiries, not marketing numbers.

Running costs: [fill in after deployment with the actual Amplify free-tier
usage and what it would cost at small-clinic volume. Do not guess this.]

FrontDesk AI is also the base for a voice agent I am building next. The idea
is simple: when a patient calls, the agent can answer common questions, book
an appointment into the same dashboard, and hand the call to a human when the
situation needs one. The dashboard came first because a voice agent is only
useful if the business can see and trust what it booked.

After the hackathon, I want to pilot this with one real clinic, charge for
the pilot, and learn what breaks before adding payments or multi-business
support. A front desk that never misses a booking will not fix every problem
a clinic has. It will fix the quiet ones, and those are the ones nobody
notices until the money is gone.

## 2. Demo video script (target 2:40, limit is under 3:00)

- 0:00–0:15 — Landing page. Say who it is for: Nigerian clinics and small
  businesses losing bookings to missed calls and scattered messages.
- 0:15–0:50 — Book as a customer. Pick a service, date, and open slot; show
  a taken slot disabled; confirm with name and phone.
- 0:50–1:20 — Dashboard. The new booking is there. Show the day summary
  counts changing, then confirm a pending appointment.
- 1:20–1:50 — Enquiries. Filter to WhatsApp, open one, show the summary and
  transcript, then convert it into a booking with name and phone prefilled.
- 1:50–2:10 — Reminder queue. Show the day-before and morning-of reminders
  created by the booking. Say plainly that sending is simulated in the demo.
- 2:10–2:30 — Settings. Change opening hours or add a service; show the
  booking page picking the change up.
- 2:30–2:40 — Close on the dashboard. One line: bookings, enquiries, and
  reminders in one place, with a human able to step in at any point.

Record only after the live Amplify URL exists, and record against the live
site, not localhost. Rehearse once with a timer; cut the settings segment
first if it runs long.

## 3. Twilio judge call script (for later, once a number exists)

1. Call the number. Agent greets as the clinic and offers booking, prices,
   or opening hours.
2. Ask the price of a dental consultation. Agent answers from the service
   list.
3. Book a consultation for tomorrow morning. Agent collects name, confirms
   service and time, and repeats the booking back.
4. Check the dashboard: the appointment is there, marked as coming from the
   voice agent, with reminders queued.
5. Call again and describe a child in severe pain. Agent escalates to a
   human instead of booking, and the enquiry appears as escalated.

## 4. Still to verify before submitting anything

- AWS category tag options and what counts as proof of the Amplify skill in
  AWS Agent Toolkit. Check the official hackathon page again at submission
  time; do not rely on the hunt summary.
- Live Amplify URL working while logged out, public repo, and real running
  costs for the article.
- Whether the dashboard must be behind auth for judging, and if so, how
  judges get access without exposing a real clinic's data.
- Twilio promo credits and any identity-check email. No credits are issued
  23 Dec – 4 Jan, per the form.

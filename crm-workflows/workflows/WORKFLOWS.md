# DentOS CRM Workflow Details

This document describes each automated workflow, its triggers, and its state machine logic.

---

## 1. Patient Intake Flow

**Trigger:** Chatbot submits intake data via POST /api/crm/chatbot/intake

**Steps:**
1. **Find or Create Patient** — Check by email, then phone. If neither matches, create new record.
2. **Create Intake Form** — Store the chatbot's collected data as a JSON form submission.
3. **Create Appointment** — If patient provided a preferred date/time, schedule the appointment.
4. **Create Recall** — Initialize a 6-month recall cycle starting from the appointment date.
5. **Send Welcome** — Send "new-patient-welcome" email or SMS.
6. **Update Patient** — Set `intake_completed = 1`, `next_appt_date`.

**State flow:**
```
Chatbot Input → Find/Create Patient → Create Intake Form
                                     → Create Appointment
                                     → Create Recall
                                     → Send Welcome Notification
```

---

## 2. Appointment Reminder Flow

**Trigger:** `processAppointmentReminders48h()` / `processAppointmentReminders24h()`
(typically run by a daily cron job)

**48-Hour Reminder:**
- Query: appointments where `scheduled_date` is 2 days from now, `status IN ('Scheduled','Confirmed')`, `reminder_sent_1 = 0`
- Send email or SMS reminder
- Set `reminder_sent_1 = 1`

**24-Hour Reminder:**
- Query: appointments where `scheduled_date` is tomorrow, `status IN ('Scheduled','Confirmed')`, `reminder_sent_2 = 0`
- Send email or SMS reminder
- Set `reminder_sent_2 = 1`

**State flow:**
```
Daily Cron → Query Scheduled Appointments (48h out)
           → Send Reminder (email/SMS)
           → Mark reminder_sent_1 = 1

Daily Cron → Query Scheduled Appointments (24h out)
           → Send Reminder (email/SMS)
           → Mark reminder_sent_2 = 1
```

---

## 3. Recall/Recare Automation Flow

**Trigger:** `processRecallNotifications()` (daily cron) + `processOverdueRecalls()` (daily cron)

**Cadence (staggered reminders):**
| Days Before Due | Recall Status    | Notification Sent |
|-----------------|------------------|-------------------|
| 30 days         | Pending          | "Your checkup is due in 30 days" |
| 14 days         | Reminded_30d     | "Your checkup is due in 2 weeks" |
| 7 days          | Reminded_14d     | "Your checkup is due in 1 week"  |
| 0 days (due)    | Reminded_7d      | (auto-transition) |
| Past due        | Overdue          | "Your checkup is overdue" |

**State machine:**
```
                     ┌──────────────┐
                     │   Pending    │ ← Created after patient visit
                     └──────┬───────┘
                            │ 30 days before due
                     ┌──────▼───────┐
                     │ Reminded_30d │ ← Send 30-day reminder
                     └──────┬───────┘
                            │ 14 days before due
                     ┌──────▼───────┐
                     │ Reminded_14d │ ← Send 14-day reminder
                     └──────┬───────┘
                            │ 7 days before due
                     ┌──────▼───────┐
                     │ Reminded_7d  │ ← Send 7-day reminder
                     └──────┬───────┘
                            │
                    ┌───────┴────────┐
                    │                │
              ┌─────▼─────┐   ┌─────▼──────┐
              │  Booked   │   │  Overdue   │
              └─────┬─────┘   └────────────┘
                    │
              ┌─────▼──────┐
              │ Completed  │ → Auto-creates next recall cycle
              └────────────┘
```

**Creating a new recall cycle:**
After a patient completes their recall visit, the system automatically creates a new recall record with `recall_due_date = visit_date + 180 days` and status `Pending`.

---

## 4. Referral Tracking Flow

**Trigger:** Manual entry or chatbot intake with `referralSource` field.

**Lifecycle:**
1. **New** — Referral recorded
2. **Contacted** — Practice reached out to referred person
3. **Converted** — Referred person became a patient
4. **Reward_sent** — Referrer received their incentive
5. **Closed** — Workflow complete

**Notifications:**
- When a referral is created with a `referredByEmail`, a "Thank You" email is sent to the referrer.

---

## 5. Integration Points

### Chatbot → CRM
- `POST /api/crm/chatbot/intake` — New patient intake with booking
- `POST /api/crm/chatbot/booking` — Existing patient books an appointment

### CRM → Marketing Assets
- Default email/SMS templates built into WorkflowEngine
- `MarketingAssetsBridge` loads HTML templates from `marketing-assets/email-templates/`
- Templates matched by slug: `new-patient-welcome`, `appointment-reminder`, `recare-checkup-reminder`, etc.

### CRM → Web Templates
- `WebTemplateAPI.getDashboardSummary()` — Full dashboard data
- `WebTemplateAPI.searchPatients(query)` — Patient search
- `WebTemplateAPI.getPatientProfile(id)` — Detailed patient view
- `WebTemplateAPI.getRecallQueue()` — Recall management view

## Cron Configuration

To run automated workflows, add these to your system crontab:

```bash
# Every day at 8:00 AM - process appointment reminders
0 8 * * * node /path/to/dentos-crm/scripts/run-workflows.js

# Every day at 10:00 AM - process recall notifications
0 10 * * * node /path/to/dentos-crm/scripts/run-recalls.js
```

Example runner script (`scripts/run-workflows.js`):
```javascript
const CRMEngine = require('../lib/crm-engine');

async function main() {
  const crm = new CRMEngine({ dbPath: './dentos-crm.db' });
  await crm.initialize();
  
  const results = await crm.workflows.runAll();
  console.log('Workflow results:', JSON.stringify(results, null, 2));
  
  crm.close();
}

main().catch(console.error);
```
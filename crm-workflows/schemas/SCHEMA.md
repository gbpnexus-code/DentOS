# DentOS CRM Schema — Database Definition

This schema defines the SQLite database tables used by the DentOS CRM Workflow Engine.
It stores patient data, appointments, recall/recare records, referrals, intake forms,
and communication history.

## Tables

### patients
Core patient record. Every workflow centers on this table.

| Column            | Type    | Description                                          |
|-------------------|---------|------------------------------------------------------|
| id                | INTEGER | Primary key, autoincrement                           |
| first_name        | TEXT    | Patient first name                                   |
| last_name         | TEXT    | Patient last name                                    |
| email             | TEXT    | Primary email address (nullable)                     |
| phone             | TEXT    | Primary phone number (nullable)                      |
| date_of_birth     | TEXT    | ISO 8601 date (YYYY-MM-DD)                           |
| address_line1     | TEXT    | Street address                                       |
| address_city      | TEXT    | City                                                 |
| address_state     | TEXT    | State/province (2-letter code)                       |
| address_zip       | TEXT    | Postal code                                          |
| last_visit_date   | TEXT    | ISO date of most recent visit                        |
| next_appt_date    | TEXT    | ISO date of next scheduled appointment               |
| referral_source   | TEXT    | How patient found practice (e.g. "Google", "Friend") |
| referred_by       | TEXT    | Name of person who referred (if applicable)          |
| status            | TEXT    | Active / Inactive / Archived                         |
| notes             | TEXT    | Free-text clinical/admin notes                       |
| intake_completed  | INTEGER | 0 = incomplete, 1 = complete                         |
| consent_on_file   | INTEGER | 0 = no, 1 = yes                                     |
| created_at        | TEXT    | ISO 8601 timestamp of record creation                |
| updated_at        | TEXT    | ISO 8601 timestamp of last update                    |

### appointments
Scheduled appointments for each patient.

| Column           | Type    | Description                                    |
|------------------|---------|------------------------------------------------|
| id               | INTEGER | Primary key, autoincrement                     |
| patient_id       | INTEGER | FK → patients.id                               |
| appointment_type | TEXT    | e.g. "Cleaning", "Filling", "Crown", "Consult" |
| status           | TEXT    | Scheduled / Confirmed / Completed / Cancelled / No-show |
| scheduled_date   | TEXT    | ISO 8601 datetime                              |
| duration_minutes | INTEGER | Appointment duration in minutes                 |
| provider         | TEXT    | Dentist or hygienist name                      |
| reminder_sent_1  | INTEGER | 0/1 — 48h reminder sent                        |
| reminder_sent_2  | INTEGER | 0/1 — 24h reminder sent                        |
| notes            | TEXT    | Appointment notes                              |
| created_at       | TEXT    | ISO 8601 timestamp                             |
| updated_at       | TEXT    | ISO 8601 timestamp                             |

### recalls
Six-month (or custom-interval) recall/recare records.

| Column              | Type    | Description                                     |
|---------------------|---------|-------------------------------------------------|
| id                  | INTEGER | Primary key, autoincrement                      |
| patient_id          | INTEGER | FK → patients.id                                |
| last_visit_date     | TEXT    | Most recent visit date                          |
| recall_interval_days| INTEGER | Default 180 (approx. 6 months)                  |
| recall_due_date     | TEXT    | Calculated = last_visit_date + recall_interval  |
| recall_status       | TEXT    | Pending / Reminded_30d / Reminded_14d / Reminded_7d / Booked / Completed / Overdue |
| notification_count  | INTEGER | How many reminders sent so far                  |
| last_notified_at    | TEXT    | ISO timestamp of last notification              |
| next_notification   | TEXT    | Next scheduled reminder date                    |
| created_at          | TEXT    | ISO 8601 timestamp                              |
| updated_at          | TEXT    | ISO 8601 timestamp                              |

### referrals
Referral tracking — who sent the patient and whether the referrer was rewarded.

| Column           | Type    | Description                                    |
|------------------|---------|------------------------------------------------|
| id               | INTEGER | Primary key, autoincrement                     |
| patient_id       | INTEGER | FK → patients.id                               |
| referred_by_name | TEXT    | Name of referring person/patient               |
| referred_by_email| TEXT    | Email of referring person                      |
| referral_source  | TEXT    | "Patient referral", "Insurance partner", etc.  |
| referral_date    | TEXT    | ISO date referral was made                     |
| status           | TEXT    | New / Contacted / Converted / Reward_sent / Closed |
| reward_note      | TEXT    | e.g. "$50 credit applied", "Free cleaning"     |
| notes            | TEXT    | Free text                                      |
| created_at       | TEXT    | ISO 8601 timestamp                             |
| updated_at       | TEXT    | ISO 8601 timestamp                             |

### intake_forms
Structured pre-visit intake form data (often collected by chatbot).

| Column        | Type    | Description                                     |
|---------------|---------|-------------------------------------------------|
| id            | INTEGER | Primary key, autoincrement                      |
| patient_id    | INTEGER | FK → patients.id                                |
| form_type     | TEXT    | "new-patient", "annual-update", "pre-visit"     |
| form_data     | TEXT    | JSON blob of form fields and answers            |
| submitted_at  | TEXT    | ISO 8601 timestamp                              |
| completed     | INTEGER | 0/1 — fully completed                          |
| source        | TEXT    | "chatbot", "web-portal", "in-office-tablet"     |
| created_at    | TEXT    | ISO 8601 timestamp                              |

### communication_log
Audit trail of all outbound communications (email/SMS reminders, notifications).

| Column          | Type    | Description                                     |
|-----------------|---------|-------------------------------------------------|
| id              | INTEGER | Primary key, autoincrement                      |
| patient_id      | INTEGER | FK → patients.id                                |
| related_type    | TEXT    | "appointment" / "recall" / "intake" / "referral" |
| related_id      | INTEGER | FK to the relevant record ID                    |
| channel         | TEXT    | "email" or "sms"                                |
| template_name   | TEXT    | Name of template used (maps to marketing-assets)|
| subject         | TEXT    | Email subject or SMS preview                    |
| body            | TEXT    | Rendered content sent                           |
| sent_at         | TEXT    | ISO 8601 timestamp                              |
| delivered       | INTEGER | 0/1                                             |
| opened          | INTEGER | 0/1                                             |
| error_message   | TEXT    | Any delivery error                              |
| created_at      | TEXT    | ISO 8601 timestamp                              |

## SQL DDL

```sql
-- DentOS CRM Schema
-- SQLite-compatible DDL

CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    date_of_birth TEXT,
    address_line1 TEXT,
    address_city TEXT,
    address_state TEXT,
    address_zip TEXT,
    last_visit_date TEXT,
    next_appt_date TEXT,
    referral_source TEXT,
    referred_by TEXT,
    status TEXT NOT NULL DEFAULT 'Active',
    notes TEXT DEFAULT '',
    intake_completed INTEGER NOT NULL DEFAULT 0,
    consent_on_file INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL,
    appointment_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Scheduled',
    scheduled_date TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    provider TEXT,
    reminder_sent_1 INTEGER NOT NULL DEFAULT 0,
    reminder_sent_2 INTEGER NOT NULL DEFAULT 0,
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recalls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL,
    last_visit_date TEXT NOT NULL,
    recall_interval_days INTEGER NOT NULL DEFAULT 180,
    recall_due_date TEXT NOT NULL,
    recall_status TEXT NOT NULL DEFAULT 'Pending',
    notification_count INTEGER NOT NULL DEFAULT 0,
    last_notified_at TEXT,
    next_notification TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS referrals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL,
    referred_by_name TEXT,
    referred_by_email TEXT,
    referral_source TEXT,
    referral_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'New',
    reward_note TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS intake_forms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL,
    form_type TEXT NOT NULL DEFAULT 'new-patient',
    form_data TEXT NOT NULL DEFAULT '{}',
    submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
    completed INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'web-portal',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS communication_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER NOT NULL,
    related_type TEXT NOT NULL,
    related_id INTEGER,
    channel TEXT NOT NULL CHECK (channel IN ('email', 'sms')),
    template_name TEXT,
    subject TEXT,
    body TEXT,
    sent_at TEXT NOT NULL DEFAULT (datetime('now')),
    delivered INTEGER NOT NULL DEFAULT 0,
    opened INTEGER NOT NULL DEFAULT 0,
    error_message TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_patients_email ON patients(email);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(phone);
CREATE INDEX IF NOT EXISTS idx_patients_status ON patients(status);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_recalls_patient ON recalls(patient_id);
CREATE INDEX IF NOT EXISTS idx_recalls_due ON recalls(recall_due_date);
CREATE INDEX IF NOT EXISTS idx_recalls_status ON recalls(recall_status);
CREATE INDEX IF NOT EXISTS idx_referrals_patient ON referrals(patient_id);
CREATE INDEX IF NOT EXISTS idx_referrals_status ON referrals(status);
CREATE INDEX IF NOT EXISTS idx_commlog_patient ON communication_log(patient_id);
CREATE INDEX IF NOT EXISTS idx_commlog_sent ON communication_log(sent_at);
```

## Schema Versioning
Schema version is stored in the `config` table:
```sql
CREATE TABLE IF NOT EXISTS crm_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
INSERT OR IGNORE INTO crm_config (key, value) VALUES ('schema_version', '1.0.0');
```

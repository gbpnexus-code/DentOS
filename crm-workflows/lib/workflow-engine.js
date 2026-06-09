/**
 * DentOS CRM — Workflow Engine
 *
 * Orchestrates all automated workflows:
 *   1. Patient Intake Flow — processes chatbot/web intake form submissions
 *   2. Appointment Reminder Flow — sends 48h and 24h reminders
 *   3. Recall/Recare Flow — sends 30d, 14d, 7d recall notifications
 *   4. Referral Tracking Flow — manages referral status lifecycle
 *
 * The WorkflowEngine is designed to be called on a schedule (e.g., cron job)
 * and will process all pending workflows deterministically.
 */

class WorkflowEngine {
  /**
   * @param {Object} db - better-sqlite3 instance
   * @param {Object} modules - { patients, appointments, recalls, referrals, intake, communication }
   * @param {Object} channels - { email: EmailProvider|null, sms: SMSProvider|null }
   */
  constructor(db, modules, channels = {}) {
    this.db = db;
    this.modules = modules;
    this.channels = channels;

    // Default email/SMS renderers — can be overridden
    this.renderers = {
      email: this._defaultEmailRenderer.bind(this),
      sms: this._defaultSMSRenderer.bind(this)
    };
  }

  /**
   * Set custom content renderers.
   * Each renderer receives (templateName, data) and should return { subject, body }.
   */
  setRenderers(renderers) {
    Object.assign(this.renderers, renderers);
  }

  // ──────────────────────────────────────────────
  //  Master Run — call this on a cron schedule
  // ──────────────────────────────────────────────

  /**
   * Run all workflows. Returns a summary of actions taken.
   */
  async runAll() {
    const results = {
      intake: await this.processPendingIntake(),
      reminders48h: await this.processAppointmentReminders48h(),
      reminders24h: await this.processAppointmentReminders24h(),
      recallNotifications: await this.processRecallNotifications(),
      recallOverdue: await this.processOverdueRecalls()
    };
    return results;
  }

  // ──────────────────────────────────────────────
  //  1. Patient Intake Flow
  // ──────────────────────────────────────────────

  /**
   * Process pending intake forms: find incomplete intake submissions
   * from the chatbot/web and log a follow-up communication reminder.
   */
  async processPendingIntake() {
    const pending = this.modules.intake.listIncomplete();
    const processed = [];

    for (const form of pending) {
      // Log a follow-up communication (email or SMS depending on patient contact)
      const patient = this.modules.patients.findById(form.patient_id);
      if (!patient) continue;

      const channel = patient.email ? 'email' : (patient.phone ? 'sms' : null);
      if (!channel) continue;

      const rendered = this.renderers[channel]('incomplete-intake', {
        patient,
        form
      });

      this.modules.communication.log({
        patientId: patient.id,
        relatedType: 'intake',
        relatedId: form.id,
        channel,
        templateName: 'incomplete-intake',
        subject: rendered.subject,
        body: rendered.body
      });

      processed.push({ formId: form.id, patientId: patient.id, channel });
    }

    return { count: processed.length, details: processed };
  }

  /**
   * Process an intake submission from the chatbot.
   * This is the integration point called by the Chatbot API.
   *
   * @param {Object} chatbotData - Data from chatbot handleBookingInput / handleIntakeInput
   *   { firstName, lastName, phone, email, preferredDate, preferredTime, ... }
   * @returns {Object} Created patient, appointment, and intake form
   */
  processChatbotIntake(chatbotData) {
    const { patients, appointments, intake } = this.modules;

    // 1. Find or create patient
    let patient = null;
    if (chatbotData.email) {
      patient = patients.findByEmail(chatbotData.email);
    }
    if (!patient && chatbotData.phone) {
      patient = patients.findByPhone(chatbotData.phone);
    }

    if (!patient) {
      patient = patients.create({
        firstName: chatbotData.firstName || chatbotData.first_name,
        lastName: chatbotData.lastName || chatbotData.last_name,
        email: chatbotData.email,
        phone: chatbotData.phone,
        notes: 'Created via chatbot'
      });
    }

    // 2. Create intake form record
    const intakeForm = intake.create({
      patientId: patient.id,
      formType: 'new-patient',
      formData: chatbotData,
      completed: true,
      source: 'chatbot'
    });

    // 3. Create appointment if time was provided
    let appointment = null;
    if (chatbotData.preferredDate || chatbotData.preferred_date) {
      const apptDate = chatbotData.preferredDate || chatbotData.preferred_date;
      const apptTime = chatbotData.preferredTime || chatbotData.preferred_time || '09:00';
      appointment = appointments.create({
        patientId: patient.id,
        appointmentType: chatbotData.appointmentType || 'Cleaning',
        scheduledDate: `${apptDate}T${apptTime}:00`,
        durationMinutes: 60,
        notes: 'Booked via chatbot'
      });

      // Update patient's next appointment date
      patients.setNextAppointment(patient.id, apptDate);
    }

    // 4. Send welcome communication
    const channel = patient.email ? 'email' : (patient.phone ? 'sms' : null);
    if (channel) {
      const rendered = this.renderers[channel]('new-patient-welcome', {
        patient,
        appointment
      });

      this.modules.communication.log({
        patientId: patient.id,
        relatedType: 'intake',
        relatedId: intakeForm.id,
        channel,
        templateName: 'new-patient-welcome',
        subject: rendered.subject,
        body: rendered.body,
        delivered: 1
      });
    }

    return { patient, appointment, intakeForm };
  }

  // ──────────────────────────────────────────────
  //  2. Appointment Reminder Flow
  // ──────────────────────────────────────────────

  /**
   * Send 48-hour appointment reminders.
   */
  async processAppointmentReminders48h() {
    const upcoming = this.modules.appointments.listNeedingReminder48h();
    const sent = [];

    for (const appt of upcoming) {
      const channel = appt.email ? 'email' : (appt.phone ? 'sms' : null);
      if (!channel) continue;

      const rendered = this.renderers[channel]('appointment-reminder', {
        patient: appt,
        appointment: appt,
        hoursBefore: 48
      });

      this.modules.communication.log({
        patientId: appt.patient_id,
        relatedType: 'appointment',
        relatedId: appt.id,
        channel,
        templateName: 'appointment-reminder-48h',
        subject: rendered.subject,
        body: rendered.body
      });

      this.modules.appointments.markReminderSent(appt.id, 1);
      sent.push({ appointmentId: appt.id, patientId: appt.patient_id, channel });
    }

    return { count: sent.length, details: sent };
  }

  /**
   * Send 24-hour appointment reminders.
   */
  async processAppointmentReminders24h() {
    const upcoming = this.modules.appointments.listNeedingReminder24h();
    const sent = [];

    for (const appt of upcoming) {
      const channel = appt.email ? 'email' : (appt.phone ? 'sms' : null);
      if (!channel) continue;

      const rendered = this.renderers[channel]('appointment-reminder', {
        patient: appt,
        appointment: appt,
        hoursBefore: 24
      });

      this.modules.communication.log({
        patientId: appt.patient_id,
        relatedType: 'appointment',
        relatedId: appt.id,
        channel,
        templateName: 'appointment-reminder-24h',
        subject: rendered.subject,
        body: rendered.body
      });

      this.modules.appointments.markReminderSent(appt.id, 2);
      sent.push({ appointmentId: appt.id, patientId: appt.patient_id, channel });
    }

    return { count: sent.length, details: sent };
  }

  // ──────────────────────────────────────────────
  //  3. Recall/Recare Notification Flow
  // ──────────────────────────────────────────────

  /**
   * Send recall notifications based on the cadence:
   * 30d before due → Reminded_30d
   * 14d before due → Reminded_14d
   * 7d before due  → Reminded_7d
   */
  async processRecallNotifications() {
    const needing = this.modules.recalls.listNeedingNotification();
    const sent = [];

    for (const recall of needing) {
      const channel = recall.email ? 'email' : (recall.phone ? 'sms' : null);
      if (!channel) continue;

      const notificationLabel = {
        '30_day': 'Your 6-month checkup is due in 30 days',
        '14_day': 'Reminder: Your dental checkup is due in 2 weeks',
        '7_day': 'Last call: Your dental checkup is due in 1 week'
      }[recall.notificationType] || 'Recall reminder';

      const rendered = this.renderers[channel]('recare-checkup-reminder', {
        patient: recall,
        recall,
        notificationType: recall.notificationType,
        subject: notificationLabel
      });

      this.modules.communication.log({
        patientId: recall.patient_id,
        relatedType: 'recall',
        relatedId: recall.id,
        channel,
        templateName: `recall-${recall.notificationType}`,
        subject: rendered.subject,
        body: rendered.body
      });

      this.modules.recalls.advanceAfterNotification(recall.id, recall.notificationType);
      sent.push({ recallId: recall.id, patientId: recall.patient_id, notificationType: recall.notificationType });
    }

    return { count: sent.length, details: sent };
  }

  /**
   * Flag recalls that have passed their due date as Overdue.
   */
  async processOverdueRecalls() {
    const overdue = this.modules.recalls.listOverdue();
    const flagged = [];

    for (const recall of overdue) {
      this.db.prepare("UPDATE recalls SET recall_status = 'Overdue', updated_at = datetime('now') WHERE id = ?")
        .run(recall.id);

      // Send overdue notification
      const channel = recall.email ? 'email' : (recall.phone ? 'sms' : null);
      if (channel) {
        const rendered = this.renderers[channel]('recare-overdue', {
          patient: recall,
          recall
        });

        this.modules.communication.log({
          patientId: recall.patient_id,
          relatedType: 'recall',
          relatedId: recall.id,
          channel,
          templateName: 'recall-overdue',
          subject: rendered.subject,
          body: rendered.body
        });
      }

      flagged.push({ recallId: recall.id, patientId: recall.patient_id });
    }

    return { count: flagged.length, details: flagged };
  }

  // ──────────────────────────────────────────────
  //  4. Referral Flow
  // ──────────────────────────────────────────────

  /**
   * Process a new referral — log it and send a thank-you if referrer info is available.
   */
  processReferral(data) {
    const referral = this.modules.referrals.create(data);

    // Send thank-you to the referrer if email is available
    if (data.referredByEmail) {
      const rendered = this.renderers['email']('referral-thanks', {
        referral,
        referrerName: data.referredByName || 'Friend'
      });

      // Note: referrer may not be a patient yet, log separately
      this.modules.communication.log({
        patientId: data.patientId,
        relatedType: 'referral',
        relatedId: referral.id,
        channel: 'email',
        templateName: 'referral-thanks',
        subject: rendered.subject,
        body: rendered.body
      });
    }

    return referral;
  }

  // ──────────────────────────────────────────────
  //  Default Content Renderers
  // ──────────────────────────────────────────────

  _defaultEmailRenderer(templateName, data) {
    const patientName = data.patient?.first_name || data.patient?.firstName || 'Patient';
    const templates = {
      'new-patient-welcome': {
        subject: `Welcome to ${patientName} — Your Dental Journey Starts Here!`,
        body: this._renderTemplate(`
          <h1>Welcome to Your Dental Practice!</h1>
          <p>Dear {{patient.first_name}},</p>
          <p>Thank you for choosing us for your dental care. We're excited to meet you!</p>
          {{#if appointment}}
          <p><strong>Your Appointment:</strong><br>
          Date: {{appointment.scheduled_date}}<br>
          Type: {{appointment.appointment_type}}</p>
          {{/if}}
          <p>Please arrive 15 minutes early to complete any remaining paperwork.</p>
          <p>See you soon!<br>Your Dental Team</p>
        `, data)
      },
      'appointment-reminder': {
        subject: `Reminder: Your Dental Appointment in ${data.hoursBefore || ''} Hours`,
        body: this._renderTemplate(`
          <h1>Appointment Reminder</h1>
          <p>Dear {{patient.first_name}},</p>
          <p>This is a friendly reminder that you have a dental appointment coming up.</p>
          <p><strong>Date:</strong> {{appointment.scheduled_date}}<br>
          <strong>Type:</strong> {{appointment.appointment_type}}</p>
          {{#if (eq hoursBefore 24)}}
          <p>⏰ <strong>Tomorrow!</strong> Please call us if you need to reschedule.</p>
          {{else}}
          <p>🕐 In about 2 days. Please confirm or reschedule if needed.</p>
          {{/if}}
          <p>Thank you!<br>Your Dental Team</p>
        `, data)
      },
      'recare-checkup-reminder': {
        subject: data.subject || 'Time for Your Dental Checkup!',
        body: this._renderTemplate(`
          <h1>Time for Your Checkup!</h1>
          <p>Dear {{patient.first_name}},</p>
          <p>Your 6-month dental checkup is coming up soon. Regular checkups help keep your smile healthy!</p>
          <p><strong>Recall Due:</strong> {{recall.recall_due_date}}</p>
          <p>📞 Call us today to schedule your appointment!</p>
          <p>Your Dental Team</p>
        `, data)
      },
      'recare-overdue': {
        subject: `Overdue: Your Dental Checkup Was Due!`,
        body: this._renderTemplate(`
          <h1>Your Checkup is Overdue</h1>
          <p>Dear {{patient.first_name}},</p>
          <p>Your 6-month dental checkup was due on <strong>{{recall.recall_due_date}}</strong>.</p>
          <p>Regular dental visits are important for your oral health. Please schedule your appointment today!</p>
          <p>📞 Call us now to book!</p>
          <p>Your Dental Team</p>
        `, data)
      },
      'referral-thanks': {
        subject: `Thank You for Your Referral${data.referrerName ? ', ' + data.referrerName : ''}!`,
        body: this._renderTemplate(`
          <h1>Thank You!</h1>
          <p>Dear {{referrerName}},</p>
          <p>Thank you for referring a friend to our dental practice! We truly appreciate your trust.</p>
          <p>As a thank you, we'd love to offer you a special perk on your next visit.</p>
          <p>Your Dental Team</p>
        `, data)
      },
      'incomplete-intake': {
        subject: 'Complete Your Patient Intake Form',
        body: this._renderTemplate(`
          <h1>Complete Your Intake Form</h1>
          <p>Dear {{patient.first_name}},</p>
          <p>We noticed your patient intake form is incomplete. Please take a moment to finish it before your visit.</p>
          <p>This helps us serve you better and reduces waiting time!</p>
          <p>Your Dental Team</p>
        `, data)
      }
    };

    return templates[templateName] || {
      subject: 'Message from Your Dental Practice',
      body: `<p>Dear ${patientName},</p><p>Please contact your dental office.</p>`
    };
  }

  _defaultSMSRenderer(templateName, data) {
    const templates = {
      'new-patient-welcome': `Welcome! Thanks for choosing us. Your appointment: ${data.appointment?.scheduled_date || 'TBD'}. Reply or call to confirm.`,
      'appointment-reminder': `Reminder: Your dental appt (${data.appointment?.appointment_type}) is ${data.hoursBefore === 24 ? 'tomorrow' : 'in 2 days'}. Reply C to confirm.`,
      'recare-checkup-reminder': `Time for your 6-month checkup! Due: ${data.recall?.recall_due_date}. Call us to schedule.`,
      'recare-overdue': `Your dental checkup was due ${data.recall?.recall_due_date}. Please call to schedule today!`,
      'referral-thanks': `Thanks for your referral! We appreciate you.`,
      'incomplete-intake': `Please complete your intake form before your visit to save time.`
    };

    return {
      subject: '',
      body: templates[templateName] || 'Message from your dental practice.'
    };
  }

  /**
   * Simple template renderer (Handlebars-like).
   * Supports {{key}} and {{obj.key}} lookups.
   */
  _renderTemplate(template, data) {
    return template.replace(/\{\{([^}]+)\}\}/g, (match, path) => {
      const keys = path.trim().split('.');
      let value = data;
      for (const key of keys) {
        if (key === 'eq') return match; // skip helpers for now
        value = value?.[key];
      }
      return value !== undefined ? String(value) : match;
    });
  }
}

module.exports = { WorkflowEngine };
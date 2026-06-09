/**
 * DentOS CRM — Web Template Integration
 *
 * Provides data endpoints that the web template (HTML/CSS) can consume
 * to display CRM dashboard widgets — patient list, upcoming appointments,
 * recall queue, and referral tracking.
 *
 * Integration with web-templates:
 *   The web template team's HTML pages can fetch data from these endpoints
 *   and render CRM dashboards for the practice admin.
 */

class WebTemplateAPI {
  /**
   * @param {Object} modules - { patients, appointments, recalls, referrals, intake, communication }
   */
  constructor(modules) {
    this.modules = modules;
  }

  /**
   * Get the CRM dashboard summary data.
   * This is the main data payload for the admin dashboard page.
   */
  getDashboardSummary() {
    return {
      patientStats: this.modules.patients.getStats(),
      appointmentStats: this.modules.appointments.getStats(),
      recallStats: this.modules.recalls.getStats(),
      referralStats: this.modules.referrals.getStats(),
      intakeStats: this.modules.intake.getStats(),
      communicationStats: this.modules.communication.getStats(),
      todayAppointments: this.modules.appointments.listToday().map(a => ({
        id: a.id,
        patientName: `${a.first_name} ${a.last_name}`,
        type: a.appointment_type,
        time: a.scheduled_date,
        status: a.status,
        phone: a.phone,
        email: a.email
      })),
      recentCommunications: this.modules.communication.listRecent(10).map(c => ({
        id: c.id,
        patientName: `${c.first_name} ${c.last_name}`,
        channel: c.channel,
        template: c.template_name,
        sentAt: c.sent_at,
        delivered: c.delivered,
        opened: c.opened
      })),
      overdueRecalls: this.modules.recalls.listOverdue().map(r => ({
        id: r.id,
        patientName: `${r.first_name} ${r.last_name}`,
        phone: r.phone,
        email: r.email,
        dueDate: r.recall_due_date,
        status: r.recall_status
      })),
      activeReferrals: this.modules.referrals.listActive().map(r => ({
        id: r.id,
        patientName: `${r.first_name} ${r.last_name}`,
        referredBy: r.referred_by_name,
        source: r.referral_source,
        date: r.referral_date,
        status: r.status
      }))
    };
  }

  /**
   * Get patient search results (for the patient lookup widget).
   */
  searchPatients(query) {
    return this.modules.patients.search(query).map(p => ({
      id: p.id,
      name: `${p.first_name} ${p.last_name}`,
      email: p.email,
      phone: p.phone,
      lastVisit: p.last_visit_date,
      nextAppt: p.next_appt_date,
      status: p.status
    }));
  }

  /**
   * Get detailed patient profile (for the patient detail page).
   */
  getPatientProfile(patientId) {
    const patient = this.modules.patients.findById(patientId);
    if (!patient) return null;

    return {
      profile: {
        id: patient.id,
        firstName: patient.first_name,
        lastName: patient.last_name,
        email: patient.email,
        phone: patient.phone,
        dateOfBirth: patient.date_of_birth,
        address: {
          line1: patient.address_line1,
          city: patient.address_city,
          state: patient.address_state,
          zip: patient.address_zip
        },
        lastVisit: patient.last_visit_date,
        nextAppt: patient.next_appt_date,
        referralSource: patient.referral_source,
        referredBy: patient.referred_by,
        status: patient.status,
        intakeCompleted: !!patient.intake_completed,
        notes: patient.notes
      },
      appointments: this.modules.appointments.listByPatient(patientId).map(a => ({
        id: a.id,
        type: a.appointment_type,
        date: a.scheduled_date,
        status: a.status,
        provider: a.provider,
        notes: a.notes
      })),
      recalls: this._getRecallsForPatient(patientId),
      referrals: this.modules.referrals.listByPatient(patientId),
      intakeForms: this.modules.intake.listByPatient(patientId),
      communications: this.modules.communication.listByPatient(patientId, 20)
    };
  }

  /**
   * Get recall queue for the recall management page.
   */
  getRecallQueue() {
    return {
      dueSoon: this.modules.recalls.listDueSoon(30).map(r => ({
        id: r.id,
        patientName: `${r.first_name} ${r.last_name}`,
        phone: r.phone,
        email: r.email,
        dueDate: r.recall_due_date,
        status: r.recall_status,
        notificationsSent: r.notification_count
      })),
      overdue: this.modules.recalls.listOverdue().map(r => ({
        id: r.id,
        patientName: `${r.first_name} ${r.last_name}`,
        phone: r.phone,
        email: r.email,
        dueDate: r.recall_due_date,
        status: r.recall_status
      })),
      all: this.modules.recalls.listAll().map(r => ({
        id: r.id,
        patientName: `${r.first_name} ${r.last_name}`,
        phone: r.phone,
        email: r.email,
        lastVisit: r.last_visit_date,
        dueDate: r.recall_due_date,
        status: r.recall_status,
        notificationsSent: r.notification_count
      }))
    };
  }

  _getRecallsForPatient(patientId) {
    const recall = this.modules.recalls.getByPatient(patientId);
    if (!recall) return [];
    return [{
      id: recall.id,
      lastVisit: recall.last_visit_date,
      dueDate: recall.recall_due_date,
      intervalDays: recall.recall_interval_days,
      status: recall.recall_status,
      notificationsSent: recall.notification_count
    }];
  }
}

module.exports = { WebTemplateAPI };
/**
 * DentOS CRM — Appointment Module
 *
 * Manages appointment scheduling, status transitions,
 * and reminder tracking for automated notifications.
 */

class AppointmentModule {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a new appointment.
   * @param {Object} data
   * @returns {Object} Created appointment
   */
  create(data) {
    const stmt = this.db.prepare(`
      INSERT INTO appointments 
        (patient_id, appointment_type, status, scheduled_date, duration_minutes, provider, notes)
      VALUES 
        (@patient_id, @appointment_type, @status, @scheduled_date, @duration_minutes, @provider, @notes)
    `);
    const result = stmt.run(this._mapInput(data));
    return this.findById(result.lastInsertRowid);
  }

  /**
   * Find appointment by ID.
   */
  findById(id) {
    return this.db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) || null;
  }

  /**
   * List appointments for a patient.
   */
  listByPatient(patientId) {
    return this.db.prepare(
      'SELECT * FROM appointments WHERE patient_id = ? ORDER BY scheduled_date DESC'
    ).all(patientId);
  }

  /**
   * List upcoming appointments (Scheduled or Confirmed).
   */
  listUpcoming(fromDate) {
    const date = fromDate || new Date().toISOString().split('T')[0];
    return this.db.prepare(`
      SELECT a.*, p.first_name, p.last_name, p.email, p.phone
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      WHERE a.status IN ('Scheduled', 'Confirmed') 
        AND a.scheduled_date >= ?
      ORDER BY a.scheduled_date ASC
    `).all(date);
  }

  /**
   * List today's appointments.
   */
  listToday() {
    const today = new Date().toISOString().split('T')[0];
    return this.db.prepare(`
      SELECT a.*, p.first_name, p.last_name, p.email, p.phone
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      WHERE a.scheduled_date LIKE ?
      ORDER BY a.scheduled_date ASC
    `).all(`${today}%`);
  }

  /**
   * List appointments needing 48h reminder (scheduled_date is 2 days from now).
   */
  listNeedingReminder48h() {
    const target = new Date();
    target.setDate(target.getDate() + 2);
    const dateStr = target.toISOString().split('T')[0];
    return this.db.prepare(`
      SELECT a.*, p.first_name, p.last_name, p.email, p.phone
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      WHERE a.scheduled_date LIKE ? 
        AND a.status IN ('Scheduled', 'Confirmed')
        AND a.reminder_sent_1 = 0
    `).all(`${dateStr}%`);
  }

  /**
   * List appointments needing 24h reminder (scheduled_date is tomorrow).
   */
  listNeedingReminder24h() {
    const target = new Date();
    target.setDate(target.getDate() + 1);
    const dateStr = target.toISOString().split('T')[0];
    return this.db.prepare(`
      SELECT a.*, p.first_name, p.last_name, p.email, p.phone
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      WHERE a.scheduled_date LIKE ? 
        AND a.status IN ('Scheduled', 'Confirmed')
        AND a.reminder_sent_2 = 0
    `).all(`${dateStr}%`);
  }

  /**
   * Mark appointment as having reminder sent.
   */
  markReminderSent(id, reminderNumber) {
    const col = reminderNumber === 1 ? 'reminder_sent_1' : 'reminder_sent_2';
    this.db.prepare(`UPDATE appointments SET ${col} = 1, updated_at = datetime('now') WHERE id = ?`).run(id);
  }

  /**
   * Update appointment status.
   */
  updateStatus(id, status) {
    this.db.prepare("UPDATE appointments SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .run(status, id);
    return this.findById(id);
  }

  /**
   * Update appointment details.
   */
  update(id, data) {
    const fields = [];
    const params = { id };

    const fieldMap = {
      patientId: 'patient_id',
      appointmentType: 'appointment_type',
      scheduledDate: 'scheduled_date',
      durationMinutes: 'duration_minutes'
    };

    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        const col = fieldMap[key] || key.replace(/([A-Z])/g, '_$1').toLowerCase();
        fields.push(`${col} = @${key}`);
        params[key] = value;
      }
    }

    if (fields.length === 0) return this.findById(id);

    fields.push("updated_at = datetime('now')");
    this.db.prepare(`UPDATE appointments SET ${fields.join(', ')} WHERE id = @id`).run(params);
    return this.findById(id);
  }

  /**
   * Cancel an appointment.
   */
  cancel(id) {
    return this.updateStatus(id, 'Cancelled');
  }

  /**
   * Complete an appointment.
   */
  complete(id) {
    return this.updateStatus(id, 'Completed');
  }

  /**
   * Get appointment statistics.
   */
  getStats() {
    return this.db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'Scheduled' THEN 1 ELSE 0 END) as scheduled,
        SUM(CASE WHEN status = 'Confirmed' THEN 1 ELSE 0 END) as confirmed,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled,
        SUM(CASE WHEN status = 'No-show' THEN 1 ELSE 0 END) as no_show
      FROM appointments
    `).get();
  }

  _mapInput(data) {
    return {
      patient_id: data.patientId || data.patient_id,
      appointment_type: data.appointmentType || data.appointment_type || 'Cleaning',
      status: data.status || 'Scheduled',
      scheduled_date: data.scheduledDate || data.scheduled_date,
      duration_minutes: data.durationMinutes || data.duration_minutes || 60,
      provider: data.provider || null,
      notes: data.notes || ''
    };
  }
}

module.exports = { AppointmentModule };
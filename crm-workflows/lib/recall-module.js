/**
 * DentOS CRM — Recall/Recare Module
 *
 * Automates 6-month (customizable interval) recall/recare workflows.
 * Tracks due dates, notification cadence (30d → 14d → 7d before due),
 * and status transitions.
 *
 * Workflow:
 *   Pending → Reminded_30d → Reminded_14d → Reminded_7d → Booked → Completed
 *                                                              ↓
 *                                                          Overdue (if past due date)
 */

class RecallModule {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a recall record for a patient.
   * Automatically calculates recall_due_date = last_visit_date + interval.
   */
  create(data) {
    const lastVisit = data.lastVisitDate || data.last_visit_date;
    const interval = data.recallIntervalDays || data.recall_interval_days || 180;
    const dueDate = this._offsetDate(lastVisit, interval);

    const stmt = this.db.prepare(`
      INSERT INTO recalls 
        (patient_id, last_visit_date, recall_interval_days, recall_due_date, recall_status)
      VALUES 
        (@patient_id, @last_visit_date, @recall_interval_days, @recall_due_date, @recall_status)
    `);
    const result = stmt.run({
      patient_id: data.patientId || data.patient_id,
      last_visit_date: lastVisit,
      recall_interval_days: interval,
      recall_due_date: dueDate,
      recall_status: 'Pending'
    });
    return this.findById(result.lastInsertRowid);
  }

  /**
   * Find recall by ID.
   */
  findById(id) {
    return this.db.prepare('SELECT * FROM recalls WHERE id = ?').get(id) || null;
  }

  /**
   * Get active recall for a patient (most recent).
   */
  getByPatient(patientId) {
    return this.db.prepare(
      'SELECT * FROM recalls WHERE patient_id = ? ORDER BY created_at DESC LIMIT 1'
    ).get(patientId) || null;
  }

  /**
   * List all recall records (with patient info).
   */
  listAll() {
    return this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone, p.last_visit_date
      FROM recalls r
      JOIN patients p ON r.patient_id = p.id
      WHERE p.status = 'Active'
      ORDER BY r.recall_due_date ASC
    `).all();
  }

  /**
   * List recalls due within a date range (default: next 30 days).
   */
  listDueSoon(daysAhead = 30) {
    const today = new Date().toISOString().split('T')[0];
    const end = this._offsetDate(today, daysAhead);
    return this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone, p.last_visit_date
      FROM recalls r
      JOIN patients p ON r.patient_id = p.id
      WHERE r.recall_due_date BETWEEN ? AND ?
        AND r.recall_status IN ('Pending', 'Reminded_30d', 'Reminded_14d', 'Reminded_7d')
        AND p.status = 'Active'
      ORDER BY r.recall_due_date ASC
    `).all(today, end);
  }

  /**
   * List recalls that are overdue (due date has passed, not booked/completed).
   */
  listOverdue() {
    const today = new Date().toISOString().split('T')[0];
    return this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone, p.last_visit_date
      FROM recalls r
      JOIN patients p ON r.patient_id = p.id
      WHERE r.recall_due_date < ?
        AND r.recall_status NOT IN ('Booked', 'Completed')
        AND p.status = 'Active'
      ORDER BY r.recall_due_date ASC
    `).all(today);
  }

  /**
   * List recalls needing a notification at the current stage.
   *
   * Notification cadence:
   *   - 30 days before due → send "Reminded_30d"
   *   - 14 days before due → send "Reminded_14d" (if no booking yet)
   *   - 7 days before due  → send "Reminded_7d" (if no booking yet)
   */
  listNeedingNotification() {
    const today = new Date().toISOString().split('T')[0];
    const in30d = this._offsetDate(today, 30);
    const in14d = this._offsetDate(today, 14);
    const in7d = this._offsetDate(today, 7);

    const results = [];

    // 30-day notification: status=Pending, due in 30 (±1 day)
    const due30 = this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone, p.last_visit_date
      FROM recalls r
      JOIN patients p ON r.patient_id = p.id
      WHERE r.recall_due_date = ? 
        AND r.recall_status = 'Pending'
        AND p.status = 'Active'
    `).all(in30d);
    results.push(...due30.map(r => ({ ...r, notificationType: '30_day' })));

    // 14-day notification: status=Reminded_30d, due in 14 (±1 day)
    const due14 = this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone, p.last_visit_date
      FROM recalls r
      JOIN patients p ON r.patient_id = p.id
      WHERE r.recall_due_date = ? 
        AND r.recall_status = 'Reminded_30d'
        AND p.status = 'Active'
    `).all(in14d);
    results.push(...due14.map(r => ({ ...r, notificationType: '14_day' })));

    // 7-day notification: status=Reminded_14d, due in 7 (±1 day)
    const due7 = this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone, p.last_visit_date
      FROM recalls r
      JOIN patients p ON r.patient_id = p.id
      WHERE r.recall_due_date = ? 
        AND r.recall_status = 'Reminded_14d'
        AND p.status = 'Active'
    `).all(in7d);
    results.push(...due7.map(r => ({ ...r, notificationType: '7_day' })));

    return results;
  }

  /**
   * Advance recall status on notification.
   */
  advanceAfterNotification(id, notificationType) {
    const statusMap = {
      '30_day': 'Reminded_30d',
      '14_day': 'Reminded_14d',
      '7_day': 'Reminded_7d'
    };
    const newStatus = statusMap[notificationType] || 'Reminded_7d';
    this.db.prepare(`
      UPDATE recalls SET 
        recall_status = ?,
        notification_count = notification_count + 1,
        last_notified_at = datetime('now'),
        updated_at = datetime('now')
      WHERE id = ?
    `).run(newStatus, id);
  }

  /**
   * Mark recall as booked (patient scheduled an appointment).
   */
  markBooked(id) {
    this.db.prepare("UPDATE recalls SET recall_status = 'Booked', updated_at = datetime('now') WHERE id = ?").run(id);
    return this.findById(id);
  }

  /**
   * Mark recall as completed (patient came in for visit).
   * Creates a new recall cycle for the next interval.
   */
  markCompleted(id, visitDate) {
    const recall = this.findById(id);
    if (!recall) return null;

    // Close current recall
    this.db.prepare("UPDATE recalls SET recall_status = 'Completed', updated_at = datetime('now') WHERE id = ?").run(id);

    // Create next recall cycle
    const nextVisit = visitDate || new Date().toISOString().split('T')[0];
    return this.create({
      patientId: recall.patient_id,
      lastVisitDate: nextVisit,
      recallIntervalDays: recall.recall_interval_days
    });
  }

  /**
   * Get recall statistics.
   */
  getStats() {
    return this.db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN recall_status = 'Pending' THEN 1 ELSE 0 END) as pending,
        SUM(CASE WHEN recall_status IN ('Reminded_30d', 'Reminded_14d', 'Reminded_7d') THEN 1 ELSE 0 END) as reminded,
        SUM(CASE WHEN recall_status = 'Booked' THEN 1 ELSE 0 END) as booked,
        SUM(CASE WHEN recall_status = 'Completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN recall_status = 'Overdue' THEN 1 ELSE 0 END) as overdue
      FROM recalls
      WHERE recall_status != 'Completed'
    `).get();
  }

  _offsetDate(dateStr, days) {
    const d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  }
}

module.exports = { RecallModule };
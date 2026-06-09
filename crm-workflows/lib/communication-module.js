/**
 * DentOS CRM — Communication Module
 *
 * Handles logging and rendering of outbound communications.
 * Integrates with marketing-assets templates for email/SMS content.
 * Provides a clean audit trail of all patient communications.
 */

class CommunicationModule {
  constructor(db) {
    this.db = db;
  }

  /**
   * Log a sent communication.
   */
  log(data) {
    const stmt = this.db.prepare(`
      INSERT INTO communication_log 
        (patient_id, related_type, related_id, channel, template_name, subject, body, sent_at, delivered)
      VALUES 
        (@patient_id, @related_type, @related_id, @channel, @template_name, @subject, @body, @sent_at, @delivered)
    `);
    const result = stmt.run({
      patient_id: data.patientId || data.patient_id,
      related_type: data.relatedType || data.related_type || 'general',
      related_id: data.relatedId || data.related_id || null,
      channel: data.channel || 'email',
      template_name: data.templateName || data.template_name || null,
      subject: data.subject || null,
      body: data.body || null,
      sent_at: data.sentAt || data.sent_at || new Date().toISOString().replace('Z', ''),
      delivered: data.delivered || 0
    });
    return this.findById(result.lastInsertRowid);
  }

  /**
   * Find communication log entry by ID.
   */
  findById(id) {
    return this.db.prepare('SELECT * FROM communication_log WHERE id = ?').get(id) || null;
  }

  /**
   * List communications for a patient.
   */
  listByPatient(patientId, limit = 50) {
    return this.db.prepare(
      'SELECT * FROM communication_log WHERE patient_id = ? ORDER BY sent_at DESC LIMIT ?'
    ).all(patientId, limit);
  }

  /**
   * List communications for a related entity (appointment, recall, etc.).
   */
  listByRelated(relatedType, relatedId) {
    return this.db.prepare(
      'SELECT * FROM communication_log WHERE related_type = ? AND related_id = ? ORDER BY sent_at DESC'
    ).all(relatedType, relatedId);
  }

  /**
   * List recent communications (for dashboard).
   */
  listRecent(limit = 20) {
    return this.db.prepare(`
      SELECT c.*, p.first_name, p.last_name
      FROM communication_log c
      JOIN patients p ON c.patient_id = p.id
      ORDER BY c.sent_at DESC
      LIMIT ?
    `).all(limit);
  }

  /**
   * Mark a communication as delivered.
   */
  markDelivered(id) {
    this.db.prepare("UPDATE communication_log SET delivered = 1 WHERE id = ?").run(id);
  }

  /**
   * Mark a communication as opened.
   */
  markOpened(id) {
    this.db.prepare("UPDATE communication_log SET opened = 1, delivered = 1 WHERE id = ?").run(id);
  }

  /**
   * Get delivery stats.
   */
  getStats() {
    return this.db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN channel = 'email' THEN 1 ELSE 0 END) as emails_sent,
        SUM(CASE WHEN channel = 'sms' THEN 1 ELSE 0 END) as sms_sent,
        SUM(CASE WHEN delivered = 1 THEN 1 ELSE 0 END) as delivered,
        SUM(CASE WHEN opened = 1 THEN 1 ELSE 0 END) as opened
      FROM communication_log
    `).get();
  }
}

module.exports = { CommunicationModule };
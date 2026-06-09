/**
 * DentOS CRM — Intake Module
 *
 * Manages patient intake forms collected via chatbot, web portal, or in-office tablet.
 * Stores structured form data as JSON and tracks completion status.
 */

class IntakeModule {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a new intake form submission.
   */
  create(data) {
    const stmt = this.db.prepare(`
      INSERT INTO intake_forms 
        (patient_id, form_type, form_data, completed, source)
      VALUES 
        (@patient_id, @form_type, @form_data, @completed, @source)
    `);
    const result = stmt.run({
      patient_id: data.patientId || data.patient_id,
      form_type: data.formType || data.form_type || 'new-patient',
      form_data: typeof data.formData === 'object' 
        ? JSON.stringify(data.formData) 
        : (data.formData || data.form_data || '{}'),
      completed: data.completed ? 1 : 0,
      source: data.source || 'web-portal'
    });

    // If completed, mark patient intake as complete
    if (data.completed) {
      this.db.prepare("UPDATE patients SET intake_completed = 1, updated_at = datetime('now') WHERE id = ?")
        .run(data.patientId || data.patient_id);
    }

    return this.findById(result.lastInsertRowid);
  }

  /**
   * Find intake form by ID.
   */
  findById(id) {
    const record = this.db.prepare('SELECT * FROM intake_forms WHERE id = ?').get(id);
    if (record) {
      try { record.form_data = JSON.parse(record.form_data); } catch(e) {}
    }
    return record || null;
  }

  /**
   * List intake forms for a patient.
   */
  listByPatient(patientId) {
    const records = this.db.prepare(
      'SELECT * FROM intake_forms WHERE patient_id = ? ORDER BY created_at DESC'
    ).all(patientId);
    return records.map(r => {
      try { r.form_data = JSON.parse(r.form_data); } catch(e) {}
      return r;
    });
  }

  /**
   * Get the most recent intake form for a patient.
   */
  getLatestByPatient(patientId) {
    const record = this.db.prepare(
      'SELECT * FROM intake_forms WHERE patient_id = ? ORDER BY created_at DESC LIMIT 1'
    ).get(patientId);
    if (record) {
      try { record.form_data = JSON.parse(record.form_data); } catch(e) {}
    }
    return record || null;
  }

  /**
   * List incomplete intake forms.
   */
  listIncomplete() {
    const records = this.db.prepare(`
      SELECT f.*, p.first_name, p.last_name, p.email, p.phone
      FROM intake_forms f
      JOIN patients p ON f.patient_id = p.id
      WHERE f.completed = 0
      ORDER BY f.created_at DESC
    `).all();
    return records.map(r => {
      try { r.form_data = JSON.parse(r.form_data); } catch(e) {}
      return r;
    });
  }

  /**
   * Mark intake form as completed.
   */
  markCompleted(id) {
    const form = this.findById(id);
    if (!form) return null;

    this.db.prepare("UPDATE intake_forms SET completed = 1 WHERE id = ?").run(id);
    this.db.prepare("UPDATE patients SET intake_completed = 1, updated_at = datetime('now') WHERE id = ?")
      .run(form.patient_id);

    return this.findById(id);
  }

  /**
   * Get intake statistics.
   */
  getStats() {
    return this.db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END) as incomplete,
        SUM(CASE WHEN source = 'chatbot' THEN 1 ELSE 0 END) as from_chatbot,
        SUM(CASE WHEN source = 'web-portal' THEN 1 ELSE 0 END) as from_web,
        SUM(CASE WHEN source = 'in-office-tablet' THEN 1 ELSE 0 END) as from_tablet
      FROM intake_forms
    `).get();
  }
}

module.exports = { IntakeModule };
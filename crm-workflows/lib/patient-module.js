/**
 * DentOS CRM — Patient Module
 *
 * CRUD operations for patient records.
 * Also handles patient search and status transitions.
 */

class PatientModule {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a new patient record.
   * @param {Object} data
   * @returns {Object} The created patient record
   */
  create(data) {
    const stmt = this.db.prepare(`
      INSERT INTO patients 
        (first_name, last_name, email, phone, date_of_birth, 
         address_line1, address_city, address_state, address_zip,
         referral_source, referred_by, notes)
      VALUES 
        (@first_name, @last_name, @email, @phone, @date_of_birth,
         @address_line1, @address_city, @address_state, @address_zip,
         @referral_source, @referred_by, @notes)
    `);
    const result = stmt.run(this._mapInput(data));
    return this.findById(result.lastInsertRowid);
  }

  /**
   * Find a patient by ID.
   */
  findById(id) {
    return this.db.prepare('SELECT * FROM patients WHERE id = ?').get(id) || null;
  }

  /**
   * Find a patient by email.
   */
  findByEmail(email) {
    return this.db.prepare('SELECT * FROM patients WHERE email = ?').get(email) || null;
  }

  /**
   * Find a patient by phone number (digits only match).
   */
  findByPhone(phone) {
    const digits = phone.replace(/\D/g, '');
    return this.db.prepare(
      "SELECT * FROM patients WHERE replace(replace(replace(replace(phone,' ',''),'-',''),'(',''),')','') = ?"
    ).get(digits) || null;
  }

  /**
   * Search patients by name, email, or phone.
   */
  search(query) {
    const like = `%${query}%`;
    return this.db.prepare(`
      SELECT * FROM patients 
      WHERE first_name LIKE ? OR last_name LIKE ? OR email LIKE ? OR phone LIKE ?
      ORDER BY last_name ASC, first_name ASC
    `).all(like, like, like, like);
  }

  /**
   * List all active patients.
   */
  listActive() {
    return this.db.prepare(
      "SELECT * FROM patients WHERE status = 'Active' ORDER BY last_name ASC"
    ).all();
  }

  /**
   * List patients who have intake incomplete.
   */
  listPendingIntake() {
    return this.db.prepare(
      "SELECT * FROM patients WHERE intake_completed = 0 AND status = 'Active'"
    ).all();
  }

  /**
   * Update patient record.
   */
  update(id, data) {
    const fields = [];
    const params = { id };

    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        const col = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        fields.push(`${col} = @${key}`);
        params[key] = value;
      }
    }

    if (fields.length === 0) return this.findById(id);

    fields.push("updated_at = datetime('now')");
    this.db.prepare(`UPDATE patients SET ${fields.join(', ')} WHERE id = @id`).run(params);
    return this.findById(id);
  }

  /**
   * Archive (soft-delete) a patient.
   */
  archive(id) {
    this.db.prepare("UPDATE patients SET status = 'Archived', updated_at = datetime('now') WHERE id = ?").run(id);
    return this.findById(id);
  }

  /**
   * Record a visit for a patient (updates last_visit_date and intake flag).
   */
  recordVisit(id, visitDate) {
    this.db.prepare(`
      UPDATE patients SET 
        last_visit_date = ?,
        intake_completed = 1,
        updated_at = datetime('now')
      WHERE id = ?
    `).run(visitDate || new Date().toISOString().split('T')[0], id);
    return this.findById(id);
  }

  /**
   * Set the next appointment date for a patient.
   */
  setNextAppointment(id, apptDate) {
    this.db.prepare("UPDATE patients SET next_appt_date = ?, updated_at = datetime('now') WHERE id = ?")
      .run(apptDate, id);
    return this.findById(id);
  }

  /**
   * Get patient count by status.
   */
  getStats() {
    return this.db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'Active' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 'Inactive' THEN 1 ELSE 0 END) as inactive,
        SUM(CASE WHEN intake_completed = 0 AND status = 'Active' THEN 1 ELSE 0 END) as pending_intake
      FROM patients
    `).get();
  }

  // Map camelCase input to snake_case DB columns
  _mapInput(data) {
    return {
      first_name: data.firstName || data.first_name || '',
      last_name: data.lastName || data.last_name || '',
      email: data.email || null,
      phone: data.phone || null,
      date_of_birth: data.dateOfBirth || data.date_of_birth || null,
      address_line1: data.addressLine1 || data.address_line1 || null,
      address_city: data.addressCity || data.address_city || null,
      address_state: data.addressState || data.address_state || null,
      address_zip: data.addressZip || data.address_zip || null,
      referral_source: data.referralSource || data.referral_source || null,
      referred_by: data.referredBy || data.referred_by || null,
      notes: data.notes || ''
    };
  }
}

module.exports = { PatientModule };
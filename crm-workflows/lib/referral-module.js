/**
 * DentOS CRM — Referral Module
 *
 * Tracks patient referrals: who referred them, source, status,
 * and reward tracking for referral incentive programs.
 */

class ReferralModule {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a referral record.
   */
  create(data) {
    const stmt = this.db.prepare(`
      INSERT INTO referrals 
        (patient_id, referred_by_name, referred_by_email, referral_source, referral_date, notes)
      VALUES 
        (@patient_id, @referred_by_name, @referred_by_email, @referral_source, @referral_date, @notes)
    `);
    const result = stmt.run(this._mapInput(data));
    return this.findById(result.lastInsertRowid);
  }

  /**
   * Find referral by ID.
   */
  findById(id) {
    return this.db.prepare('SELECT * FROM referrals WHERE id = ?').get(id) || null;
  }

  /**
   * List referrals for a patient.
   */
  listByPatient(patientId) {
    return this.db.prepare(
      'SELECT * FROM referrals WHERE patient_id = ? ORDER BY referral_date DESC'
    ).all(patientId);
  }

  /**
   * List all referrals (with patient info).
   */
  listAll() {
    return this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone
      FROM referrals r
      JOIN patients p ON r.patient_id = p.id
      ORDER BY r.referral_date DESC
    `).all();
  }

  /**
   * List referrals by source.
   */
  listBySource(source) {
    return this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone
      FROM referrals r
      JOIN patients p ON r.patient_id = p.id
      WHERE r.referral_source = ?
      ORDER BY r.referral_date DESC
    `).all(source);
  }

  /**
   * List referrals by status.
   */
  listByStatus(status) {
    return this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone
      FROM referrals r
      JOIN patients p ON r.patient_id = p.id
      WHERE r.status = ?
      ORDER BY r.referral_date DESC
    `).all(status);
  }

  /**
   * List active referrals (New, Contacted, Converted).
   */
  listActive() {
    return this.db.prepare(`
      SELECT r.*, p.first_name, p.last_name, p.email, p.phone
      FROM referrals r
      JOIN patients p ON r.patient_id = p.id
      WHERE r.status IN ('New', 'Contacted', 'Converted')
      ORDER BY r.referral_date DESC
    `).all();
  }

  /**
   * Update referral status.
   */
  updateStatus(id, status, rewardNote) {
    if (rewardNote) {
      this.db.prepare(`
        UPDATE referrals SET status = ?, reward_note = ?, updated_at = datetime('now') WHERE id = ?
      `).run(status, rewardNote, id);
    } else {
      this.db.prepare("UPDATE referrals SET status = ?, updated_at = datetime('now') WHERE id = ?")
        .run(status, id);
    }
    return this.findById(id);
  }

  /**
   * Get referral stats by source.
   */
  getStatsBySource() {
    return this.db.prepare(`
      SELECT referral_source, COUNT(*) as count
      FROM referrals
      GROUP BY referral_source
      ORDER BY count DESC
    `).all();
  }

  /**
   * Get overall referral stats.
   */
  getStats() {
    return this.db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'New' THEN 1 ELSE 0 END) as new,
        SUM(CASE WHEN status = 'Contacted' THEN 1 ELSE 0 END) as contacted,
        SUM(CASE WHEN status = 'Converted' THEN 1 ELSE 0 END) as converted,
        SUM(CASE WHEN status = 'Reward_sent' THEN 1 ELSE 0 END) as reward_sent,
        SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END) as closed
      FROM referrals
    `).get();
  }

  _mapInput(data) {
    return {
      patient_id: data.patientId || data.patient_id,
      referred_by_name: data.referredByName || data.referred_by_name || null,
      referred_by_email: data.referredByEmail || data.referred_by_email || null,
      referral_source: data.referralSource || data.referral_source || null,
      referral_date: data.referralDate || data.referral_date || new Date().toISOString().split('T')[0],
      notes: data.notes || ''
    };
  }
}

module.exports = { ReferralModule };
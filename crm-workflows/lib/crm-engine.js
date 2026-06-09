/**
 * DentOS CRM Core Engine
 *
 * Lightweight, extensible CRM engine for independent dental practices.
 * Provides patient management, appointment scheduling, recall/recare automation,
 * referral tracking, and communication logging.
 *
 * Integrates with:
 *   - DentOS Chatbot (patient intake, appointment booking)
 *   - DentOS Marketing Assets (email/SMS templates)
 *   - DentOS Web Templates (CRM dashboard UI)
 *
 * Usage:
 *   const CRM = require('./lib/crm-engine');
 *   const crm = new CRM({ dbPath: './dentos-crm.db' });
 *   await crm.initialize();
 *   const patient = await crm.patients.create({ firstName: 'Jane', lastName: 'Doe', ... });
 */

const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class CRMEngine {
  /**
   * @param {Object} options
   * @param {string} options.dbPath - Path to SQLite database file
   * @param {boolean} options.autoMigrate - Run schema migration on init (default: true)
   * @param {Object} options.channels - Channel providers: { email, sms }
   */
  constructor(options = {}) {
    this.options = Object.assign({
      dbPath: path.join(process.cwd(), 'dentos-crm.db'),
      autoMigrate: true,
      channels: { email: null, sms: null }
    }, options);

    this.db = null;
    this.patients = null;
    this.appointments = null;
    this.recalls = null;
    this.referrals = null;
    this.intake = null;
    this.communication = null;

    // Bind sub-modules
    this._initModules();
  }

  /**
   * Initialize the database and run migrations
   */
  async initialize() {
    const dir = path.dirname(this.options.dbPath);
    if (dir && !fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new Database(this.options.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');

    if (this.options.autoMigrate) {
      await this._runMigrations();
    }

    // Pass db to sub-modules
    this._wireModules();

    return this;
  }

  /**
   * Close the database connection
   */
  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  // ──────────────────────────────────────────────
  //  Private Helpers
  // ──────────────────────────────────────────────

  _initModules() {
    const { PatientModule } = require('./patient-module');
    const { AppointmentModule } = require('./appointment-module');
    const { RecallModule } = require('./recall-module');
    const { ReferralModule } = require('./referral-module');
    const { IntakeModule } = require('./intake-module');
    const { CommunicationModule } = require('./communication-module');
    const { WorkflowEngine } = require('./workflow-engine');

    this.PatientModule = PatientModule;
    this.AppointmentModule = AppointmentModule;
    this.RecallModule = RecallModule;
    this.ReferralModule = ReferralModule;
    this.IntakeModule = IntakeModule;
    this.CommunicationModule = CommunicationModule;
    this.WorkflowEngine = WorkflowEngine;
  }

  _wireModules() {
    this.patients = new this.PatientModule(this.db);
    this.appointments = new this.AppointmentModule(this.db);
    this.recalls = new this.RecallModule(this.db);
    this.referrals = new this.ReferralModule(this.db);
    this.intake = new this.IntakeModule(this.db);
    this.communication = new this.CommunicationModule(this.db);
    this.workflows = new this.WorkflowEngine(this.db, {
      patients: this.patients,
      appointments: this.appointments,
      recalls: this.recalls,
      referrals: this.referrals,
      intake: this.intake,
      communication: this.communication,
      channels: this.options.channels
    });
  }

  _runMigrations() {
    const schemaPath = path.join(__dirname, '..', 'schemas', 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schema = fs.readFileSync(schemaPath, 'utf-8');
      this.db.exec(schema);
    }
    return Promise.resolve();
  }

  /**
   * Get today's date as ISO string (YYYY-MM-DD)
   */
  static today() {
    return new Date().toISOString().split('T')[0];
  }

  /**
   * Calculate a date offset by N days from a given date
   */
  static offsetDate(dateStr, days) {
    const d = new Date(dateStr);
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  }

  /**
   * Format now as ISO timestamp
   */
  static now() {
    return new Date().toISOString().replace('Z', '');
  }

  /**
   * Sanitize phone number to digits only
   */
  static sanitizePhone(phone) {
    return phone.replace(/\D/g, '');
  }
}

module.exports = CRMEngine;
module.exports.CRMEngine = CRMEngine;
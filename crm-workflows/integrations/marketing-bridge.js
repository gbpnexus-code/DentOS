/**
 * DentOS CRM — Marketing Assets Integration
 *
 * Bridges the CRM Workflow Engine with the marketing-assets email templates.
 * Loads HTML email templates from /home/team/shared/marketing-assets/email-templates/
 * and renders them with patient data using simple variable substitution.
 *
 * Integration with marketing-assets:
 *   Templates are expected at: /home/team/shared/marketing-assets/email-templates/
 *   File naming: {slug}.html  (e.g., "02-appointment-reminder.html")
 *
 * Mapping:
 *   CRM Template Name          → Marketing Asset File
 *   ───────────────────────────────────────────────────
 *   new-patient-welcome        → 01-new-patient-welcome.html
 *   appointment-reminder       → 02-appointment-reminder.html
 *   seasonal-promo             → 03-seasonal-promo.html
 *   review-request             → 04-review-request.html
 *   recare-checkup-reminder    → 05-recare-checkup-reminder.html
 *   recare-overdue             → 05-recare-checkup-reminder.html
 *   referral-thanks            → (custom, can create)
 *   incomplete-intake          → (custom, can create)
 */

const fs = require('fs');
const path = require('path');

class MarketingAssetsBridge {
  /**
   * @param {string} templatesDir - Path to email-template directory
   */
  constructor(templatesDir = null) {
    this.templatesDir = templatesDir || path.join(__dirname, '..', '..', 'marketing-assets', 'email-templates');
    this.templateCache = {};
    this._loadTemplates();
  }

  /**
   * Load all HTML templates from the marketing-assets directory.
   */
  _loadTemplates() {
    if (!fs.existsSync(this.templatesDir)) {
      console.warn(`[MarketingAssetsBridge] Templates directory not found: ${this.templatesDir}`);
      return;
    }

    const files = fs.readdirSync(this.templatesDir).filter(f => f.endsWith('.html'));
    for (const file of files) {
      const content = fs.readFileSync(path.join(this.templatesDir, file), 'utf-8');
      // Map file slug to template name
      const slug = file.replace(/^\d+-/, '').replace('.html', '');
      // Store by various lookup keys
      const keys = this._resolveTemplateKeys(slug);
      for (const key of keys) {
        this.templateCache[key] = content;
      }
    }

    console.log(`[MarketingAssetsBridge] Loaded ${Object.keys(this.templateCache).length} template variants from ${files.length} files`);
  }

  /**
   * Map a file slug to CRM template names.
   */
  _resolveTemplateKeys(slug) {
    const map = {
      'new-patient-welcome': ['new-patient-welcome'],
      'appointment-reminder': ['appointment-reminder'],
      'seasonal-promo': ['seasonal-promo'],
      'review-request': ['review-request'],
      'recare-checkup-reminder': ['recare-checkup-reminder', 'recare-overdue']
    };

    // Try exact match first
    if (map[slug]) return map[slug];

    // Try partial match
    const found = Object.entries(map).find(([key]) => slug.includes(key));
    if (found) return found[1];

    return [slug];
  }

  /**
   * Render a marketing template with patient data.
   * Falls back to default email renderer if template not found.
   *
   * @param {string} templateName - CRM template name
   * @param {Object} data - { patient, appointment, recall, ... }
   * @returns {Object} { subject, body (HTML string) }
   */
  render(templateName, data) {
    const template = this.templateCache[templateName];

    if (!template) {
      return null; // Caller should fall back to default renderer
    }

    // Build subject from template name
    const subject = this._generateSubject(templateName, data);

    // Render variables in template HTML
    const body = this._renderTemplate(template, data);

    return { subject, body };
  }

  /**
   * List available templates.
   */
  listTemplates() {
    return Object.keys(this.templateCache);
  }

  /**
   * Reload templates from disk (call after marketing-assets updates).
   */
  reload() {
    this.templateCache = {};
    this._loadTemplates();
  }

  _generateSubject(templateName, data) {
    const subjects = {
      'new-patient-welcome': `Welcome to Your Dental Practice, ${data.patient?.first_name || 'Patient'}!`,
      'appointment-reminder': `Reminder: Your Dental Appointment in ${data.hoursBefore || ''} Hours`,
      'seasonal-promo': '🌟 Seasonal Offer from Your Dental Practice',
      'review-request': `How Was Your Visit, ${data.patient?.first_name || 'Patient'}?`,
      'recare-checkup-reminder': 'Time for Your 6-Month Dental Checkup!',
      'recare-overdue': `Your Dental Checkup is Overdue, ${data.patient?.first_name || 'Patient'}!`,
      'referral-thanks': 'Thank You for Your Referral!',
      'incomplete-intake': 'Complete Your Patient Intake Form'
    };
    return subjects[templateName] || 'Message from Your Dental Practice';
  }

  _renderTemplate(template, data) {
    // Replace {{key}} and {{obj.key}} patterns
    return template.replace(/\{\{([^}]+)\}\}/g, (match, expr) => {
      const trimmed = expr.trim();
      const keys = trimmed.split('.');
      let value = data;
      for (const key of keys) {
        if (value && typeof value === 'object') {
          value = value[key];
        } else {
          return match;
        }
      }
      return value !== undefined && value !== null ? String(value) : match;
    });
  }
}

module.exports = { MarketingAssetsBridge };
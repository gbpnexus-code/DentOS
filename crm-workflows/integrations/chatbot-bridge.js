/**
 * DentOS CRM — Chatbot Integration Bridge
 *
 * This module connects the DentOS Chatbot's data collection to the CRM Workflow Engine.
 * It implements the API endpoints that the chatbot's handleBookingInput and
 * handleIntakeInput functions can call to store data in the CRM.
 *
 * Integration with chatbot.js:
 *   In chatbot.js, the functions handleBookingInput() and handleIntakeInput()
 *   currently log to console. Replace the console.log calls with:
 *
 *   fetch('/api/crm/chatbot/intake', {
 *     method: 'POST',
 *     headers: { 'Content-Type': 'application/json' },
 *     body: JSON.stringify(chatbotData)
 *   });
 *
 * Where chatbotData is the collected patient information.
 */

const http = require('http');
const { CRMEngine } = require('../lib/crm-engine');

class ChatbotIntegrationAPI {
  /**
   * @param {CRMEngine} crm - An initialized CRMEngine instance
   * @param {number} port - HTTP server port (default: 3100)
   */
  constructor(crm, port = 3100) {
    this.crm = crm;
    this.port = port;
    this.server = null;
  }

  /**
   * Start the HTTP API server.
   * Endpoints:
   *   POST /api/crm/chatbot/intake  — Process chatbot intake data
   *   POST /api/crm/chatbot/booking — Process chatbot appointment booking
   *   GET  /api/crm/chatbot/status  — Health check
   */
  start() {
    this.server = http.createServer((req, res) => {
      // CORS headers for chatbot cross-origin requests
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const url = new URL(req.url, `http://localhost:${this.port}`);

      // Route: POST /api/crm/chatbot/intake
      if (req.method === 'POST' && url.pathname === '/api/crm/chatbot/intake') {
        this._handleIntake(req, res);
        return;
      }

      // Route: POST /api/crm/chatbot/booking
      if (req.method === 'POST' && url.pathname === '/api/crm/chatbot/booking') {
        this._handleBooking(req, res);
        return;
      }

      // Route: GET /api/crm/chatbot/status
      if (req.method === 'GET' && url.pathname === '/api/crm/chatbot/status') {
        this._jsonResponse(res, 200, {
          status: 'ok',
          version: '1.0.0',
          uptime: process.uptime()
        });
        return;
      }

      // 404
      this._jsonResponse(res, 404, { error: 'Not found' });
    });

    this.server.listen(this.port, '0.0.0.0', () => {
      console.log(`[DentOS CRM] Chatbot Integration API running on port ${this.port}`);
    });
  }

  /**
   * Stop the server.
   */
  stop() {
    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }

  // Handle chatbot intake form submission
  _handleIntake(req, res) {
    this._parseBody(req, (err, body) => {
      if (err) {
        this._jsonResponse(res, 400, { error: 'Invalid JSON' });
        return;
      }

      try {
        const result = this.crm.workflows.processChatbotIntake(body);

        // Also create a recall record for new patients
        if (result.patient && result.appointment) {
          this.crm.recalls.create({
            patientId: result.patient.id,
            lastVisitDate: result.appointment.scheduled_date.split('T')[0],
            recallIntervalDays: 180
          });
        }

        this._jsonResponse(res, 201, {
          success: true,
          patientId: result.patient?.id,
          appointmentId: result.appointment?.id,
          intakeFormId: result.intakeForm?.id,
          message: 'Patient intake processed successfully'
        });
      } catch (error) {
        console.error('[DentOS CRM] Intake processing error:', error);
        this._jsonResponse(res, 500, { error: 'Internal server error' });
      }
    });
  }

  // Handle chatbot appointment booking (simpler path for existing patients)
  _handleBooking(req, res) {
    this._parseBody(req, (err, body) => {
      if (err) {
        this._jsonResponse(res, 400, { error: 'Invalid JSON' });
        return;
      }

      try {
        const { patients, appointments } = this.crm;

        // Find patient by email or phone
        let patient = null;
        if (body.email) patient = patients.findByEmail(body.email);
        if (!patient && body.phone) patient = patients.findByPhone(body.phone);

        if (!patient) {
          this._jsonResponse(res, 404, {
            error: 'Patient not found. Use /intake for new patients.',
            action: 'redirect_to_intake'
          });
          return;
        }

        // Create appointment
        const apptDate = body.preferredDate || body.preferred_date;
        const apptTime = body.preferredTime || body.preferred_time || '09:00';
        const appointment = appointments.create({
          patientId: patient.id,
          appointmentType: body.appointmentType || body.appointment_type || 'Cleaning',
          scheduledDate: `${apptDate}T${apptTime}:00`,
          durationMinutes: 60,
          notes: body.notes || 'Booked via chatbot'
        });

        patients.setNextAppointment(patient.id, apptDate);

        this._jsonResponse(res, 201, {
          success: true,
          patientId: patient.id,
          appointmentId: appointment.id,
          message: 'Appointment booked successfully'
        });
      } catch (error) {
        console.error('[DentOS CRM] Booking error:', error);
        this._jsonResponse(res, 500, { error: 'Internal server error' });
      }
    });
  }

  _parseBody(req, callback) {
    let data = '';
    req.on('data', chunk => { data += chunk; });
    req.on('end', () => {
      try {
        callback(null, JSON.parse(data));
      } catch (e) {
        callback(e);
      }
    });
  }

  _jsonResponse(res, statusCode, data) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data, null, 2));
  }
}

module.exports = { ChatbotIntegrationAPI };

/**
 * Chatbot Configuration Snippet
 * 
 * Add this to chatbot-config.js to enable CRM integration:
 * 
 * ```javascript
 * // In dentist s chatbotConfig:
 * crmApiUrl: 'http://localhost:3100/api/crm/chatbot',
 * 
 * // Then in chatbot.js, update handleBookingInput and handleIntakeInput:
 * async function handleBookingInput(data) {
 *   const response = await fetch(dentosChatbotConfig.crmApiUrl + '/booking', {
 *     method: 'POST',
 *     headers: { 'Content-Type': 'application/json' },
 *     body: JSON.stringify(data)
 *   });
 *   const result = await response.json();
 *   console.log('CRM booking result:', result);
 * }
 * 
 * async function handleIntakeInput(data) {
 *   const response = await fetch(dentosChatbotConfig.crmApiUrl + '/intake', {
 *     method: 'POST',
 *     headers: { 'Content-Type': 'application/json' },
 *     body: JSON.stringify(data)
 *   });
 *   const result = await response.json();
 *   console.log('CRM intake result:', result);
 * }
 * ```
 */
/**
 * DentOS CRM — Workflow Automation Module
 *
 * Entry point for the CRM workflow system.
 *
 * Usage:
 *   const CRMEngine = require('./index');
 *   const crm = new CRMEngine({ dbPath: './dentos-crm.db' });
 *   await crm.initialize();
 *
 *   // Run all automated workflows
 *   await crm.workflows.runAll();
 *
 *   // Start chatbot integration API server
 *   const api = new (require('./integrations/chatbot-bridge').ChatbotIntegrationAPI)(crm);
 *   api.start();
 */

const { CRMEngine } = require('./lib/crm-engine');
const { ChatbotIntegrationAPI } = require('./integrations/chatbot-bridge');
const { MarketingAssetsBridge } = require('./integrations/marketing-bridge');
const { WebTemplateAPI } = require('./integrations/web-template-bridge');

module.exports = {
  CRMEngine,
  ChatbotIntegrationAPI,
  MarketingAssetsBridge,
  WebTemplateAPI
};

// Also export individual modules for advanced use
module.exports.PatientModule = require('./lib/patient-module').PatientModule;
module.exports.AppointmentModule = require('./lib/appointment-module').AppointmentModule;
module.exports.RecallModule = require('./lib/recall-module').RecallModule;
module.exports.ReferralModule = require('./lib/referral-module').ReferralModule;
module.exports.IntakeModule = require('./lib/intake-module').IntakeModule;
module.exports.CommunicationModule = require('./lib/communication-module').CommunicationModule;
module.exports.WorkflowEngine = require('./lib/workflow-engine').WorkflowEngine;
/**
 * DentOS CRM — Cron Job Runner
 *
 * Run this on a schedule (cron) to process automated workflows.
 *
 * Usage:
 *   node scripts/run-workflows.js           # Run all workflows
 *   node scripts/run-workflows.js --recalls  # Run only recall notifications
 *   node scripts/run-workflows.js --reminders # Run only appointment reminders
 */

const path = require('path');
const { CRMEngine } = require('../lib/crm-engine');

const DB_PATH = process.env.DENTOS_CRM_DB_PATH || path.join(__dirname, '..', '..', 'dentos-crm.db');

async function main() {
  const args = process.argv.slice(2);
  const runRecalls = args.includes('--recalls') || args.length === 0;
  const runReminders = args.includes('--reminders') || args.length === 0;

  console.log(`[DentOS CRM Cron] ${new Date().toISOString()}`);
  console.log(`[DentOS CRM Cron] DB: ${DB_PATH}`);

  const crm = new CRMEngine({ dbPath: DB_PATH });
  await crm.initialize();

  if (runReminders) {
    console.log('[DentOS CRM Cron] Processing appointment reminders...');
    const r48h = await crm.workflows.processAppointmentReminders48h();
    const r24h = await crm.workflows.processAppointmentReminders24h();
    console.log(`[DentOS CRM Cron]  48h reminders: ${r48h.count} sent`);
    console.log(`[DentOS CRM Cron]  24h reminders: ${r24h.count} sent`);
  }

  if (runRecalls) {
    console.log('[DentOS CRM Cron] Processing recall notifications...');
    const recalls = await crm.workflows.processRecallNotifications();
    const overdue = await crm.workflows.processOverdueRecalls();
    console.log(`[DentOS CRM Cron]  Recall notifications: ${recalls.count} sent`);
    console.log(`[DentOS CRM Cron]  Overdue flagged: ${overdue.count}`);
  }

  const pendingIntake = await crm.workflows.processPendingIntake();
  console.log(`[DentOS CRM Cron]  Intake follow-ups: ${pendingIntake.count}`);

  crm.close();
  console.log('[DentOS CRM Cron] Done\n');
}

main().catch(err => {
  console.error('[DentOS CRM Cron] Error:', err);
  process.exit(1);
});
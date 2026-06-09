/**
 * DentOS CRM — Comprehensive Demo & Test Script
 *
 * Tests all CRM workflows end-to-end:
 *   1. Create patients
 *   2. Process chatbot intake
 *   3. Schedule appointments
 *   4. Send appointment reminders
 *   5. Create recall records
 *   6. Process recall notifications
 *   7. Track referrals
 *   8. Verify dashboard data
 */

const path = require('path');
const { CRMEngine } = require('../lib/crm-engine');

const DB_PATH = path.join(__dirname, '..', 'dentos-crm-test.db');

async function runDemo() {
  console.log('🚀 DentOS CRM — Demo & Test Suite\n');
  console.log(`📁 Database: ${DB_PATH}\n`);

  // 1. Initialize CRM
  const crm = new CRMEngine({ dbPath: DB_PATH, autoMigrate: true });
  await crm.initialize();
  console.log('✅ CRM Engine initialized');

  const { patients, appointments, recalls, referrals, intake } = crm;

  // 2. Create sample patients
  const patient1 = patients.create({
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane.doe@example.com',
    phone: '(555) 123-4567',
    dateOfBirth: '1985-06-15',
    referralSource: 'Google'
  });
  console.log(`✅ Patient created: ${patient1.first_name} ${patient1.last_name} (ID: ${patient1.id})`);

  const patient2 = patients.create({
    firstName: 'John',
    lastName: 'Smith',
    email: 'john.smith@example.com',
    phone: '(555) 987-6543',
    dateOfBirth: '1978-11-30',
    referralSource: 'Friend',
    referredBy: 'Jane Doe'
  });
  console.log(`✅ Patient created: ${patient2.first_name} ${patient2.last_name} (ID: ${patient2.id})`);

  const patient3 = patients.create({
    firstName: 'Emily',
    lastName: 'Johnson',
    email: 'emily.j@example.com',
    phone: '(555) 555-0001',
    dateOfBirth: '1992-03-22',
    referralSource: 'Facebook Ad'
  });
  console.log(`✅ Patient created: ${patient3.first_name} ${patient3.last_name} (ID: ${patient3.id})`);

  // 3. Test patient search
  const searchResults = patients.search('Jane');
  console.log(`✅ Patient search "Jane": ${searchResults.length} result(s)`);

  // 4. Create appointments
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const apptDate1 = tomorrow.toISOString().split('T')[0] + 'T09:00:00';

  const appt1 = appointments.create({
    patientId: patient1.id,
    appointmentType: 'Cleaning',
    scheduledDate: apptDate1,
    durationMinutes: 60,
    provider: 'Dr. Smith'
  });
  patients.setNextAppointment(patient1.id, apptDate1.split('T')[0]);
  console.log(`✅ Appointment created for ${patient1.first_name}: ${appt1.appointment_type} on ${appt1.scheduled_date}`);

  const dayAfterTomorrow = new Date();
  dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
  const apptDate2 = dayAfterTomorrow.toISOString().split('T')[0] + 'T10:30:00';

  const appt2 = appointments.create({
    patientId: patient2.id,
    appointmentType: 'Filling',
    scheduledDate: apptDate2,
    durationMinutes: 45,
    provider: 'Dr. Jones'
  });
  patients.setNextAppointment(patient2.id, apptDate2.split('T')[0]);
  console.log(`✅ Appointment created for ${patient2.first_name}: ${appt2.appointment_type} on ${appt2.scheduled_date}`);

  // 5. Test recall creation
  const recall1 = recalls.create({
    patientId: patient1.id,
    lastVisitDate: '2024-06-15',
    recallIntervalDays: 180
  });
  console.log(`✅ Recall created for ${patient1.first_name}: due ${recall1.recall_due_date}`);

  const recall2 = recalls.create({
    patientId: patient2.id,
    lastVisitDate: '2024-03-10',
    recallIntervalDays: 180
  });
  console.log(`✅ Recall created for ${patient2.first_name}: due ${recall2.recall_due_date}`);

  // 6. Test referral tracking
  const referral1 = referrals.create({
    patientId: patient2.id,
    referredByName: 'Jane Doe',
    referredByEmail: 'jane.doe@example.com',
    referralSource: 'Patient referral',
    referralDate: new Date().toISOString().split('T')[0]
  });
  console.log(`✅ Referral recorded: ${patient2.first_name} ${patient2.last_name} referred by ${referral1.referred_by_name}`);

  // 7. Test process referrals flow
  const processResult = crm.workflows.processReferral({
    patientId: patient2.id,
    referredByName: 'Sarah Wilson',
    referredByEmail: 'sarah.w@example.com',
    referralSource: 'Patient referral'
  });
  console.log(`✅ Referral processed via workflow: ID ${processResult.id}`);

  // 8. Test appointment reminders
  const reminder48h = await crm.workflows.processAppointmentReminders48h();
  console.log(`📧 48h reminders sent: ${reminder48h.count}`);

  const reminder24h = await crm.workflows.processAppointmentReminders24h();
  console.log(`📧 24h reminders sent: ${reminder24h.count}`);

  // 9. Test recall notifications
  console.log('📧 Checking for recall notifications...');
  const recallNotifs = await crm.workflows.processRecallNotifications();
  console.log(`📧 Recall notifications sent: ${recallNotifs.count}`);

  // 10. Test overdue recall processing
  const overdueResult = await crm.workflows.processOverdueRecalls();
  console.log(`📧 Overdue recalls flagged: ${overdueResult.count}`);

  // 11. Test intake form creation
  const form = intake.create({
    patientId: patient3.id,
    formType: 'new-patient',
    formData: {
      allergies: 'Penicillin',
      medications: 'None',
      reason: 'Regular checkup',
      insurance: 'Delta Dental'
    },
    completed: true,
    source: 'chatbot'
  });
  console.log(`✅ Intake form created for ${patient3.first_name}: type=${form.form_type}, source=${form.source}`);

  // 12. Test chatbot intake processing (simulates what the chatbot would POST)
  const chatbotData = {
    firstName: 'Mike',
    lastName: 'Brown',
    email: 'mike.brown@example.com',
    phone: '(555) 333-4444',
    preferredDate: dayAfterTomorrow.toISOString().split('T')[0],
    preferredTime: '14:00',
    appointmentType: 'Cleaning',
    notes: 'First visit, nervous patient'
  };
  const intakeResult = crm.workflows.processChatbotIntake(chatbotData);
  console.log(`✅ Chatbot intake processed: Patient ID ${intakeResult.patient.id}, Appt ID ${intakeResult.appointment?.id}`);

  // 13. Test appointment completion and recall cycle
  console.log('\n🔄 Testing recall lifecycle...');
  
  // Complete appointment for patient1
  appointments.complete(appt1.id);
  patients.recordVisit(patient1.id, apptDate1.split('T')[0]);
  console.log(`✅ Appointment ${appt1.id} completed for ${patient1.first_name}`);

  // Mark recall as completed and create new cycle
  const newRecall = recalls.markCompleted(recall1.id, apptDate1.split('T')[0]);
  console.log(`✅ Recall ${recall1.id} completed, new recall cycle created: due ${newRecall.recall_due_date}`);

  // 14. Verify recall queue
  const dueSoon = recalls.listDueSoon(60);
  console.log(`📋 Recalls due within 60 days: ${dueSoon.length}`);

  const allRecalls = recalls.listAll();
  console.log(`📋 Total recalls in system: ${allRecalls.length}`);

  // 15. Get dashboard summary
  console.log('\n📊 Dashboard Summary:');
  const dashboard = crm.workflows.modules 
    ? null 
    : null;

  // Use the modules directly
  console.log(`   Patients: ${patients.getStats().total} total, ${patients.getStats().active} active, ${patients.getStats().pending_intake} pending intake`);
  console.log(`   Appointments: ${appointments.getStats().total} total, ${appointments.getStats().scheduled} scheduled`);
  console.log(`   Recalls: ${recalls.getStats().total} active, ${recalls.getStats().pending} pending, ${recalls.getStats().booked} booked`);

  // 16. Test appointment update
  appointments.update(appt2.id, { appointmentType: 'Crown', notes: 'Updated from filling to crown' });
  const updatedAppt = appointments.findById(appt2.id);
  console.log(`✅ Appointment updated: ${updatedAppt.appointment_type}`);

  // 17. Clean up
  crm.close();
  
  console.log('\n🎉 All CRM workflow tests completed successfully!');
  console.log(`\n📁 Test database: ${DB_PATH}`);
  console.log('   (Clean up by deleting this file)');

  return { patient1, patient2, patient3, appt1, appt2 };
}

runDemo().catch(err => {
  console.error('❌ Demo failed:', err);
  process.exit(1);
});
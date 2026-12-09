const webpush = require('web-push');
const Reminder = require('../models/Reminder');
const PushSubscription = require('../models/PushSubscription');

let vapidConfigured = false;
let schedulerInterval = null;
let isChecking = false;

function configureVapidIfNeeded() {
  if (vapidConfigured) return true;

  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@diarysmartapp.com';

  if (!publicKey || !privateKey) {
    console.warn('⚠️ VAPID_PUBLIC_KEY au VAPID_PRIVATE_KEY haijawekwa kwenye environment variables.');
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

async function processDueReminders() {
  if (isChecking) return;
  isChecking = true;

  try {
    if (!configureVapidIfNeeded()) return;

    const now = new Date();
    const dueReminders = await Reminder.find({
      isNotified: { $ne: true },
      remindAt: { $ne: null, $lte: now }
    });

    if (!dueReminders.length) return;

    for (const reminder of dueReminders) {
      const subscriptions = await PushSubscription.find({ userId: reminder.userId });

      if (!subscriptions.length) {
        reminder.isNotified = true;
        await reminder.save();
        continue;
      }

      const payload = JSON.stringify({
        title: 'Diary Smart',
        body: reminder.category || reminder.title || 'General Notification',
        url: '/tasks.html'
      });

      let deliveredToAnyDevice = false;

      for (const subDoc of subscriptions) {
        const pushSub = {
          endpoint: subDoc.endpoint,
          keys: {
            p256dh: subDoc.keys?.p256dh,
            auth: subDoc.keys?.auth
          }
        };

        try {
          await webpush.sendNotification(pushSub, payload);
          deliveredToAnyDevice = true;
        } catch (pushErr) {
          console.error(`❌ Push error kwa reminder ${reminder._id}:`, pushErr.statusCode || pushErr.message || pushErr);
          if (pushErr.statusCode === 404 || pushErr.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: subDoc._id });
          }
        }
      }

      if (deliveredToAnyDevice || subscriptions.length > 0) {
        reminder.isNotified = true;
        await reminder.save();
        console.log(`🔔 Reminder imechakatwa: ${reminder._id} (${reminder.category})`);
      }
    }
  } catch (err) {
    console.error('❌ Tatizo kwenye reminderScheduler:', err);
  } finally {
    isChecking = false;
  }
}

function startReminderScheduler(intervalMs = 60000) {
  if (schedulerInterval) return schedulerInterval;

  configureVapidIfNeeded();
  processDueReminders();

  schedulerInterval = setInterval(() => {
    processDueReminders();
  }, intervalMs);

  console.log(`⏰ Reminder Scheduler imeanza (kila ${intervalMs / 1000}s).`);
  return schedulerInterval;
}

module.exports = {
  startReminderScheduler,
  processDueReminders
};
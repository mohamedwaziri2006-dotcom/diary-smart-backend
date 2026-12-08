const webpush = require('web-push');
const Reminder = require('../models/Reminder');
const PushSubscription = require('../models/PushSubscription');

let isVapidConfigured = false;

function initWebPush() {
  if (isVapidConfigured) return true;
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    console.warn('Web Push skipped: VAPID keys hazipo kwenye environment.');
    return false;
  }

  webpush.setVapidDetails(
    VAPID_SUBJECT || 'mailto:noreply@diarysmartapp.com',
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY
  );
  isVapidConfigured = true;
  return true;
}

async function processDueReminders() {
  if (!initWebPush()) return;

  try {
    const now = new Date();
    const dueReminders = await Reminder.find({
      isNotified: false,
      remindAt: { $lte: now }
    });

    for (const reminder of dueReminders) {
      const subscriptions = await PushSubscription.find({ userId: reminder.userId });

      const payload = JSON.stringify({
        title: 'Diary Smart',
        body: reminder.category || 'General Notification',
        url: '/tasks.html'
      });

      let deliveredCount = 0;

      for (const sub of subscriptions) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: sub.keys
            },
            payload
          );
          deliveredCount += 1;
        } catch (err) {
          // Ondoa subscription iliyokufa/kufutwa na browser (410 / 404)
          if (err.statusCode === 410 || err.statusCode === 404) {
            await PushSubscription.deleteOne({ _id: sub._id });
          } else {
            console.error('Web push send error:', err.message || err);
          }
        }
      }

      // Weka isNotified = true ili isitume tena kwenye mzunguko unaofuata
      if (deliveredCount > 0 || subscriptions.length === 0) {
        reminder.isNotified = true;
        await reminder.save();
      }
    }
  } catch (error) {
    console.error('Reminder scheduler error:', error);
  }
}

function startReminderScheduler(intervalMs = 60000) {
  initWebPush();
  processDueReminders();
  setInterval(processDueReminders, intervalMs);
}

module.exports = {
  startReminderScheduler,
  processDueReminders
};
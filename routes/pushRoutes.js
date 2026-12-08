const express = require('express');
const router = express.Router();
const PushSubscription = require('../models/PushSubscription');
const verifyToken = require('../middleware/auth');

router.get('/vapid-public-key', (req, res) => {
  if (!process.env.VAPID_PUBLIC_KEY) {
    return res.status(500).json({ message: 'VAPID public key haijawekwa.' });
  }
  res.status(200).json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});

router.post('/subscribe', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { subscription } = req.body;

    if (!subscription || !subscription.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
      return res.status(400).json({ message: 'Subscription si sahihi.' });
    }

    const saved = await PushSubscription.findOneAndUpdate(
      { endpoint: subscription.endpoint },
      {
        userId,
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(201).json({ success: true, message: 'Push subscription imehifadhiwa.', data: saved });
  } catch (error) {
    console.error('Push subscribe error:', error);
    res.status(500).json({ message: 'Imeshindikana kuhifadhi subscription.' });
  }
});

module.exports = router;
// routes/reminderRoutes.js
const express = require('express');
const router = express.Router();
const Reminder = require('../models/Reminder');
const verifyToken = require('../middleware/auth');

function normalizeTimeString(reminderTime) {
  if (!reminderTime) return '00:00:00';
  const raw = String(reminderTime).trim();
  if (!raw) return '00:00:00';

  const parts = raw.split(':');
  if (parts.length === 2) {
    const hh = parts[0].padStart(2, '0');
    const mm = parts[1].padStart(2, '0');
    return `${hh}:${mm}:00`;
  }
  if (parts.length >= 3) {
    const hh = parts[0].padStart(2, '0');
    const mm = parts[1].padStart(2, '0');
    const ss = parts[2].padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  return raw;
}

function buildRemindAt(reminderDate, reminderTime) {
  if (!reminderDate) return null;

  const dateStr = String(reminderDate).trim();
  const timeStr = normalizeTimeString(reminderTime);

  // Kama reminderDate tayari ina muda (ISO string), tumia moja kwa moja
  if (dateStr.includes('T')) {
    const parsed = new Date(dateStr);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Tumia +03:00 (EAT) endapo tarehe na saa vimewekwa bila timezone offset
  const combinedWithOffset = new Date(`${dateStr}T${timeStr}+03:00`);
  if (!Number.isNaN(combinedWithOffset.getTime())) {
    return combinedWithOffset;
  }

  const combined = new Date(`${dateStr}T${timeStr}`);
  return Number.isNaN(combined.getTime()) ? null : combined;
}

// Kupata vikumbusho vyote vya mtumiaji
router.get('/my-reminders', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const reminders = await Reminder.find({ userId }).sort({ remindAt: 1, reminderDate: 1 });
    res.status(200).json(reminders);
  } catch (error) {
    console.error('Error fetching reminders:', error);
    res.status(500).json({ message: 'Imeshindikana kupata vikumbusho.' });
  }
});

// Kuongeza kikumbusho kipya (pamoja na tarehe na muda)
router.post('/add', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { title, category, reminderDate, reminderTime, description } = req.body;

    const reminderCategory = (category || title || 'General Notification').trim();
    const remindAt = buildRemindAt(reminderDate, reminderTime);

    if (!reminderDate || !remindAt) {
      return res.status(400).json({
        message: 'Tafadhali chagua tarehe na muda halali wa kikumbusho.'
      });
    }

    const newReminder = new Reminder({
      userId,
      title: (title || reminderCategory).trim(),
      category: reminderCategory,
      reminderDate,
      reminderTime: reminderTime || '00:00',
      remindAt,
      description: description || '',
      isNotified: false
    });

    await newReminder.save();
    res.status(201).json({
      success: true,
      message: 'Kikumbusho kimeongezwa kwa mafanikio!',
      data: newReminder
    });
  } catch (error) {
    console.error('Error adding reminder:', error);
    res.status(500).json({ message: 'Imeshindikana kuhifadhi kikumbusho.' });
  }
});

// Kufuta kikumbusho
router.delete('/delete/:id', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const deleted = await Reminder.findOneAndDelete({ _id: req.params.id, userId });

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Kikumbusho hakikupatikana.' });
    }

    res.status(200).json({ success: true, message: 'Kikumbusho kimefutwa.' });
  } catch (error) {
    console.error('Error deleting reminder:', error);
    res.status(500).json({ success: false, message: 'Imeshindikana kufuta kikumbusho.' });
  }
});

module.exports = router;
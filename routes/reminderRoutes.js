// routes/reminderRoutes.js
const express = require('express');
const router = express.Router();
const Reminder = require('../models/Reminder');
const verifyToken = require('../middleware/auth');

// Kupata vikumbusho vyote vya mtumiaji
router.get('/my-reminders', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const reminders = await Reminder.find({ userId }).sort({ reminderDate: 1 });
    res.status(200).json(reminders);
  } catch (error) {
    console.error('Error fetching reminders:', error);
    res.status(500).json({ message: 'Imeshindikana kupata vikumbusho.' });
  }
});

// Kuongeza kikumbusho kipya
router.post('/add', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { title, category, reminderDate, description } = req.body;

    if (!title || !reminderDate) {
      return res.status(400).json({ message: 'Tafadhali jaza kichwa cha habari na tarehe ya kikumbusho.' });
    }

    const newReminder = new Reminder({
      userId,
      title,
      category: category || 'General',
      reminderDate,
      description
    });

    await newReminder.save();
    res.status(201).json({ success: true, message: 'Kikumbusho kimeongezwa kwa mafanikio!', data: newReminder });
  } catch (error) {
    console.error('Error adding reminder:', error);
    res.status(500).json({ message: 'Imeshindikana kuhifadhi kikumbusho.' });
  }
});

// Kufuta kikumbusho
router.delete('/delete/:id', verifyToken, async (req, res) => {
  try {
    await Reminder.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Kikumbusho kimefutwa.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Imeshindikana kufuta kikumbusho.' });
  }
});

module.exports = router;
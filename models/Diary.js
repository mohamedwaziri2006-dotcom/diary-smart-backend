const mongoose = require('mongoose');

const DiarySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    default: ''
  },
  details: {
    type: String,
    default: ''
  },
  mood: {
    type: String,
    default: 'Happy'
  },
  date: {
    type: String,
    required: true
  },
  // Vipengele vya Task Manager
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High'],
    default: 'Medium'
  },
  dueDate: {
    type: String,
    default: ''
  },
  progress: {
    type: Number,
    min: 0,
    max: 100,
    default: 0
  },
  // VIPENGELE VIPYA VYA SMART REMINDERS & NOTIFICATIONS
  isReminder: {
    type: Boolean,
    default: false
  },
  reminderType: {
    type: String,
    enum: ['None', 'Birthday', 'Meeting', 'Assignment', 'General'],
    default: 'None'
  },
  reminderDate: {
    type: String,
    default: ''
  },
  // Uwanja wa faili kutoka Cloudflare R2
  fileUrl: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Diary', DiarySchema);
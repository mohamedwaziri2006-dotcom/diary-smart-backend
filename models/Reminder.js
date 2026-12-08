const mongoose = require('mongoose');

const reminderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    category: {
      type: String,
      default: 'General Notification',
      trim: true
    },
    reminderDate: {
      type: String,
      required: true
    },
    reminderTime: {
      type: String,
      default: '00:00'
    },
    remindAt: {
      type: Date,
      required: true,
      index: true
    },
    description: {
      type: String,
      default: ''
    },
    isNotified: {
      type: Boolean,
      default: false,
      index: true
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Reminder', reminderSchema);
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

// 1. Anzisha app kwanza kabisa kabla ya kuitumia kwenye routes zozote
const app = express();

// Middleware ya jumla yenye kikomo kikubwa cha data (50mb) kuzuia Error ya kupakia mafaili
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors());

// 2. Kuagiza Routes zote (Njia za Auth, Diary, Goals, na Push)
const authRoutes = require('./routes/auth');
const diaryRoutes = require('./routes/diaryRoutes');
const goalsRoutes = require('./routes/goals');
const pushRoutes = require('./routes/pushRoutes');
const { startReminderScheduler } = require('./services/reminderScheduler');

// 3. Ruhusu mafaili maalum ya static yatoshee moja kwa moja bila kupitia index.html
app.use(express.static(path.join(__dirname), {
  index: false // Inazuia server kutoa index.html kiotomatiki kama ikishindwa kupata faili fulani
}));

// 4. Kuunganisha Database ya MongoDB Atlas na kuanzisha Reminder Scheduler
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ Database ya MongoDB imejiunga kikamilifu!');
    startReminderScheduler(60000);
  })
  .catch((err) => console.error('❌ Tatizo la kuunganisha Database:', err));

// 5. Njia za API (API Endpoints)
app.use('/api/auth', authRoutes);
app.use('/api/diary', diaryRoutes);
app.use('/api/goals', goalsRoutes);
app.use('/api/push', pushRoutes);

// Test Route ya API
app.get('/api/status', (req, res) => {
  res.send('API ya DIARY SMART ipo hewani na inafanya kazi!');
});

// 6. Njia ya kurudisha index.html kwa kutumia Regular Expression
app.get(/.*/, (req, res, next) => {
  // Kama ombi linahusu picha, sitemap (xml), au api, lisipelekwe kwenye index.html
  if (req.path.endsWith('.png') || req.path.endsWith('.xml') || req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Kuendesha Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server inakimbia kwenye port ${PORT}`);
});
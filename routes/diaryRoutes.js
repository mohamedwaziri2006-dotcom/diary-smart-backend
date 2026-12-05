const express = require('express');
const router = express.Router();
const multer = require('multer');

const { addDiaryEntry } = require('../controllers/fileController'); 
const Diary = require('../models/Diary');
const verifyToken = require('../middleware/auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // Kikomo cha 10MB
});

// Njia ya kutafuta diary (Search Route)
router.get('/search', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const query = req.query.q;
    
    if (!query) {
      return res.status(400).json({ message: 'Tafadhali weka neno la kutafuta.' });
    }

    const entries = await Diary.find({
      userId: userId,
      $or: [
        { title: { $regex: query, $options: 'i' } },
        { details: { $regex: query, $options: 'i' } }
      ]
    }).sort({ createdAt: -1 });

    res.status(200).json(entries);
  } catch (error) {
    console.error('Search Error:', error);
    res.status(500).json({ message: 'Imeshindikana kufanya utafutaji.' });
  }
});

// Njia ya kupata diary zote za mtumiaji husika
router.get('/my-entries', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const entries = await Diary.find({ userId }).sort({ createdAt: -1 });
    res.status(200).json(entries);
  } catch (error) {
    console.error('Error fetching entries:', error);
    res.status(500).json({ message: 'Imeshindikana kupata diary zako.' });
  }
});

// Njia za Create na Update
router.post('/add', verifyToken, upload.single('file'), addDiaryEntry);
router.post('/upload', verifyToken, upload.single('file'), addDiaryEntry);
router.put('/update/:id', verifyToken, upload.single('file'), addDiaryEntry);

// Njia ya kufuta diary
router.delete('/delete/:id', verifyToken, async (req, res) => {
  try {
    await Diary.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Deleted successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete' });
  }
});

module.exports = router;
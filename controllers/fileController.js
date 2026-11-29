const { PutObjectCommand } = require('@aws-sdk/client-s3');
const s3Client = require('../config/r2.js');
const Diary = require('../models/Diary');

const addDiaryEntry = async (req, res) => {
  try {
    const userId = req.body.userId || (req.user && (req.user.id || req.user._id));
    const { title, date, mood, details, content } = req.body;
    let fileUrl = '';

    // Kama kuna faili limetumwa, lipakie Cloudflare R2
    if (req.file) {
      const uniqueFileName = `${Date.now()}-${req.file.originalname.replace(/\s+/g, '_')}`;
      const uploadParams = {
        Bucket: process.env.R2_BUCKET_NAME,
        Key: uniqueFileName,
        Body: req.file.buffer,
        ContentType: req.file.mimetype,
      };

      await s3Client.send(new PutObjectCommand(uploadParams));
      
      // Hakikisha R2_PUBLIC_DOMAIN ipo kwenye .env yako (mfano: https://pub-xxxx.r2.dev)
      fileUrl = `${process.env.R2_PUBLIC_DOMAIN}/${uniqueFileName}`;
    }

    const diaryData = {
      userId,
      title,
      date: date || new Date(),
      mood: mood || 'Happy',
      details: details || content || '',
      fileUrl
    };

    // Angalia kama ni Update au Create mpya
    if (req.params.id) {
      const updated = await Diary.findByIdAndUpdate(req.params.id, diaryData, { new: true });
      return res.status(200).json({ success: true, message: 'Imesasishwa mafanikio', data: updated });
    }

    const newDiary = new Diary(diaryData);
    await newDiary.save();

    res.status(201).json({ success: true, message: 'Imehifadhiwa mafanikio', data: newDiary });
  } catch (error) {
    console.error('File Upload Error:', error);
    res.status(500).json({ success: false, message: 'Imeshindikana kupakia faili', error: error.message });
  }
};

module.exports = { addDiaryEntry };
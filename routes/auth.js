const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User');

// --- 1. MIDDLEWARE YA KUHAKIKI TOKEN (VERIFY TOKEN) ---
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  
  if (!authHeader) {
    return res.status(401).json({ message: 'No token; permission denied' });
  }

  const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : authHeader;

  if (!token) {
    return res.status(401).json({ message: 'Invalid token format' });
  }

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET);
    req.user = verified; // Inatoa { id: user._id }
    next();
  } catch (err) {
    res.status(403).json({ message: 'The token is invalid or has expired' });
  }
};

// --- 2. KUJISAJILI (REGISTER) ---
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    let user = await User.findOne({ email });
    if (user) {
      return res.status(400).json({ message: 'This email address is already registered' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    user = new User({
      username,
      email,
      password: hashedPassword
    });

    await user.save();
    res.status(201).json({ message: 'Account created successfully!' });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// --- 3. KUINGIA (LOGIN) ---
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'The information you entered is incorrect' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'The information you entered is incorrect' });
    }

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email
      }
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// --- 4. PATA TAARIFA ZA MTUMIAJI ALIYELOGIN (Kwa ajili ya Settings Page) ---
router.get('/me', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// --- 5. BADILISHA TAARIFA / PASSWORD (Kwa ajili ya Settings Page) ---
router.put('/update-profile', verifyToken, async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (username) user.username = username;
    if (email) user.email = email;

    // Kama amejaza nenosiri jipya, lifiche kwanza
    if (password && password.trim() !== '') {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    await user.save();
    res.json({ 
      message: 'Changes saved successfully!', 
      user: { username: user.username, email: user.email } 
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// --- 6. FORGOT PASSWORD (Inatengeneza Token na kutuma Email halisi) ---
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    
    if (!user) {
      return res.status(404).json({ message: 'This email address is not registered in the system' });
    }

    // Tengeneza token ya siri ya kipekee
    const resetToken = crypto.randomBytes(32).toString('hex');
    
    // Hifadhi token kwenye database na weka muda wa kuisha (dakika 15 ijayo)
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpire = Date.now() + 15 * 60 * 1000; 
    await user.save();

    // Sanidi Nodemailer kutuma email (hakikisha EMAIL_USER na EMAIL_PASS vipo kwenye faili lako la .env)
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    // Link itakayotumwa kwenye email ya mtumiaji
    const resetUrl = `https://www.diarysmartapp.com/reset-password.html?token=${resetToken}`;

    const mailOptions = {
      from: '"Diary Smart Support" <no-reply@diarysmartapp.com>',
      to: user.email,
      subject: 'Password Reset Request - Diary Smart',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
          <h2 style="color: #b56722;">Diary Smart Password Reset</h2>
          <p>Hello <b>${user.username}</b>,</p>
          <p>You requested a password reset for your Diary Smart account. Click the button below to reset your password:</p>
          <a href="${resetUrl}" style="display: inline-block; padding: 12px 20px; background: #b56722; color: #fff; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 15px 0;">Reset Password</a>
          <p>If you didn't request this, please ignore this email. This link will expire in 15 minutes.</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json({ message: 'Password reset instructions have been sent to your email.' });

  } catch (error) {
    console.error('Forgot Password Error:', error);
    res.status(500).json({ message: 'Server error while sending email', error: error.message });
  }
});

// --- 7. RESET PASSWORD KUPITIA TOKEN ---
router.post('/reset-password/:token', async (req, res) => {
  try {
    const { newPassword } = req.body;
    const { token } = req.params;

    // Tafuta mtumiaji mwenye token hiyo na ambayo muda wake haujaisha
    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset token.' });
    }

    // Ficha nenosiri jipya
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    
    // Safisha token baada ya kutumika
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    
    await user.save();

    res.status(200).json({ message: 'Password changed successfully! You can now login.' });
  } catch (err) {
    console.error('Reset Password Error:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Kuweka verifyToken kwenye router na kusafirisha
router.verifyToken = verifyToken;
module.exports = router;
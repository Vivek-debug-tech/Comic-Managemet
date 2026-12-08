const express = require('express');
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../../config/env');

const router = express.Router();

// Simple admin login for scaffold: accepts { username, password }
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  // NOTE: Replace this with real auth (Supabase Auth or DB users)
  if (username === 'admin@mrcircuit.com' && password === 'Admin123@') {
    const token = jwt.sign({ username, role: 'admin' }, jwtSecret, { expiresIn: '8h' });
    return res.json({ token });
  }
  res.status(401).json({ error: 'Invalid credentials' });
});

module.exports = router;

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const TelegramService = require('../services/TelegramService');

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { username, email, telegram_user_id, timezone } = req.body;

    if (!username || !email || !telegram_user_id) {
      return res.status(400).json({
        error: 'Username, email, and telegram_user_id are required'
      });
    }

    const existingUser = await User.findByTelegramId(telegram_user_id);
    if (existingUser) {
      return res.status(409).json({
        error: 'User with this Telegram ID already exists'
      });
    }

    const userData = {
      username,
      email,
      telegram_user_id,
      timezone: timezone || 'UTC',
      subscription_tier: 'free',
      status: 'active'
    };

    const user = new User(userData);
    await user.save();

    res.status(201).json({
      message: 'User registered successfully',
      user: {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        subscription_tier: user.subscription_tier,
        timezone: user.timezone,
        status: user.status
      }
    });

  } catch (error) {
    console.error('Registration error:', error);

    if (error.message.includes('Validation failed')) {
      return res.status(400).json({ error: error.message });
    }

    if (error.message.includes('already exists')) {
      return res.status(409).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { telegram_user_id } = req.body;

    if (!telegram_user_id) {
      return res.status(400).json({
        error: 'Telegram user ID is required'
      });
    }

    const user = await User.findByTelegramId(telegram_user_id);
    if (!user) {
      return res.status(404).json({
        error: 'User not found'
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        error: 'Account is not active'
      });
    }

    const sessionData = {
      user_id: user.user_id,
      username: user.username,
      subscription_tier: user.subscription_tier,
      login_time: new Date().toISOString()
    };

    res.json({
      message: 'Login successful',
      user: {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        subscription_tier: user.subscription_tier,
        timezone: user.timezone,
        preferences: user.preferences,
        last_active: user.last_active
      },
      session: sessionData
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/verify-telegram
router.post('/verify-telegram', async (req, res) => {
  try {
    const { telegram_user_id, auth_data } = req.body;

    if (!telegram_user_id) {
      return res.status(400).json({
        error: 'Telegram user ID is required'
      });
    }

    const isValid = await TelegramService.verifyAuthData(auth_data);
    if (!isValid) {
      return res.status(401).json({
        error: 'Invalid Telegram authentication data'
      });
    }

    const user = await User.findByTelegramId(telegram_user_id);

    res.json({
      verified: true,
      user_exists: !!user,
      user: user ? {
        user_id: user.user_id,
        username: user.username,
        subscription_tier: user.subscription_tier
      } : null
    });

  } catch (error) {
    console.error('Telegram verification error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  try {
    const { user_id } = req.body;

    if (user_id) {
      const user = await User.findById(user_id);
      if (user) {
        user.last_active = new Date();
        await user.save();
      }
    }

    res.json({ message: 'Logout successful' });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/auth/profile/:user_id
router.get('/profile/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;

    const user = await User.findById(user_id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      user: {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        telegram_user_id: user.telegram_user_id,
        subscription_tier: user.subscription_tier,
        preferences: user.preferences,
        timezone: user.timezone,
        created_at: user.created_at,
        last_active: user.last_active,
        status: user.status
      }
    });

  } catch (error) {
    console.error('Profile retrieval error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/auth/profile/:user_id
router.put('/profile/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { username, email, preferences, timezone } = req.body;

    const user = await User.findById(user_id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (username) user.username = username;
    if (email) user.email = email;
    if (preferences) user.preferences = preferences;
    if (timezone) user.timezone = timezone;

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        preferences: user.preferences,
        timezone: user.timezone,
        last_active: user.last_active
      }
    });

  } catch (error) {
    console.error('Profile update error:', error);

    if (error.message.includes('Validation failed')) {
      return res.status(400).json({ error: error.message });
    }

    if (error.message.includes('already exists')) {
      return res.status(409).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/auth/account/:user_id
router.delete('/account/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;

    const user = await User.findById(user_id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    await user.delete();

    res.json({ message: 'Account deleted successfully' });

  } catch (error) {
    console.error('Account deletion error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/upgrade-subscription
router.post('/upgrade-subscription', async (req, res) => {
  try {
    const { user_id, subscription_tier } = req.body;

    if (!user_id || !subscription_tier) {
      return res.status(400).json({
        error: 'User ID and subscription tier are required'
      });
    }

    if (!['free', 'premium', 'enterprise'].includes(subscription_tier)) {
      return res.status(400).json({
        error: 'Invalid subscription tier'
      });
    }

    const user = await User.findById(user_id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.subscription_tier = subscription_tier;
    await user.save();

    res.json({
      message: 'Subscription updated successfully',
      subscription_tier: user.subscription_tier
    });

  } catch (error) {
    console.error('Subscription upgrade error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
const express = require('express');
const router = express.Router();
const TradingSignal = require('../models/TradingSignal');
const PerformanceTracking = require('../models/PerformanceTracking');
const Token = require('../models/Token');
const User = require('../models/User');
const SignalGenerationService = require('../services/SignalGenerationService');
const PerformanceTrackingService = require('../services/PerformanceTrackingService');

// GET /api/signals/user/:user_id
router.get('/user/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { status, signal_type, limit = 50, offset = 0 } = req.query;

    const user = await User.findById(user_id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const options = {
      limit: parseInt(limit),
      offset: parseInt(offset)
    };

    if (status) options.status = status;
    if (signal_type) options.signal_type = signal_type;

    const signals = await TradingSignal.findByUser(user_id, options);

    const signalsWithTokens = await Promise.all(
      signals.map(async (signal) => {
        const token = await Token.findById(signal.token_id);
        return {
          ...signal.toJSON(),
          token: token ? {
            symbol: token.symbol,
            name: token.name,
            contract_address: token.contract_address,
            current_price_usd: token.current_price_usd
          } : null
        };
      })
    );

    res.json({
      signals: signalsWithTokens,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: signals.length
      }
    });

  } catch (error) {
    console.error('Error fetching user signals:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/signals/:signal_id
router.get('/:signal_id', async (req, res) => {
  try {
    const { signal_id } = req.params;

    const signal = await TradingSignal.findById(signal_id);
    if (!signal) {
      return res.status(404).json({ error: 'Signal not found' });
    }

    const [token, user, performance] = await Promise.all([
      Token.findById(signal.token_id),
      User.findById(signal.user_id),
      PerformanceTracking.findBySignal(signal_id)
    ]);

    res.json({
      signal: signal.toJSON(),
      token: token ? {
        symbol: token.symbol,
        name: token.name,
        contract_address: token.contract_address,
        current_price_usd: token.current_price_usd,
        market_cap_usd: token.market_cap_usd
      } : null,
      user: user ? {
        username: user.username,
        subscription_tier: user.subscription_tier
      } : null,
      performance: performance ? performance.toJSON() : null
    });

  } catch (error) {
    console.error('Error fetching signal:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/signals/active/all
router.get('/active/all', async (req, res) => {
  try {
    const { user_id, signal_type, limit = 50 } = req.query;

    const options = {
      limit: parseInt(limit)
    };

    if (user_id) options.user_id = user_id;
    if (signal_type) options.signal_type = signal_type;

    const activeSignals = await TradingSignal.findActive(options);

    const signalsWithDetails = await Promise.all(
      activeSignals.map(async (signal) => {
        const token = await Token.findById(signal.token_id);
        const performance = await PerformanceTracking.findBySignal(signal.signal_id);

        return {
          ...signal.toJSON(),
          token: token ? {
            symbol: token.symbol,
            name: token.name,
            current_price_usd: token.current_price_usd
          } : null,
          performance: performance ? {
            pnl_percentage: performance.pnl_percentage,
            current_price: performance.current_price
          } : null
        };
      })
    );

    res.json({
      active_signals: signalsWithDetails,
      total_count: activeSignals.length
    });

  } catch (error) {
    console.error('Error fetching active signals:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/signals/manual
router.post('/manual', async (req, res) => {
  try {
    const {
      user_id,
      token_id,
      signal_type,
      entry_price,
      target_price,
      stop_loss,
      confidence_score,
      narrative
    } = req.body;

    if (!user_id || !token_id || !signal_type || !entry_price || !confidence_score || !narrative) {
      return res.status(400).json({
        error: 'Required fields: user_id, token_id, signal_type, entry_price, confidence_score, narrative'
      });
    }

    const [user, token] = await Promise.all([
      User.findById(user_id),
      Token.findById(token_id)
    ]);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (!token) {
      return res.status(404).json({ error: 'Token not found' });
    }

    const signalData = {
      user_id,
      token_id,
      signal_type,
      entry_price,
      target_price,
      stop_loss,
      confidence_score,
      narrative,
      market_cap_at_signal: token.market_cap_usd,
      research_data: {
        source: 'manual',
        created_by: 'admin'
      }
    };

    const signal = new TradingSignal(signalData);
    await signal.save();

    await PerformanceTrackingService.createPerformanceTracking(signal.signal_id);

    res.status(201).json({
      message: 'Manual signal created successfully',
      signal: signal.toJSON()
    });

  } catch (error) {
    console.error('Error creating manual signal:', error);

    if (error.message.includes('Validation failed')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/signals/:signal_id/status
router.put('/:signal_id/status', async (req, res) => {
  try {
    const { signal_id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }

    const signal = await TradingSignal.findById(signal_id);
    if (!signal) {
      return res.status(404).json({ error: 'Signal not found' });
    }

    await signal.updateStatus(status);

    if (status === 'triggered') {
      const performance = await PerformanceTracking.findBySignal(signal_id);
      if (performance) {
        await performance.completeTracking();
      }
    }

    res.json({
      message: 'Signal status updated successfully',
      signal: signal.toJSON()
    });

  } catch (error) {
    console.error('Error updating signal status:', error);

    if (error.message.includes('Invalid status')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/signals/performance/:signal_id
router.get('/performance/:signal_id', async (req, res) => {
  try {
    const { signal_id } = req.params;

    const performanceReport = await PerformanceTrackingService.getPerformanceReport(signal_id);

    if (!performanceReport) {
      return res.status(404).json({ error: 'Performance tracking not found' });
    }

    res.json(performanceReport);

  } catch (error) {
    console.error('Error fetching signal performance:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/signals/statistics/user/:user_id
router.get('/statistics/user/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const { days = 30 } = req.query;

    const user = await User.findById(user_id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const userSignals = await TradingSignal.findByUser(user_id, { limit: 1000 });

    const stats = {
      total_signals: userSignals.length,
      by_type: { buy: 0, sell: 0, hold: 0 },
      by_status: { pending: 0, sent: 0, triggered: 0, expired: 0, cancelled: 0 },
      avg_confidence: 0,
      date_range: parseInt(days)
    };

    userSignals.forEach(signal => {
      stats.by_type[signal.signal_type]++;
      stats.by_status[signal.status]++;
      stats.avg_confidence += signal.confidence_score;
    });

    if (userSignals.length > 0) {
      stats.avg_confidence = (stats.avg_confidence / userSignals.length).toFixed(3);
    }

    const performanceStats = await PerformanceTrackingService.getOverallStatistics(parseInt(days));

    res.json({
      user_statistics: stats,
      performance_statistics: performanceStats
    });

  } catch (error) {
    console.error('Error fetching user signal statistics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/signals/:signal_id
router.delete('/:signal_id', async (req, res) => {
  try {
    const { signal_id } = req.params;

    const signal = await TradingSignal.findById(signal_id);
    if (!signal) {
      return res.status(404).json({ error: 'Signal not found' });
    }

    const performance = await PerformanceTracking.findBySignal(signal_id);
    if (performance) {
      await performance.delete();
    }

    await signal.delete();

    res.json({ message: 'Signal deleted successfully' });

  } catch (error) {
    console.error('Error deleting signal:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/signals/expire-old
router.post('/expire-old', async (req, res) => {
  try {
    const expiredCount = await SignalGenerationService.expireOldSignals();

    res.json({
      message: 'Old signals expired successfully',
      expired_count: expiredCount
    });

  } catch (error) {
    console.error('Error expiring old signals:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/signals/token/:token_id
router.get('/token/:token_id', async (req, res) => {
  try {
    const { token_id } = req.params;
    const { status, signal_type, limit = 50 } = req.query;

    const token = await Token.findById(token_id);
    if (!token) {
      return res.status(404).json({ error: 'Token not found' });
    }

    const options = { limit: parseInt(limit) };
    if (status) options.status = status;
    if (signal_type) options.signal_type = signal_type;

    const signals = await TradingSignal.findByToken(token_id, options);

    const signalsWithPerformance = await Promise.all(
      signals.map(async (signal) => {
        const performance = await PerformanceTracking.findBySignal(signal.signal_id);
        return {
          ...signal.toJSON(),
          performance: performance ? {
            pnl_percentage: performance.pnl_percentage,
            current_price: performance.current_price
          } : null
        };
      })
    );

    res.json({
      token: {
        symbol: token.symbol,
        name: token.name,
        current_price_usd: token.current_price_usd
      },
      signals: signalsWithPerformance,
      total_count: signals.length
    });

  } catch (error) {
    console.error('Error fetching token signals:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/signals/analytics/overview
router.get('/analytics/overview', async (req, res) => {
  try {
    const { days = 7 } = req.query;

    const signalStats = await SignalGenerationService.getSignalStatistics(parseInt(days));
    const performanceStats = await PerformanceTrackingService.getOverallStatistics(parseInt(days));

    res.json({
      signal_generation: signalStats,
      performance_tracking: performanceStats,
      period_days: parseInt(days),
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error fetching signal analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
const PerformanceTracking = require('../models/PerformanceTracking');
const TradingSignal = require('../models/TradingSignal');
const Token = require('../models/Token');
const TelegramService = require('./TelegramService');
const ConfigurationSettings = require('../models/ConfigurationSettings');

class PerformanceTrackingService {
  constructor() {
    this.trackingInterval = null;
    this.updateIntervalMinutes = 5;
    this.isTracking = false;
  }

  async initialize() {
    try {
      this.updateIntervalMinutes = await ConfigurationSettings.findByKey('tracking.update_interval_minutes') || 5;

      console.log('PerformanceTrackingService initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize PerformanceTrackingService:', error);
      throw error;
    }
  }

  async startTracking() {
    if (this.isTracking) {
      console.log('Performance tracking already running');
      return;
    }

    this.isTracking = true;
    this.trackingInterval = setInterval(
      () => this.updateAllPerformances(),
      this.updateIntervalMinutes * 60 * 1000
    );

    console.log(`Performance tracking started with ${this.updateIntervalMinutes} minute intervals`);
  }

  async stopTracking() {
    if (this.trackingInterval) {
      clearInterval(this.trackingInterval);
      this.trackingInterval = null;
    }

    this.isTracking = false;
    console.log('Performance tracking stopped');
  }

  async createPerformanceTracking(signalId) {
    try {
      const signal = await TradingSignal.findById(signalId);
      if (!signal) {
        throw new Error('Signal not found');
      }

      const existingTracking = await PerformanceTracking.findBySignal(signalId);
      if (existingTracking) {
        console.log(`Performance tracking already exists for signal ${signalId}`);
        return existingTracking;
      }

      const tracking = new PerformanceTracking({
        signal_id: signalId,
        entry_price: signal.entry_price,
        current_price: signal.entry_price,
        status: 'tracking'
      });

      await tracking.save();
      console.log(`Created performance tracking for signal ${signalId}`);

      return tracking;

    } catch (error) {
      console.error('Error creating performance tracking:', error);
      throw error;
    }
  }

  async updatePerformance(trackingId, newPrice, usdAmount = null) {
    try {
      const tracking = await PerformanceTracking.findById(trackingId);
      if (!tracking) {
        throw new Error('Performance tracking not found');
      }

      if (tracking.status !== 'tracking') {
        console.log(`Skipping update for non-tracking status: ${tracking.status}`);
        return tracking;
      }

      const updateResult = await tracking.updatePrice(newPrice, usdAmount);

      if (updateResult.milestones.length > 0) {
        await this.notifyMilestones(tracking, updateResult.milestones);
      }

      console.log(`Updated performance for tracking ${trackingId}: ${updateResult.pnl.toFixed(2)}%`);
      return tracking;

    } catch (error) {
      console.error('Error updating performance:', error);
      throw error;
    }
  }

  async updateAllPerformances() {
    if (!this.isTracking) return;

    try {
      console.log('Starting bulk performance update...');

      const activeTrackings = await PerformanceTracking.findActive();
      const updatedCount = { success: 0, failed: 0 };

      for (const tracking of activeTrackings) {
        try {
          const signal = await TradingSignal.findById(tracking.signal_id);
          if (!signal) {
            await tracking.stopTracking();
            continue;
          }

          const token = await Token.findById(signal.token_id);
          if (!token || !token.current_price_usd) {
            console.log(`No current price for token ${signal.token_id}, skipping...`);
            continue;
          }

          await this.updatePerformance(
            tracking.tracking_id,
            token.current_price_usd
          );

          updatedCount.success++;

        } catch (error) {
          console.error(`Error updating tracking ${tracking.tracking_id}:`, error);
          updatedCount.failed++;
        }
      }

      console.log(`Bulk update completed: ${updatedCount.success} success, ${updatedCount.failed} failed`);

    } catch (error) {
      console.error('Error in bulk performance update:', error);
    }
  }

  async notifyMilestones(tracking, milestones) {
    try {
      const signal = await TradingSignal.findById(tracking.signal_id);
      if (!signal) return;

      const token = await Token.findById(signal.token_id);
      if (!token) return;

      for (const milestone of milestones) {
        await this.sendMilestoneNotification(signal, token, tracking, milestone);
      }

    } catch (error) {
      console.error('Error notifying milestones:', error);
    }
  }

  async sendMilestoneNotification(signal, token, tracking, milestone) {
    try {
      const message = this.formatMilestoneMessage(signal, token, tracking, milestone);

      console.log(`Milestone ${milestone} reached for signal ${signal.signal_id}`);

    } catch (error) {
      console.error('Error sending milestone notification:', error);
    }
  }

  formatMilestoneMessage(signal, token, tracking, milestone) {
    const pnlPercentage = tracking.pnl_percentage.toFixed(2);
    const entryPrice = parseFloat(tracking.entry_price).toFixed(8);
    const currentPrice = parseFloat(tracking.current_price).toFixed(8);

    return `🚀 ${milestone} MILESTONE REACHED! 🚀

${token.symbol} Signal Performance:
📈 Entry: $${entryPrice}
💰 Current: $${currentPrice}
📊 P&L: +${pnlPercentage}%

Original Signal: ${signal.narrative}

${this.getMilestoneEmoji(milestone)} Congratulations on this milestone!`;
  }

  getMilestoneEmoji(milestone) {
    const emojis = {
      '2x': '🎯',
      '3x': '🔥',
      '4x': '💎',
      '5x': '👑'
    };
    return emojis[milestone] || '🎉';
  }

  async getPerformanceReport(signalId) {
    try {
      const tracking = await PerformanceTracking.findBySignal(signalId);
      if (!tracking) {
        return null;
      }

      const signal = await TradingSignal.findById(signalId);
      const token = signal ? await Token.findById(signal.token_id) : null;

      return {
        tracking: tracking.toJSON(),
        signal: signal ? signal.toJSON() : null,
        token: token ? {
          symbol: token.symbol,
          name: token.name,
          contract_address: token.contract_address
        } : null,
        performance: {
          entry_price: tracking.entry_price,
          current_price: tracking.current_price,
          pnl_percentage: tracking.pnl_percentage,
          highest_price: tracking.highest_price,
          lowest_price: tracking.lowest_price,
          milestones_reached: {
            '2x': tracking.milestone_2x,
            '3x': tracking.milestone_3x,
            '4x': tracking.milestone_4x,
            '5x': tracking.milestone_5x
          }
        }
      };

    } catch (error) {
      console.error('Error getting performance report:', error);
      throw error;
    }
  }

  async getTopPerformers(limit = 10, days = 30) {
    try {
      const sql = `
        SELECT pt.*, ts.signal_type, t.symbol, t.name
        FROM performance_tracking pt
        JOIN trading_signals ts ON pt.signal_id = ts.signal_id
        JOIN tokens t ON ts.token_id = t.token_id
        WHERE pt.last_updated >= DATE_SUB(NOW(), INTERVAL ? DAY)
        ORDER BY pt.pnl_percentage DESC
        LIMIT ?
      `;

      const database = require('../utils/database');
      const results = await database.query(sql, [days, limit]);

      return results.map(row => ({
        tracking_id: row.tracking_id,
        signal_id: row.signal_id,
        token_symbol: row.symbol,
        token_name: row.name,
        signal_type: row.signal_type,
        entry_price: row.entry_price,
        current_price: row.current_price,
        pnl_percentage: row.pnl_percentage,
        milestones: {
          '2x': row.milestone_2x,
          '3x': row.milestone_3x,
          '4x': row.milestone_4x,
          '5x': row.milestone_5x
        }
      }));

    } catch (error) {
      console.error('Error getting top performers:', error);
      throw error;
    }
  }

  async getWorstPerformers(limit = 10, days = 30) {
    try {
      const sql = `
        SELECT pt.*, ts.signal_type, t.symbol, t.name
        FROM performance_tracking pt
        JOIN trading_signals ts ON pt.signal_id = ts.signal_id
        JOIN tokens t ON ts.token_id = t.token_id
        WHERE pt.last_updated >= DATE_SUB(NOW(), INTERVAL ? DAY)
        ORDER BY pt.pnl_percentage ASC
        LIMIT ?
      `;

      const database = require('../utils/database');
      const results = await database.query(sql, [days, limit]);

      return results.map(row => ({
        tracking_id: row.tracking_id,
        signal_id: row.signal_id,
        token_symbol: row.symbol,
        token_name: row.name,
        signal_type: row.signal_type,
        entry_price: row.entry_price,
        current_price: row.current_price,
        pnl_percentage: row.pnl_percentage
      }));

    } catch (error) {
      console.error('Error getting worst performers:', error);
      throw error;
    }
  }

  async getOverallStatistics(days = 30) {
    try {
      const stats = await PerformanceTracking.getPerformanceStats(days);

      const winRate = stats.total_signals > 0 ?
        (stats.profitable_signals / stats.total_signals * 100).toFixed(2) : 0;

      return {
        period_days: days,
        total_signals: stats.total_signals,
        profitable_signals: stats.profitable_signals,
        win_rate_percentage: parseFloat(winRate),
        average_pnl_percentage: parseFloat(stats.avg_pnl || 0).toFixed(2),
        best_performance_percentage: parseFloat(stats.max_pnl || 0).toFixed(2),
        worst_performance_percentage: parseFloat(stats.min_pnl || 0).toFixed(2),
        milestones: {
          '2x_count': stats.milestone_2x_count,
          '3x_count': stats.milestone_3x_count,
          '4x_count': stats.milestone_4x_count,
          '5x_count': stats.milestone_5x_count
        }
      };

    } catch (error) {
      console.error('Error getting overall statistics:', error);
      throw error;
    }
  }

  async stopTrackingSignal(signalId, reason = 'manual') {
    try {
      const tracking = await PerformanceTracking.findBySignal(signalId);
      if (!tracking) {
        throw new Error('Performance tracking not found');
      }

      await tracking.stopTracking();
      console.log(`Stopped tracking signal ${signalId}, reason: ${reason}`);

      return tracking;

    } catch (error) {
      console.error('Error stopping signal tracking:', error);
      throw error;
    }
  }

  async completeTrackingSignal(signalId) {
    try {
      const tracking = await PerformanceTracking.findBySignal(signalId);
      if (!tracking) {
        throw new Error('Performance tracking not found');
      }

      await tracking.completeTracking();
      console.log(`Completed tracking for signal ${signalId}`);

      return tracking;

    } catch (error) {
      console.error('Error completing signal tracking:', error);
      throw error;
    }
  }

  async cleanupOldTracking(days = 90) {
    try {
      const sql = `
        DELETE FROM performance_tracking
        WHERE last_updated <= DATE_SUB(NOW(), INTERVAL ? DAY)
        AND status IN ('stopped', 'completed')
      `;

      const database = require('../utils/database');
      const result = await database.query(sql, [days]);

      console.log(`Cleaned up ${result.affectedRows} old performance tracking records`);
      return result.affectedRows;

    } catch (error) {
      console.error('Error cleaning up old tracking:', error);
      throw error;
    }
  }
}

module.exports = new PerformanceTrackingService();
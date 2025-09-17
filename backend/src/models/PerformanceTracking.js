const database = require('../utils/database');

class PerformanceTracking {
  constructor(data = {}) {
    this.tracking_id = data.tracking_id;
    this.signal_id = data.signal_id;
    this.entry_price = data.entry_price;
    this.current_price = data.current_price;
    this.highest_price = data.highest_price || data.entry_price;
    this.lowest_price = data.lowest_price || data.entry_price;
    this.pnl_percentage = data.pnl_percentage || 0;
    this.pnl_usd = data.pnl_usd || 0;
    this.milestone_2x = data.milestone_2x || false;
    this.milestone_3x = data.milestone_3x || false;
    this.milestone_4x = data.milestone_4x || false;
    this.milestone_5x = data.milestone_5x || false;
    this.milestone_2x_at = data.milestone_2x_at;
    this.milestone_3x_at = data.milestone_3x_at;
    this.milestone_4x_at = data.milestone_4x_at;
    this.milestone_5x_at = data.milestone_5x_at;
    this.last_updated = data.last_updated;
    this.status = data.status || 'tracking';
  }

  static validate(trackingData) {
    const errors = [];

    if (!trackingData.signal_id) {
      errors.push('Signal ID is required');
    }

    if (!trackingData.entry_price || parseFloat(trackingData.entry_price) <= 0) {
      errors.push('Entry price must be a positive number');
    }

    if (!trackingData.current_price || parseFloat(trackingData.current_price) <= 0) {
      errors.push('Current price must be a positive number');
    }

    if (trackingData.status && !['tracking', 'stopped', 'completed'].includes(trackingData.status)) {
      errors.push('Status must be tracking, stopped, or completed');
    }

    return errors;
  }

  async save() {
    const validation = PerformanceTracking.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    this.calculateMetrics();

    if (this.tracking_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  calculateMetrics() {
    const entryPrice = parseFloat(this.entry_price);
    const currentPrice = parseFloat(this.current_price);

    this.pnl_percentage = ((currentPrice - entryPrice) / entryPrice) * 100;

    if (!this.highest_price || currentPrice > parseFloat(this.highest_price)) {
      this.highest_price = currentPrice;
    }

    if (!this.lowest_price || currentPrice < parseFloat(this.lowest_price)) {
      this.lowest_price = currentPrice;
    }

    const priceMultiple = currentPrice / entryPrice;

    if (priceMultiple >= 2.0 && !this.milestone_2x) {
      this.milestone_2x = true;
      this.milestone_2x_at = new Date();
    }

    if (priceMultiple >= 3.0 && !this.milestone_3x) {
      this.milestone_3x = true;
      this.milestone_3x_at = new Date();
    }

    if (priceMultiple >= 4.0 && !this.milestone_4x) {
      this.milestone_4x = true;
      this.milestone_4x_at = new Date();
    }

    if (priceMultiple >= 5.0 && !this.milestone_5x) {
      this.milestone_5x = true;
      this.milestone_5x_at = new Date();
    }
  }

  async create() {
    const sql = `
      INSERT INTO performance_tracking (
        signal_id, entry_price, current_price, highest_price, lowest_price,
        pnl_percentage, pnl_usd, milestone_2x, milestone_3x, milestone_4x,
        milestone_5x, milestone_2x_at, milestone_3x_at, milestone_4x_at,
        milestone_5x_at, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.signal_id,
      this.entry_price,
      this.current_price,
      this.highest_price,
      this.lowest_price,
      this.pnl_percentage,
      this.pnl_usd,
      this.milestone_2x,
      this.milestone_3x,
      this.milestone_4x,
      this.milestone_5x,
      this.milestone_2x_at,
      this.milestone_3x_at,
      this.milestone_4x_at,
      this.milestone_5x_at,
      this.status
    ];

    try {
      const result = await database.query(sql, params);
      this.tracking_id = result.insertId;
      return this;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY' && error.message.includes('signal_id')) {
        throw new Error('Performance tracking already exists for this signal');
      }
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE performance_tracking
      SET signal_id = ?, entry_price = ?, current_price = ?, highest_price = ?,
          lowest_price = ?, pnl_percentage = ?, pnl_usd = ?, milestone_2x = ?,
          milestone_3x = ?, milestone_4x = ?, milestone_5x = ?, milestone_2x_at = ?,
          milestone_3x_at = ?, milestone_4x_at = ?, milestone_5x_at = ?, status = ?,
          last_updated = CURRENT_TIMESTAMP
      WHERE tracking_id = ?
    `;

    const params = [
      this.signal_id,
      this.entry_price,
      this.current_price,
      this.highest_price,
      this.lowest_price,
      this.pnl_percentage,
      this.pnl_usd,
      this.milestone_2x,
      this.milestone_3x,
      this.milestone_4x,
      this.milestone_5x,
      this.milestone_2x_at,
      this.milestone_3x_at,
      this.milestone_4x_at,
      this.milestone_5x_at,
      this.status,
      this.tracking_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(trackingId) {
    const sql = 'SELECT * FROM performance_tracking WHERE tracking_id = ?';
    const trackings = await database.query(sql, [trackingId]);

    if (trackings.length === 0) {
      return null;
    }

    return new PerformanceTracking(trackings[0]);
  }

  static async findBySignal(signalId) {
    const sql = 'SELECT * FROM performance_tracking WHERE signal_id = ?';
    const trackings = await database.query(sql, [signalId]);

    if (trackings.length === 0) {
      return null;
    }

    return new PerformanceTracking(trackings[0]);
  }

  static async findActive() {
    const sql = 'SELECT * FROM performance_tracking WHERE status = ? ORDER BY last_updated DESC';
    const trackings = await database.query(sql, ['tracking']);

    return trackings.map(trackingData => new PerformanceTracking(trackingData));
  }

  static async findWithMilestones(milestone) {
    const validMilestones = ['2x', '3x', '4x', '5x'];
    if (!validMilestones.includes(milestone)) {
      throw new Error('Invalid milestone. Must be 2x, 3x, 4x, or 5x');
    }

    const sql = `SELECT * FROM performance_tracking WHERE milestone_${milestone} = true ORDER BY milestone_${milestone}_at DESC`;
    const trackings = await database.query(sql);

    return trackings.map(trackingData => new PerformanceTracking(trackingData));
  }

  static async getPerformanceStats(days = 30) {
    const sql = `
      SELECT
        COUNT(*) as total_signals,
        AVG(pnl_percentage) as avg_pnl,
        MAX(pnl_percentage) as max_pnl,
        MIN(pnl_percentage) as min_pnl,
        SUM(CASE WHEN milestone_2x = true THEN 1 ELSE 0 END) as milestone_2x_count,
        SUM(CASE WHEN milestone_3x = true THEN 1 ELSE 0 END) as milestone_3x_count,
        SUM(CASE WHEN milestone_4x = true THEN 1 ELSE 0 END) as milestone_4x_count,
        SUM(CASE WHEN milestone_5x = true THEN 1 ELSE 0 END) as milestone_5x_count,
        SUM(CASE WHEN pnl_percentage > 0 THEN 1 ELSE 0 END) as profitable_signals
      FROM performance_tracking
      WHERE last_updated >= DATE_SUB(NOW(), INTERVAL ? DAY)
    `;

    const result = await database.query(sql, [days]);
    return result[0];
  }

  async updatePrice(newPrice, usdAmount = null) {
    this.current_price = newPrice;
    if (usdAmount) {
      this.pnl_usd = usdAmount;
    }

    this.calculateMetrics();
    await this.update();

    const newMilestones = [];
    if (this.milestone_2x && !this.milestone_2x_notified) {
      newMilestones.push('2x');
    }
    if (this.milestone_3x && !this.milestone_3x_notified) {
      newMilestones.push('3x');
    }
    if (this.milestone_4x && !this.milestone_4x_notified) {
      newMilestones.push('4x');
    }
    if (this.milestone_5x && !this.milestone_5x_notified) {
      newMilestones.push('5x');
    }

    return { milestones: newMilestones, pnl: this.pnl_percentage };
  }

  async stopTracking() {
    this.status = 'stopped';
    return this.update();
  }

  async completeTracking() {
    this.status = 'completed';
    return this.update();
  }

  getNewMilestones() {
    const milestones = [];

    if (this.milestone_2x && this.milestone_2x_at) {
      const timeDiff = new Date() - new Date(this.milestone_2x_at);
      if (timeDiff < 300000) {
        milestones.push('2x');
      }
    }

    if (this.milestone_3x && this.milestone_3x_at) {
      const timeDiff = new Date() - new Date(this.milestone_3x_at);
      if (timeDiff < 300000) {
        milestones.push('3x');
      }
    }

    if (this.milestone_4x && this.milestone_4x_at) {
      const timeDiff = new Date() - new Date(this.milestone_4x_at);
      if (timeDiff < 300000) {
        milestones.push('4x');
      }
    }

    if (this.milestone_5x && this.milestone_5x_at) {
      const timeDiff = new Date() - new Date(this.milestone_5x_at);
      if (timeDiff < 300000) {
        milestones.push('5x');
      }
    }

    return milestones;
  }

  async delete() {
    if (!this.tracking_id) {
      throw new Error('Cannot delete performance tracking: no tracking_id');
    }

    const sql = 'DELETE FROM performance_tracking WHERE tracking_id = ?';
    await database.query(sql, [this.tracking_id]);
    return true;
  }

  toJSON() {
    return {
      tracking_id: this.tracking_id,
      signal_id: this.signal_id,
      entry_price: this.entry_price,
      current_price: this.current_price,
      highest_price: this.highest_price,
      lowest_price: this.lowest_price,
      pnl_percentage: this.pnl_percentage,
      pnl_usd: this.pnl_usd,
      milestone_2x: this.milestone_2x,
      milestone_3x: this.milestone_3x,
      milestone_4x: this.milestone_4x,
      milestone_5x: this.milestone_5x,
      milestone_2x_at: this.milestone_2x_at,
      milestone_3x_at: this.milestone_3x_at,
      milestone_4x_at: this.milestone_4x_at,
      milestone_5x_at: this.milestone_5x_at,
      last_updated: this.last_updated,
      status: this.status
    };
  }
}

module.exports = PerformanceTracking;
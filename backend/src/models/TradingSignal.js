const database = require('../utils/database');

class TradingSignal {
  constructor(data = {}) {
    this.signal_id = data.signal_id;
    this.user_id = data.user_id;
    this.token_id = data.token_id;
    this.smart_money_transaction_id = data.smart_money_transaction_id;
    this.signal_type = data.signal_type;
    this.entry_price = data.entry_price;
    this.target_price = data.target_price;
    this.stop_loss = data.stop_loss;
    this.confidence_score = data.confidence_score;
    this.narrative = data.narrative;
    this.market_cap_at_signal = data.market_cap_at_signal;
    this.research_data = data.research_data || {};
    this.created_at = data.created_at;
    this.expires_at = data.expires_at;
    this.status = data.status || 'pending';
    this.delivery_status = data.delivery_status || 'pending';
  }

  static validate(signalData) {
    const errors = [];

    if (!signalData.user_id) {
      errors.push('User ID is required');
    }

    if (!signalData.token_id) {
      errors.push('Token ID is required');
    }

    if (!signalData.signal_type || !['buy', 'sell', 'hold'].includes(signalData.signal_type)) {
      errors.push('Signal type must be buy, sell, or hold');
    }

    if (!signalData.entry_price || parseFloat(signalData.entry_price) <= 0) {
      errors.push('Entry price must be a positive number');
    }

    if (!signalData.confidence_score ||
        parseFloat(signalData.confidence_score) < 0.0 ||
        parseFloat(signalData.confidence_score) > 1.0) {
      errors.push('Confidence score must be between 0.0 and 1.0');
    }

    if (!signalData.narrative || signalData.narrative.length < 50 || signalData.narrative.length > 500) {
      errors.push('Narrative must be 50-500 characters');
    }

    // Business logic validations
    if (signalData.signal_type === 'buy') {
      if (signalData.target_price && parseFloat(signalData.target_price) <= parseFloat(signalData.entry_price)) {
        errors.push('Target price should be higher than entry price for buy signals');
      }
      if (signalData.stop_loss && parseFloat(signalData.stop_loss) >= parseFloat(signalData.entry_price)) {
        errors.push('Stop loss should be lower than entry price for buy signals');
      }
    }

    if (signalData.signal_type === 'sell') {
      if (signalData.target_price && parseFloat(signalData.target_price) >= parseFloat(signalData.entry_price)) {
        errors.push('Target price should be lower than entry price for sell signals');
      }
      if (signalData.stop_loss && parseFloat(signalData.stop_loss) <= parseFloat(signalData.entry_price)) {
        errors.push('Stop loss should be higher than entry price for sell signals');
      }
    }

    if (signalData.status && !['pending', 'sent', 'triggered', 'expired', 'cancelled'].includes(signalData.status)) {
      errors.push('Invalid status');
    }

    if (signalData.delivery_status && !['pending', 'delivered', 'failed', 'retry'].includes(signalData.delivery_status)) {
      errors.push('Invalid delivery status');
    }

    return errors;
  }

  async save() {
    const validation = TradingSignal.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    if (this.signal_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  async create() {
    // Set default expiration if not provided (24 hours)
    if (!this.expires_at) {
      const expiryDate = new Date();
      expiryDate.setHours(expiryDate.getHours() + 24);
      this.expires_at = expiryDate;
    }

    const sql = `
      INSERT INTO trading_signals (
        user_id, token_id, smart_money_transaction_id, signal_type,
        entry_price, target_price, stop_loss, confidence_score,
        narrative, market_cap_at_signal, research_data, expires_at,
        status, delivery_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.user_id,
      this.token_id,
      this.smart_money_transaction_id,
      this.signal_type,
      this.entry_price,
      this.target_price,
      this.stop_loss,
      this.confidence_score,
      this.narrative,
      this.market_cap_at_signal,
      JSON.stringify(this.research_data),
      this.expires_at,
      this.status,
      this.delivery_status
    ];

    try {
      const result = await database.query(sql, params);
      this.signal_id = result.insertId;
      return this;
    } catch (error) {
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE trading_signals
      SET user_id = ?, token_id = ?, smart_money_transaction_id = ?, signal_type = ?,
          entry_price = ?, target_price = ?, stop_loss = ?, confidence_score = ?,
          narrative = ?, market_cap_at_signal = ?, research_data = ?, expires_at = ?,
          status = ?, delivery_status = ?
      WHERE signal_id = ?
    `;

    const params = [
      this.user_id,
      this.token_id,
      this.smart_money_transaction_id,
      this.signal_type,
      this.entry_price,
      this.target_price,
      this.stop_loss,
      this.confidence_score,
      this.narrative,
      this.market_cap_at_signal,
      JSON.stringify(this.research_data),
      this.expires_at,
      this.status,
      this.delivery_status,
      this.signal_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(signalId) {
    const sql = 'SELECT * FROM trading_signals WHERE signal_id = ?';
    const signals = await database.query(sql, [signalId]);

    if (signals.length === 0) {
      return null;
    }

    const signalData = signals[0];
    if (signalData.research_data) {
      signalData.research_data = JSON.parse(signalData.research_data);
    }

    return new TradingSignal(signalData);
  }

  static async findByUser(userId, options = {}) {
    let sql = 'SELECT * FROM trading_signals WHERE user_id = ?';
    const params = [userId];

    if (options.status) {
      sql += ' AND status = ?';
      params.push(options.status);
    }

    if (options.signal_type) {
      sql += ' AND signal_type = ?';
      params.push(options.signal_type);
    }

    if (options.delivery_status) {
      sql += ' AND delivery_status = ?';
      params.push(options.delivery_status);
    }

    sql += ' ORDER BY created_at DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    if (options.offset) {
      sql += ' OFFSET ?';
      params.push(options.offset);
    }

    const signals = await database.query(sql, params);
    return signals.map(signalData => {
      if (signalData.research_data) {
        signalData.research_data = JSON.parse(signalData.research_data);
      }
      return new TradingSignal(signalData);
    });
  }

  static async findByToken(tokenId, options = {}) {
    let sql = 'SELECT * FROM trading_signals WHERE token_id = ?';
    const params = [tokenId];

    if (options.status) {
      sql += ' AND status = ?';
      params.push(options.status);
    }

    if (options.signal_type) {
      sql += ' AND signal_type = ?';
      params.push(options.signal_type);
    }

    sql += ' ORDER BY created_at DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const signals = await database.query(sql, params);
    return signals.map(signalData => {
      if (signalData.research_data) {
        signalData.research_data = JSON.parse(signalData.research_data);
      }
      return new TradingSignal(signalData);
    });
  }

  static async findActive(options = {}) {
    let sql = `
      SELECT * FROM trading_signals
      WHERE status IN ('pending', 'sent', 'triggered')
      AND (expires_at IS NULL OR expires_at > NOW())
    `;
    const params = [];

    if (options.user_id) {
      sql += ' AND user_id = ?';
      params.push(options.user_id);
    }

    if (options.signal_type) {
      sql += ' AND signal_type = ?';
      params.push(options.signal_type);
    }

    sql += ' ORDER BY created_at DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const signals = await database.query(sql, params);
    return signals.map(signalData => {
      if (signalData.research_data) {
        signalData.research_data = JSON.parse(signalData.research_data);
      }
      return new TradingSignal(signalData);
    });
  }

  static async findExpired() {
    const sql = `
      SELECT * FROM trading_signals
      WHERE expires_at <= NOW() AND status NOT IN ('expired', 'cancelled', 'triggered')
    `;

    const signals = await database.query(sql);
    return signals.map(signalData => {
      if (signalData.research_data) {
        signalData.research_data = JSON.parse(signalData.research_data);
      }
      return new TradingSignal(signalData);
    });
  }

  static async countByUser(userId, hours = 24) {
    const sql = `
      SELECT COUNT(*) as signal_count
      FROM trading_signals
      WHERE user_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? HOUR)
    `;

    const result = await database.query(sql, [userId, hours]);
    return result[0].signal_count;
  }

  async updateStatus(status) {
    if (!['pending', 'sent', 'triggered', 'expired', 'cancelled'].includes(status)) {
      throw new Error('Invalid status');
    }

    this.status = status;
    const sql = 'UPDATE trading_signals SET status = ? WHERE signal_id = ?';
    await database.query(sql, [status, this.signal_id]);
    return this;
  }

  async updateDeliveryStatus(deliveryStatus) {
    if (!['pending', 'delivered', 'failed', 'retry'].includes(deliveryStatus)) {
      throw new Error('Invalid delivery status');
    }

    this.delivery_status = deliveryStatus;
    const sql = 'UPDATE trading_signals SET delivery_status = ? WHERE signal_id = ?';
    await database.query(sql, [deliveryStatus, this.signal_id]);
    return this;
  }

  async markAsExpired() {
    return this.updateStatus('expired');
  }

  async delete() {
    if (!this.signal_id) {
      throw new Error('Cannot delete signal: no signal_id');
    }

    const sql = 'DELETE FROM trading_signals WHERE signal_id = ?';
    await database.query(sql, [this.signal_id]);
    return true;
  }

  toJSON() {
    return {
      signal_id: this.signal_id,
      user_id: this.user_id,
      token_id: this.token_id,
      smart_money_transaction_id: this.smart_money_transaction_id,
      signal_type: this.signal_type,
      entry_price: this.entry_price,
      target_price: this.target_price,
      stop_loss: this.stop_loss,
      confidence_score: this.confidence_score,
      narrative: this.narrative,
      market_cap_at_signal: this.market_cap_at_signal,
      research_data: this.research_data,
      created_at: this.created_at,
      expires_at: this.expires_at,
      status: this.status,
      delivery_status: this.delivery_status
    };
  }
}

module.exports = TradingSignal;
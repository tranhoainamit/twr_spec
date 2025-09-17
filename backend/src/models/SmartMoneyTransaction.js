const database = require('../utils/database');

class SmartMoneyTransaction {
  constructor(data = {}) {
    this.transaction_id = data.transaction_id;
    this.channel_id = data.channel_id;
    this.wallet_address = data.wallet_address;
    this.token_contract = data.token_contract;
    this.transaction_type = data.transaction_type;
    this.amount_usd = data.amount_usd;
    this.token_amount = data.token_amount;
    this.transaction_hash = data.transaction_hash;
    this.pnl_usd = data.pnl_usd;
    this.timestamp = data.timestamp;
    this.confidence_score = data.confidence_score;
    this.raw_message = data.raw_message;
    this.processed_at = data.processed_at;
  }

  static validate(transactionData) {
    const errors = [];

    if (!transactionData.channel_id) {
      errors.push('Channel ID is required');
    }

    if (!transactionData.wallet_address || !/^0x[a-fA-F0-9]{40}$/.test(transactionData.wallet_address)) {
      errors.push('Valid wallet address is required (0x + 40 hex characters)');
    }

    if (!transactionData.token_contract || !/^0x[a-fA-F0-9]{40}$/.test(transactionData.token_contract)) {
      errors.push('Valid token contract address is required (0x + 40 hex characters)');
    }

    if (!transactionData.transaction_type || !['buy', 'sell'].includes(transactionData.transaction_type)) {
      errors.push('Transaction type must be buy or sell');
    }

    if (!transactionData.amount_usd || parseFloat(transactionData.amount_usd) <= 0) {
      errors.push('Amount USD must be a positive number');
    }

    if (!transactionData.timestamp) {
      errors.push('Timestamp is required');
    }

    if (!transactionData.confidence_score ||
        parseFloat(transactionData.confidence_score) < 0.0 ||
        parseFloat(transactionData.confidence_score) > 1.0) {
      errors.push('Confidence score must be between 0.0 and 1.0');
    }

    if (transactionData.transaction_hash && !/^0x[a-fA-F0-9]{64}$/.test(transactionData.transaction_hash)) {
      errors.push('Transaction hash must be valid (0x + 64 hex characters)');
    }

    return errors;
  }

  async save() {
    const validation = SmartMoneyTransaction.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    if (this.transaction_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  async create() {
    const sql = `
      INSERT INTO smart_money_transactions (
        channel_id, wallet_address, token_contract, transaction_type,
        amount_usd, token_amount, transaction_hash, pnl_usd,
        timestamp, confidence_score, raw_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.channel_id,
      this.wallet_address,
      this.token_contract,
      this.transaction_type,
      this.amount_usd,
      this.token_amount,
      this.transaction_hash,
      this.pnl_usd,
      this.timestamp,
      this.confidence_score,
      this.raw_message
    ];

    try {
      const result = await database.query(sql, params);
      this.transaction_id = result.insertId;
      return this;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY' && error.message.includes('transaction_hash')) {
        throw new Error('Transaction hash already exists');
      }
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE smart_money_transactions
      SET channel_id = ?, wallet_address = ?, token_contract = ?, transaction_type = ?,
          amount_usd = ?, token_amount = ?, transaction_hash = ?, pnl_usd = ?,
          timestamp = ?, confidence_score = ?, raw_message = ?
      WHERE transaction_id = ?
    `;

    const params = [
      this.channel_id,
      this.wallet_address,
      this.token_contract,
      this.transaction_type,
      this.amount_usd,
      this.token_amount,
      this.transaction_hash,
      this.pnl_usd,
      this.timestamp,
      this.confidence_score,
      this.raw_message,
      this.transaction_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(transactionId) {
    const sql = 'SELECT * FROM smart_money_transactions WHERE transaction_id = ?';
    const transactions = await database.query(sql, [transactionId]);

    if (transactions.length === 0) {
      return null;
    }

    return new SmartMoneyTransaction(transactions[0]);
  }

  static async findByWallet(walletAddress, options = {}) {
    let sql = 'SELECT * FROM smart_money_transactions WHERE wallet_address = ?';
    const params = [walletAddress];

    if (options.token_contract) {
      sql += ' AND token_contract = ?';
      params.push(options.token_contract);
    }

    if (options.transaction_type) {
      sql += ' AND transaction_type = ?';
      params.push(options.transaction_type);
    }

    sql += ' ORDER BY timestamp DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const transactions = await database.query(sql, params);
    return transactions.map(txData => new SmartMoneyTransaction(txData));
  }

  static async findByToken(tokenContract, options = {}) {
    let sql = 'SELECT * FROM smart_money_transactions WHERE token_contract = ?';
    const params = [tokenContract];

    if (options.transaction_type) {
      sql += ' AND transaction_type = ?';
      params.push(options.transaction_type);
    }

    if (options.min_amount) {
      sql += ' AND amount_usd >= ?';
      params.push(options.min_amount);
    }

    if (options.min_confidence) {
      sql += ' AND confidence_score >= ?';
      params.push(options.min_confidence);
    }

    sql += ' ORDER BY timestamp DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const transactions = await database.query(sql, params);
    return transactions.map(txData => new SmartMoneyTransaction(txData));
  }

  static async findRecent(options = {}) {
    let sql = 'SELECT * FROM smart_money_transactions';
    const params = [];
    const conditions = [];

    if (options.channel_id) {
      conditions.push('channel_id = ?');
      params.push(options.channel_id);
    }

    if (options.transaction_type) {
      conditions.push('transaction_type = ?');
      params.push(options.transaction_type);
    }

    if (options.min_confidence) {
      conditions.push('confidence_score >= ?');
      params.push(options.min_confidence);
    }

    if (options.min_amount) {
      conditions.push('amount_usd >= ?');
      params.push(options.min_amount);
    }

    if (options.hours_ago) {
      conditions.push('timestamp >= DATE_SUB(NOW(), INTERVAL ? HOUR)');
      params.push(options.hours_ago);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY timestamp DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const transactions = await database.query(sql, params);
    return transactions.map(txData => new SmartMoneyTransaction(txData));
  }

  static async getUniqueWalletCount(tokenContract, hours = 24) {
    const sql = `
      SELECT COUNT(DISTINCT wallet_address) as unique_wallets
      FROM smart_money_transactions
      WHERE token_contract = ? AND timestamp >= DATE_SUB(NOW(), INTERVAL ? HOUR)
    `;

    const result = await database.query(sql, [tokenContract, hours]);
    return result[0].unique_wallets;
  }

  static async getTotalVolume(tokenContract, hours = 24) {
    const sql = `
      SELECT SUM(amount_usd) as total_volume
      FROM smart_money_transactions
      WHERE token_contract = ? AND timestamp >= DATE_SUB(NOW(), INTERVAL ? HOUR)
    `;

    const result = await database.query(sql, [tokenContract, hours]);
    return parseFloat(result[0].total_volume) || 0;
  }

  async delete() {
    if (!this.transaction_id) {
      throw new Error('Cannot delete transaction: no transaction_id');
    }

    const sql = 'DELETE FROM smart_money_transactions WHERE transaction_id = ?';
    await database.query(sql, [this.transaction_id]);
    return true;
  }

  toJSON() {
    return {
      transaction_id: this.transaction_id,
      channel_id: this.channel_id,
      wallet_address: this.wallet_address,
      token_contract: this.token_contract,
      transaction_type: this.transaction_type,
      amount_usd: this.amount_usd,
      token_amount: this.token_amount,
      transaction_hash: this.transaction_hash,
      pnl_usd: this.pnl_usd,
      timestamp: this.timestamp,
      confidence_score: this.confidence_score,
      raw_message: this.raw_message,
      processed_at: this.processed_at
    };
  }
}

module.exports = SmartMoneyTransaction;
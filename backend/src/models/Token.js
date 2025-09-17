const database = require('../utils/database');

class Token {
  constructor(data = {}) {
    this.token_id = data.token_id;
    this.contract_address = data.contract_address;
    this.symbol = data.symbol;
    this.name = data.name;
    this.chain_id = data.chain_id;
    this.decimals = data.decimals || 18;
    this.total_supply = data.total_supply;
    this.current_price_usd = data.current_price_usd;
    this.market_cap_usd = data.market_cap_usd;
    this.volume_24h_usd = data.volume_24h_usd;
    this.price_change_24h = data.price_change_24h;
    this.liquidity_usd = data.liquidity_usd;
    this.created_at = data.created_at;
    this.last_updated = data.last_updated;
    this.status = data.status || 'unknown';
  }

  static validate(tokenData) {
    const errors = [];

    if (!tokenData.contract_address || !/^0x[a-fA-F0-9]{40}$/.test(tokenData.contract_address)) {
      errors.push('Valid contract address is required (0x + 40 hex characters)');
    }

    if (!tokenData.symbol || tokenData.symbol.length < 1 || tokenData.symbol.length > 20) {
      errors.push('Symbol must be 1-20 characters');
    }

    if (!tokenData.chain_id || isNaN(tokenData.chain_id) || tokenData.chain_id <= 0) {
      errors.push('Valid chain ID is required');
    }

    if (tokenData.decimals !== undefined && (isNaN(tokenData.decimals) || tokenData.decimals < 0 || tokenData.decimals > 255)) {
      errors.push('Decimals must be between 0 and 255');
    }

    if (tokenData.current_price_usd !== undefined && parseFloat(tokenData.current_price_usd) < 0) {
      errors.push('Current price must be non-negative');
    }

    if (tokenData.market_cap_usd !== undefined && parseFloat(tokenData.market_cap_usd) < 0) {
      errors.push('Market cap must be non-negative');
    }

    if (tokenData.volume_24h_usd !== undefined && parseFloat(tokenData.volume_24h_usd) < 0) {
      errors.push('Volume must be non-negative');
    }

    if (tokenData.liquidity_usd !== undefined && parseFloat(tokenData.liquidity_usd) < 0) {
      errors.push('Liquidity must be non-negative');
    }

    if (tokenData.status && !['active', 'delisted', 'scam', 'unknown'].includes(tokenData.status)) {
      errors.push('Status must be active, delisted, scam, or unknown');
    }

    return errors;
  }

  async save() {
    const validation = Token.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    if (this.token_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  async create() {
    const sql = `
      INSERT INTO tokens (
        contract_address, symbol, name, chain_id, decimals, total_supply,
        current_price_usd, market_cap_usd, volume_24h_usd, price_change_24h,
        liquidity_usd, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.contract_address,
      this.symbol,
      this.name,
      this.chain_id,
      this.decimals,
      this.total_supply,
      this.current_price_usd,
      this.market_cap_usd,
      this.volume_24h_usd,
      this.price_change_24h,
      this.liquidity_usd,
      this.status
    ];

    try {
      const result = await database.query(sql, params);
      this.token_id = result.insertId;
      return this;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY' && error.message.includes('unique_contract_chain')) {
        throw new Error('Token with this contract address and chain ID already exists');
      }
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE tokens
      SET contract_address = ?, symbol = ?, name = ?, chain_id = ?, decimals = ?,
          total_supply = ?, current_price_usd = ?, market_cap_usd = ?, volume_24h_usd = ?,
          price_change_24h = ?, liquidity_usd = ?, status = ?, last_updated = CURRENT_TIMESTAMP
      WHERE token_id = ?
    `;

    const params = [
      this.contract_address,
      this.symbol,
      this.name,
      this.chain_id,
      this.decimals,
      this.total_supply,
      this.current_price_usd,
      this.market_cap_usd,
      this.volume_24h_usd,
      this.price_change_24h,
      this.liquidity_usd,
      this.status,
      this.token_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(tokenId) {
    const sql = 'SELECT * FROM tokens WHERE token_id = ?';
    const tokens = await database.query(sql, [tokenId]);

    if (tokens.length === 0) {
      return null;
    }

    return new Token(tokens[0]);
  }

  static async findByContract(contractAddress, chainId) {
    const sql = 'SELECT * FROM tokens WHERE contract_address = ? AND chain_id = ?';
    const tokens = await database.query(sql, [contractAddress, chainId]);

    if (tokens.length === 0) {
      return null;
    }

    return new Token(tokens[0]);
  }

  static async findBySymbol(symbol, options = {}) {
    let sql = 'SELECT * FROM tokens WHERE symbol = ?';
    const params = [symbol];

    if (options.chain_id) {
      sql += ' AND chain_id = ?';
      params.push(options.chain_id);
    }

    if (options.status) {
      sql += ' AND status = ?';
      params.push(options.status);
    }

    sql += ' ORDER BY market_cap_usd DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const tokens = await database.query(sql, params);
    return tokens.map(tokenData => new Token(tokenData));
  }

  static async findAll(options = {}) {
    let sql = 'SELECT * FROM tokens';
    const params = [];
    const conditions = [];

    if (options.status) {
      conditions.push('status = ?');
      params.push(options.status);
    }

    if (options.chain_id) {
      conditions.push('chain_id = ?');
      params.push(options.chain_id);
    }

    if (options.min_market_cap) {
      conditions.push('market_cap_usd >= ?');
      params.push(options.min_market_cap);
    }

    if (options.max_market_cap) {
      conditions.push('market_cap_usd <= ?');
      params.push(options.max_market_cap);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY market_cap_usd DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    if (options.offset) {
      sql += ' OFFSET ?';
      params.push(options.offset);
    }

    const tokens = await database.query(sql, params);
    return tokens.map(tokenData => new Token(tokenData));
  }

  async updatePrice(priceData) {
    this.current_price_usd = priceData.current_price_usd;
    this.market_cap_usd = priceData.market_cap_usd;
    this.volume_24h_usd = priceData.volume_24h_usd;
    this.price_change_24h = priceData.price_change_24h;
    this.liquidity_usd = priceData.liquidity_usd;

    const sql = `
      UPDATE tokens
      SET current_price_usd = ?, market_cap_usd = ?, volume_24h_usd = ?,
          price_change_24h = ?, liquidity_usd = ?, last_updated = CURRENT_TIMESTAMP
      WHERE token_id = ?
    `;

    const params = [
      this.current_price_usd,
      this.market_cap_usd,
      this.volume_24h_usd,
      this.price_change_24h,
      this.liquidity_usd,
      this.token_id
    ];

    await database.query(sql, params);
    return this;
  }

  async updateStatus(status) {
    if (!['active', 'delisted', 'scam', 'unknown'].includes(status)) {
      throw new Error('Invalid status');
    }

    this.status = status;
    const sql = 'UPDATE tokens SET status = ?, last_updated = CURRENT_TIMESTAMP WHERE token_id = ?';
    await database.query(sql, [status, this.token_id]);
    return this;
  }

  static async findOrCreate(contractAddress, chainId, tokenData = {}) {
    let token = await Token.findByContract(contractAddress, chainId);

    if (!token) {
      const newTokenData = {
        contract_address: contractAddress,
        chain_id: chainId,
        ...tokenData
      };

      token = new Token(newTokenData);
      await token.save();
    }

    return token;
  }

  static async findStale(hours = 1) {
    const sql = `
      SELECT * FROM tokens
      WHERE last_updated <= DATE_SUB(NOW(), INTERVAL ? HOUR)
      AND status = 'active'
      ORDER BY market_cap_usd DESC
    `;

    const tokens = await database.query(sql, [hours]);
    return tokens.map(tokenData => new Token(tokenData));
  }

  static async searchByName(searchTerm, options = {}) {
    let sql = `
      SELECT * FROM tokens
      WHERE (name LIKE ? OR symbol LIKE ?)
      AND status != 'scam'
    `;

    const searchPattern = `%${searchTerm}%`;
    const params = [searchPattern, searchPattern];

    if (options.chain_id) {
      sql += ' AND chain_id = ?';
      params.push(options.chain_id);
    }

    sql += ' ORDER BY market_cap_usd DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const tokens = await database.query(sql, params);
    return tokens.map(tokenData => new Token(tokenData));
  }

  calculateMarketCap() {
    if (this.current_price_usd && this.total_supply) {
      return parseFloat(this.current_price_usd) * parseFloat(this.total_supply);
    }
    return this.market_cap_usd;
  }

  async delete() {
    if (!this.token_id) {
      throw new Error('Cannot delete token: no token_id');
    }

    const sql = 'DELETE FROM tokens WHERE token_id = ?';
    await database.query(sql, [this.token_id]);
    return true;
  }

  toJSON() {
    return {
      token_id: this.token_id,
      contract_address: this.contract_address,
      symbol: this.symbol,
      name: this.name,
      chain_id: this.chain_id,
      decimals: this.decimals,
      total_supply: this.total_supply,
      current_price_usd: this.current_price_usd,
      market_cap_usd: this.market_cap_usd,
      volume_24h_usd: this.volume_24h_usd,
      price_change_24h: this.price_change_24h,
      liquidity_usd: this.liquidity_usd,
      created_at: this.created_at,
      last_updated: this.last_updated,
      status: this.status
    };
  }
}

module.exports = Token;
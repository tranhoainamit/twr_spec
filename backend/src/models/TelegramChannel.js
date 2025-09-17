const database = require('../utils/database');

class TelegramChannel {
  constructor(data = {}) {
    this.channel_id = data.channel_id;
    this.channel_name = data.channel_name;
    this.telegram_channel_id = data.telegram_channel_id;
    this.channel_type = data.channel_type;
    this.expected_daily_volume = data.expected_daily_volume || 0;
    this.last_message_id = data.last_message_id;
    this.status = data.status || 'active';
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
  }

  static validate(channelData) {
    const errors = [];

    if (!channelData.channel_name || channelData.channel_name.trim().length === 0) {
      errors.push('Channel name is required');
    }

    if (!channelData.telegram_channel_id) {
      errors.push('Telegram channel ID is required');
    }

    if (!channelData.channel_type || !['off_chain_news', 'smart_money_activity'].includes(channelData.channel_type)) {
      errors.push('Channel type must be off_chain_news or smart_money_activity');
    }

    if (channelData.expected_daily_volume !== undefined &&
        (isNaN(channelData.expected_daily_volume) || channelData.expected_daily_volume < 0)) {
      errors.push('Expected daily volume must be a non-negative number');
    }

    if (channelData.status && !['active', 'inactive', 'error'].includes(channelData.status)) {
      errors.push('Status must be active, inactive, or error');
    }

    return errors;
  }

  async save() {
    const validation = TelegramChannel.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    if (this.channel_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  async create() {
    const sql = `
      INSERT INTO telegram_channels (channel_name, telegram_channel_id, channel_type,
                                   expected_daily_volume, last_message_id, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.channel_name,
      this.telegram_channel_id,
      this.channel_type,
      this.expected_daily_volume,
      this.last_message_id,
      this.status
    ];

    try {
      const result = await database.query(sql, params);
      this.channel_id = result.insertId;
      return this;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY' && error.message.includes('telegram_channel_id')) {
        throw new Error('Telegram channel ID already exists');
      }
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE telegram_channels
      SET channel_name = ?, telegram_channel_id = ?, channel_type = ?,
          expected_daily_volume = ?, last_message_id = ?, status = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE channel_id = ?
    `;

    const params = [
      this.channel_name,
      this.telegram_channel_id,
      this.channel_type,
      this.expected_daily_volume,
      this.last_message_id,
      this.status,
      this.channel_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(channelId) {
    const sql = 'SELECT * FROM telegram_channels WHERE channel_id = ?';
    const channels = await database.query(sql, [channelId]);

    if (channels.length === 0) {
      return null;
    }

    return new TelegramChannel(channels[0]);
  }

  static async findByTelegramId(telegramChannelId) {
    const sql = 'SELECT * FROM telegram_channels WHERE telegram_channel_id = ?';
    const channels = await database.query(sql, [telegramChannelId]);

    if (channels.length === 0) {
      return null;
    }

    return new TelegramChannel(channels[0]);
  }

  static async findByType(channelType) {
    const sql = 'SELECT * FROM telegram_channels WHERE channel_type = ? AND status = ?';
    const channels = await database.query(sql, [channelType, 'active']);

    return channels.map(channelData => new TelegramChannel(channelData));
  }

  static async findAll(options = {}) {
    let sql = 'SELECT * FROM telegram_channels';
    const params = [];
    const conditions = [];

    if (options.status) {
      conditions.push('status = ?');
      params.push(options.status);
    }

    if (options.channel_type) {
      conditions.push('channel_type = ?');
      params.push(options.channel_type);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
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

    const channels = await database.query(sql, params);
    return channels.map(channelData => new TelegramChannel(channelData));
  }

  async updateLastMessageId(messageId) {
    this.last_message_id = messageId;
    const sql = 'UPDATE telegram_channels SET last_message_id = ?, updated_at = CURRENT_TIMESTAMP WHERE channel_id = ?';
    await database.query(sql, [messageId, this.channel_id]);
    return this;
  }

  async updateStatus(status) {
    if (!['active', 'inactive', 'error'].includes(status)) {
      throw new Error('Invalid status');
    }

    this.status = status;
    const sql = 'UPDATE telegram_channels SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE channel_id = ?';
    await database.query(sql, [status, this.channel_id]);
    return this;
  }

  async delete() {
    if (!this.channel_id) {
      throw new Error('Cannot delete channel: no channel_id');
    }

    const sql = 'DELETE FROM telegram_channels WHERE channel_id = ?';
    await database.query(sql, [this.channel_id]);
    return true;
  }

  toJSON() {
    return {
      channel_id: this.channel_id,
      channel_name: this.channel_name,
      telegram_channel_id: this.telegram_channel_id,
      channel_type: this.channel_type,
      expected_daily_volume: this.expected_daily_volume,
      last_message_id: this.last_message_id,
      status: this.status,
      created_at: this.created_at,
      updated_at: this.updated_at
    };
  }
}

module.exports = TelegramChannel;
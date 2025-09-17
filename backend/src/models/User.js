const database = require('../utils/database');

class User {
  constructor(data = {}) {
    this.user_id = data.user_id;
    this.username = data.username;
    this.email = data.email;
    this.telegram_user_id = data.telegram_user_id;
    this.subscription_tier = data.subscription_tier || 'free';
    this.preferences = data.preferences || {};
    this.timezone = data.timezone || 'UTC';
    this.created_at = data.created_at;
    this.last_active = data.last_active;
    this.status = data.status || 'active';
  }

  static validate(userData) {
    const errors = [];

    if (!userData.username || userData.username.length < 3 || userData.username.length > 50) {
      errors.push('Username must be 3-50 characters');
    }

    if (!/^[a-zA-Z0-9]+$/.test(userData.username)) {
      errors.push('Username must be alphanumeric');
    }

    if (!userData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userData.email)) {
      errors.push('Valid email is required');
    }

    if (!userData.telegram_user_id) {
      errors.push('Telegram user ID is required');
    }

    if (userData.subscription_tier && !['free', 'premium', 'enterprise'].includes(userData.subscription_tier)) {
      errors.push('Invalid subscription tier');
    }

    return errors;
  }

  async save() {
    const validation = User.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    if (this.user_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  async create() {
    const sql = `
      INSERT INTO users (username, email, telegram_user_id, subscription_tier, preferences, timezone, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.username,
      this.email,
      this.telegram_user_id,
      this.subscription_tier,
      JSON.stringify(this.preferences),
      this.timezone,
      this.status
    ];

    try {
      const result = await database.query(sql, params);
      this.user_id = result.insertId;
      return this;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        if (error.message.includes('username')) {
          throw new Error('Username already exists');
        }
        if (error.message.includes('email')) {
          throw new Error('Email already exists');
        }
        if (error.message.includes('telegram_user_id')) {
          throw new Error('Telegram user ID already exists');
        }
      }
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE users
      SET username = ?, email = ?, telegram_user_id = ?, subscription_tier = ?,
          preferences = ?, timezone = ?, status = ?, last_active = CURRENT_TIMESTAMP
      WHERE user_id = ?
    `;

    const params = [
      this.username,
      this.email,
      this.telegram_user_id,
      this.subscription_tier,
      JSON.stringify(this.preferences),
      this.timezone,
      this.status,
      this.user_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(userId) {
    const sql = 'SELECT * FROM users WHERE user_id = ?';
    const users = await database.query(sql, [userId]);

    if (users.length === 0) {
      return null;
    }

    const userData = users[0];
    if (userData.preferences) {
      userData.preferences = JSON.parse(userData.preferences);
    }

    return new User(userData);
  }

  static async findByTelegramId(telegramUserId) {
    const sql = 'SELECT * FROM users WHERE telegram_user_id = ?';
    const users = await database.query(sql, [telegramUserId]);

    if (users.length === 0) {
      return null;
    }

    const userData = users[0];
    if (userData.preferences) {
      userData.preferences = JSON.parse(userData.preferences);
    }

    return new User(userData);
  }

  static async findByEmail(email) {
    const sql = 'SELECT * FROM users WHERE email = ?';
    const users = await database.query(sql, [email]);

    if (users.length === 0) {
      return null;
    }

    const userData = users[0];
    if (userData.preferences) {
      userData.preferences = JSON.parse(userData.preferences);
    }

    return new User(userData);
  }

  static async findAll(options = {}) {
    let sql = 'SELECT * FROM users';
    const params = [];
    const conditions = [];

    if (options.status) {
      conditions.push('status = ?');
      params.push(options.status);
    }

    if (options.subscription_tier) {
      conditions.push('subscription_tier = ?');
      params.push(options.subscription_tier);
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

    const users = await database.query(sql, params);
    return users.map(userData => {
      if (userData.preferences) {
        userData.preferences = JSON.parse(userData.preferences);
      }
      return new User(userData);
    });
  }

  async delete() {
    if (!this.user_id) {
      throw new Error('Cannot delete user: no user_id');
    }

    const sql = 'DELETE FROM users WHERE user_id = ?';
    await database.query(sql, [this.user_id]);
    return true;
  }

  toJSON() {
    return {
      user_id: this.user_id,
      username: this.username,
      email: this.email,
      telegram_user_id: this.telegram_user_id,
      subscription_tier: this.subscription_tier,
      preferences: this.preferences,
      timezone: this.timezone,
      created_at: this.created_at,
      last_active: this.last_active,
      status: this.status
    };
  }
}

module.exports = User;
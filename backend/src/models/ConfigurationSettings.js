const database = require('../utils/database');

class ConfigurationSettings {
  constructor(data = {}) {
    this.config_id = data.config_id;
    this.setting_key = data.setting_key;
    this.setting_value = data.setting_value;
    this.setting_type = data.setting_type;
    this.description = data.description;
    this.category = data.category;
    this.is_encrypted = data.is_encrypted || false;
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
  }

  static validate(configData) {
    const errors = [];

    if (!configData.setting_key || configData.setting_key.trim().length === 0) {
      errors.push('Setting key is required');
    }

    if (!/^[a-zA-Z0-9_\.]+$/.test(configData.setting_key)) {
      errors.push('Setting key must contain only alphanumeric characters, underscores, and dots');
    }

    if (!configData.setting_value && configData.setting_value !== 0 && configData.setting_value !== false) {
      errors.push('Setting value is required');
    }

    if (!configData.setting_type || !['string', 'number', 'boolean', 'json', 'encrypted'].includes(configData.setting_type)) {
      errors.push('Setting type must be string, number, boolean, json, or encrypted');
    }

    if (!configData.category || !['system', 'telegram', 'database', 'api', 'trading', 'security'].includes(configData.category)) {
      errors.push('Category must be system, telegram, database, api, trading, or security');
    }

    if (configData.description && configData.description.length > 500) {
      errors.push('Description must be 500 characters or less');
    }

    return errors;
  }

  async save() {
    const validation = ConfigurationSettings.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    this.processValue();

    if (this.config_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  processValue() {
    if (this.setting_type === 'encrypted') {
      this.is_encrypted = true;
    }

    if (this.setting_type === 'number') {
      this.setting_value = parseFloat(this.setting_value);
    }

    if (this.setting_type === 'boolean') {
      this.setting_value = Boolean(this.setting_value);
    }

    if (this.setting_type === 'json' && typeof this.setting_value === 'object') {
      this.setting_value = JSON.stringify(this.setting_value);
    }
  }

  async create() {
    const sql = `
      INSERT INTO configuration_settings (setting_key, setting_value, setting_type, description, category, is_encrypted)
      VALUES (?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.setting_key,
      this.setting_value,
      this.setting_type,
      this.description,
      this.category,
      this.is_encrypted
    ];

    try {
      const result = await database.query(sql, params);
      this.config_id = result.insertId;
      return this;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY' && error.message.includes('setting_key')) {
        throw new Error('Setting key already exists');
      }
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE configuration_settings
      SET setting_value = ?, setting_type = ?, description = ?, category = ?,
          is_encrypted = ?, updated_at = CURRENT_TIMESTAMP
      WHERE config_id = ?
    `;

    const params = [
      this.setting_value,
      this.setting_type,
      this.description,
      this.category,
      this.is_encrypted,
      this.config_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(configId) {
    const sql = 'SELECT * FROM configuration_settings WHERE config_id = ?';
    const configs = await database.query(sql, [configId]);

    if (configs.length === 0) {
      return null;
    }

    return new ConfigurationSettings(configs[0]);
  }

  static async findByKey(settingKey) {
    const sql = 'SELECT * FROM configuration_settings WHERE setting_key = ?';
    const configs = await database.query(sql, [settingKey]);

    if (configs.length === 0) {
      return null;
    }

    const config = new ConfigurationSettings(configs[0]);
    return config.getValue();
  }

  static async findByCategory(category) {
    const sql = 'SELECT * FROM configuration_settings WHERE category = ? ORDER BY setting_key ASC';
    const configs = await database.query(sql, [category]);

    const settings = {};
    configs.forEach(configData => {
      const config = new ConfigurationSettings(configData);
      settings[config.setting_key] = config.getValue();
    });

    return settings;
  }

  static async findAll(options = {}) {
    let sql = 'SELECT * FROM configuration_settings';
    const params = [];
    const conditions = [];

    if (options.category) {
      conditions.push('category = ?');
      params.push(options.category);
    }

    if (options.setting_type) {
      conditions.push('setting_type = ?');
      params.push(options.setting_type);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY category ASC, setting_key ASC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const configs = await database.query(sql, params);
    return configs.map(configData => new ConfigurationSettings(configData));
  }

  getValue() {
    if (this.setting_type === 'number') {
      return parseFloat(this.setting_value);
    }

    if (this.setting_type === 'boolean') {
      return this.setting_value === true || this.setting_value === 'true' || this.setting_value === 1;
    }

    if (this.setting_type === 'json') {
      try {
        return JSON.parse(this.setting_value);
      } catch (error) {
        return this.setting_value;
      }
    }

    return this.setting_value;
  }

  static async setValue(settingKey, value, settingType = 'string', category = 'system', description = null) {
    let config = await ConfigurationSettings.findByKeyRaw(settingKey);

    if (config) {
      config.setting_value = value;
      config.setting_type = settingType;
      config.category = category;
      if (description) {
        config.description = description;
      }
      return config.save();
    } else {
      config = new ConfigurationSettings({
        setting_key: settingKey,
        setting_value: value,
        setting_type: settingType,
        category: category,
        description: description
      });
      return config.save();
    }
  }

  static async findByKeyRaw(settingKey) {
    const sql = 'SELECT * FROM configuration_settings WHERE setting_key = ?';
    const configs = await database.query(sql, [settingKey]);

    if (configs.length === 0) {
      return null;
    }

    return new ConfigurationSettings(configs[0]);
  }

  static async getSystemDefaults() {
    return {
      'telegram.bot_token': {
        value: null,
        type: 'encrypted',
        category: 'telegram',
        description: 'Telegram Bot API Token'
      },
      'telegram.webhook_url': {
        value: null,
        type: 'string',
        category: 'telegram',
        description: 'Telegram Webhook URL'
      },
      'database.max_connections': {
        value: 10,
        type: 'number',
        category: 'database',
        description: 'Maximum database connections'
      },
      'trading.min_confidence_score': {
        value: 0.7,
        type: 'number',
        category: 'trading',
        description: 'Minimum confidence score for signals'
      },
      'trading.max_signals_per_hour': {
        value: 5,
        type: 'number',
        category: 'trading',
        description: 'Maximum signals generated per hour'
      },
      'trading.signal_expiry_hours': {
        value: 24,
        type: 'number',
        category: 'trading',
        description: 'Signal expiry time in hours'
      },
      'api.rate_limit_requests': {
        value: 100,
        type: 'number',
        category: 'api',
        description: 'API rate limit requests per minute'
      },
      'system.maintenance_mode': {
        value: false,
        type: 'boolean',
        category: 'system',
        description: 'System maintenance mode'
      }
    };
  }

  static async initializeDefaults() {
    const defaults = await ConfigurationSettings.getSystemDefaults();

    for (const [key, config] of Object.entries(defaults)) {
      const existing = await ConfigurationSettings.findByKeyRaw(key);
      if (!existing) {
        await ConfigurationSettings.setValue(
          key,
          config.value,
          config.type,
          config.category,
          config.description
        );
      }
    }
  }

  async delete() {
    if (!this.config_id) {
      throw new Error('Cannot delete configuration: no config_id');
    }

    const sql = 'DELETE FROM configuration_settings WHERE config_id = ?';
    await database.query(sql, [this.config_id]);
    return true;
  }

  toJSON() {
    return {
      config_id: this.config_id,
      setting_key: this.setting_key,
      setting_value: this.is_encrypted ? '[ENCRYPTED]' : this.setting_value,
      setting_type: this.setting_type,
      description: this.description,
      category: this.category,
      is_encrypted: this.is_encrypted,
      created_at: this.created_at,
      updated_at: this.updated_at
    };
  }
}

module.exports = ConfigurationSettings;
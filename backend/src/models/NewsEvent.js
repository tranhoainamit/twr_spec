const database = require('../utils/database');

class NewsEvent {
  constructor(data = {}) {
    this.news_id = data.news_id;
    this.channel_id = data.channel_id;
    this.event_type = data.event_type;
    this.title = data.title;
    this.content = data.content;
    this.sentiment = data.sentiment;
    this.impact_score = data.impact_score;
    this.related_tokens = data.related_tokens || [];
    this.timestamp = data.timestamp;
    this.source_message_id = data.source_message_id;
    this.processed_at = data.processed_at;
    this.status = data.status || 'unprocessed';
  }

  static validate(newsData) {
    const errors = [];

    if (!newsData.channel_id) {
      errors.push('Channel ID is required');
    }

    if (!newsData.event_type || !['token_launch', 'partnership', 'listing', 'burn', 'airdrop', 'hack', 'regulation'].includes(newsData.event_type)) {
      errors.push('Event type must be token_launch, partnership, listing, burn, airdrop, hack, or regulation');
    }

    if (!newsData.title || newsData.title.length < 5 || newsData.title.length > 200) {
      errors.push('Title must be 5-200 characters');
    }

    if (!newsData.content || newsData.content.length < 20 || newsData.content.length > 2000) {
      errors.push('Content must be 20-2000 characters');
    }

    if (!newsData.sentiment || !['positive', 'negative', 'neutral'].includes(newsData.sentiment)) {
      errors.push('Sentiment must be positive, negative, or neutral');
    }

    if (!newsData.impact_score ||
        parseFloat(newsData.impact_score) < 0.0 ||
        parseFloat(newsData.impact_score) > 1.0) {
      errors.push('Impact score must be between 0.0 and 1.0');
    }

    if (!newsData.timestamp) {
      errors.push('Timestamp is required');
    }

    if (newsData.status && !['unprocessed', 'processed', 'ignored'].includes(newsData.status)) {
      errors.push('Status must be unprocessed, processed, or ignored');
    }

    return errors;
  }

  async save() {
    const validation = NewsEvent.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    if (this.news_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  async create() {
    const sql = `
      INSERT INTO news_events (
        channel_id, event_type, title, content, sentiment, impact_score,
        related_tokens, timestamp, source_message_id, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.channel_id,
      this.event_type,
      this.title,
      this.content,
      this.sentiment,
      this.impact_score,
      JSON.stringify(this.related_tokens),
      this.timestamp,
      this.source_message_id,
      this.status
    ];

    try {
      const result = await database.query(sql, params);
      this.news_id = result.insertId;
      return this;
    } catch (error) {
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE news_events
      SET channel_id = ?, event_type = ?, title = ?, content = ?, sentiment = ?,
          impact_score = ?, related_tokens = ?, timestamp = ?, source_message_id = ?,
          status = ?
      WHERE news_id = ?
    `;

    const params = [
      this.channel_id,
      this.event_type,
      this.title,
      this.content,
      this.sentiment,
      this.impact_score,
      JSON.stringify(this.related_tokens),
      this.timestamp,
      this.source_message_id,
      this.status,
      this.news_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(newsId) {
    const sql = 'SELECT * FROM news_events WHERE news_id = ?';
    const events = await database.query(sql, [newsId]);

    if (events.length === 0) {
      return null;
    }

    const eventData = events[0];
    if (eventData.related_tokens) {
      eventData.related_tokens = JSON.parse(eventData.related_tokens);
    }

    return new NewsEvent(eventData);
  }

  static async findByChannel(channelId, options = {}) {
    let sql = 'SELECT * FROM news_events WHERE channel_id = ?';
    const params = [channelId];

    if (options.event_type) {
      sql += ' AND event_type = ?';
      params.push(options.event_type);
    }

    if (options.sentiment) {
      sql += ' AND sentiment = ?';
      params.push(options.sentiment);
    }

    if (options.status) {
      sql += ' AND status = ?';
      params.push(options.status);
    }

    if (options.min_impact) {
      sql += ' AND impact_score >= ?';
      params.push(options.min_impact);
    }

    sql += ' ORDER BY timestamp DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const events = await database.query(sql, params);
    return events.map(eventData => {
      if (eventData.related_tokens) {
        eventData.related_tokens = JSON.parse(eventData.related_tokens);
      }
      return new NewsEvent(eventData);
    });
  }

  static async findRecent(options = {}) {
    let sql = 'SELECT * FROM news_events';
    const params = [];
    const conditions = [];

    if (options.event_type) {
      conditions.push('event_type = ?');
      params.push(options.event_type);
    }

    if (options.sentiment) {
      conditions.push('sentiment = ?');
      params.push(options.sentiment);
    }

    if (options.status) {
      conditions.push('status = ?');
      params.push(options.status);
    }

    if (options.min_impact) {
      conditions.push('impact_score >= ?');
      params.push(options.min_impact);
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

    const events = await database.query(sql, params);
    return events.map(eventData => {
      if (eventData.related_tokens) {
        eventData.related_tokens = JSON.parse(eventData.related_tokens);
      }
      return new NewsEvent(eventData);
    });
  }

  static async findByToken(tokenContract, options = {}) {
    let sql = 'SELECT * FROM news_events WHERE JSON_CONTAINS(related_tokens, ?)';
    const params = [`"${tokenContract}"`];

    if (options.event_type) {
      sql += ' AND event_type = ?';
      params.push(options.event_type);
    }

    if (options.sentiment) {
      sql += ' AND sentiment = ?';
      params.push(options.sentiment);
    }

    if (options.min_impact) {
      sql += ' AND impact_score >= ?';
      params.push(options.min_impact);
    }

    sql += ' ORDER BY timestamp DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const events = await database.query(sql, params);
    return events.map(eventData => {
      if (eventData.related_tokens) {
        eventData.related_tokens = JSON.parse(eventData.related_tokens);
      }
      return new NewsEvent(eventData);
    });
  }

  async updateStatus(status) {
    if (!['unprocessed', 'processed', 'ignored'].includes(status)) {
      throw new Error('Invalid status');
    }

    this.status = status;
    const sql = 'UPDATE news_events SET status = ? WHERE news_id = ?';
    await database.query(sql, [status, this.news_id]);
    return this;
  }

  async delete() {
    if (!this.news_id) {
      throw new Error('Cannot delete news event: no news_id');
    }

    const sql = 'DELETE FROM news_events WHERE news_id = ?';
    await database.query(sql, [this.news_id]);
    return true;
  }

  toJSON() {
    return {
      news_id: this.news_id,
      channel_id: this.channel_id,
      event_type: this.event_type,
      title: this.title,
      content: this.content,
      sentiment: this.sentiment,
      impact_score: this.impact_score,
      related_tokens: this.related_tokens,
      timestamp: this.timestamp,
      source_message_id: this.source_message_id,
      processed_at: this.processed_at,
      status: this.status
    };
  }
}

module.exports = NewsEvent;
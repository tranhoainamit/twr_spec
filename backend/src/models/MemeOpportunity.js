const database = require('../utils/database');

class MemeOpportunity {
  constructor(data = {}) {
    this.opportunity_id = data.opportunity_id;
    this.token_id = data.token_id;
    this.opportunity_type = data.opportunity_type;
    this.market_cap_potential = data.market_cap_potential;
    this.risk_level = data.risk_level;
    this.sentiment_score = data.sentiment_score;
    this.social_momentum = data.social_momentum || {};
    this.technical_analysis = data.technical_analysis || {};
    this.narrative = data.narrative;
    this.identified_at = data.identified_at;
    this.expires_at = data.expires_at;
    this.status = data.status || 'active';
  }

  static validate(opportunityData) {
    const errors = [];

    if (!opportunityData.token_id) {
      errors.push('Token ID is required');
    }

    if (!opportunityData.opportunity_type || !['early_meme', 'trending_meme', 'viral_potential'].includes(opportunityData.opportunity_type)) {
      errors.push('Opportunity type must be early_meme, trending_meme, or viral_potential');
    }

    if (!opportunityData.market_cap_potential || parseFloat(opportunityData.market_cap_potential) <= 0) {
      errors.push('Market cap potential must be a positive number');
    }

    if (!opportunityData.risk_level || !['low', 'medium', 'high', 'extreme'].includes(opportunityData.risk_level)) {
      errors.push('Risk level must be low, medium, high, or extreme');
    }

    if (!opportunityData.sentiment_score ||
        parseFloat(opportunityData.sentiment_score) < 0.0 ||
        parseFloat(opportunityData.sentiment_score) > 1.0) {
      errors.push('Sentiment score must be between 0.0 and 1.0');
    }

    if (!opportunityData.narrative || opportunityData.narrative.length < 50 || opportunityData.narrative.length > 1000) {
      errors.push('Narrative must be 50-1000 characters');
    }

    if (!opportunityData.identified_at) {
      errors.push('Identified at timestamp is required');
    }

    if (opportunityData.status && !['active', 'expired', 'triggered', 'cancelled'].includes(opportunityData.status)) {
      errors.push('Status must be active, expired, triggered, or cancelled');
    }

    return errors;
  }

  async save() {
    const validation = MemeOpportunity.validate(this);
    if (validation.length > 0) {
      throw new Error(`Validation failed: ${validation.join(', ')}`);
    }

    if (this.opportunity_id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  async create() {
    if (!this.expires_at) {
      const expiryDate = new Date();
      expiryDate.setHours(expiryDate.getHours() + 48);
      this.expires_at = expiryDate;
    }

    const sql = `
      INSERT INTO meme_opportunities (
        token_id, opportunity_type, market_cap_potential, risk_level,
        sentiment_score, social_momentum, technical_analysis, narrative,
        identified_at, expires_at, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      this.token_id,
      this.opportunity_type,
      this.market_cap_potential,
      this.risk_level,
      this.sentiment_score,
      JSON.stringify(this.social_momentum),
      JSON.stringify(this.technical_analysis),
      this.narrative,
      this.identified_at,
      this.expires_at,
      this.status
    ];

    try {
      const result = await database.query(sql, params);
      this.opportunity_id = result.insertId;
      return this;
    } catch (error) {
      throw error;
    }
  }

  async update() {
    const sql = `
      UPDATE meme_opportunities
      SET token_id = ?, opportunity_type = ?, market_cap_potential = ?, risk_level = ?,
          sentiment_score = ?, social_momentum = ?, technical_analysis = ?, narrative = ?,
          identified_at = ?, expires_at = ?, status = ?
      WHERE opportunity_id = ?
    `;

    const params = [
      this.token_id,
      this.opportunity_type,
      this.market_cap_potential,
      this.risk_level,
      this.sentiment_score,
      JSON.stringify(this.social_momentum),
      JSON.stringify(this.technical_analysis),
      this.narrative,
      this.identified_at,
      this.expires_at,
      this.status,
      this.opportunity_id
    ];

    await database.query(sql, params);
    return this;
  }

  static async findById(opportunityId) {
    const sql = 'SELECT * FROM meme_opportunities WHERE opportunity_id = ?';
    const opportunities = await database.query(sql, [opportunityId]);

    if (opportunities.length === 0) {
      return null;
    }

    const opportunityData = opportunities[0];
    if (opportunityData.social_momentum) {
      opportunityData.social_momentum = JSON.parse(opportunityData.social_momentum);
    }
    if (opportunityData.technical_analysis) {
      opportunityData.technical_analysis = JSON.parse(opportunityData.technical_analysis);
    }

    return new MemeOpportunity(opportunityData);
  }

  static async findByToken(tokenId, options = {}) {
    let sql = 'SELECT * FROM meme_opportunities WHERE token_id = ?';
    const params = [tokenId];

    if (options.status) {
      sql += ' AND status = ?';
      params.push(options.status);
    }

    if (options.opportunity_type) {
      sql += ' AND opportunity_type = ?';
      params.push(options.opportunity_type);
    }

    if (options.risk_level) {
      sql += ' AND risk_level = ?';
      params.push(options.risk_level);
    }

    sql += ' ORDER BY identified_at DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const opportunities = await database.query(sql, params);
    return opportunities.map(opportunityData => {
      if (opportunityData.social_momentum) {
        opportunityData.social_momentum = JSON.parse(opportunityData.social_momentum);
      }
      if (opportunityData.technical_analysis) {
        opportunityData.technical_analysis = JSON.parse(opportunityData.technical_analysis);
      }
      return new MemeOpportunity(opportunityData);
    });
  }

  static async findActive(options = {}) {
    let sql = `
      SELECT * FROM meme_opportunities
      WHERE status = 'active'
      AND (expires_at IS NULL OR expires_at > NOW())
    `;
    const params = [];

    if (options.opportunity_type) {
      sql += ' AND opportunity_type = ?';
      params.push(options.opportunity_type);
    }

    if (options.risk_level) {
      sql += ' AND risk_level = ?';
      params.push(options.risk_level);
    }

    if (options.min_sentiment) {
      sql += ' AND sentiment_score >= ?';
      params.push(options.min_sentiment);
    }

    if (options.max_market_cap) {
      sql += ' AND market_cap_potential <= ?';
      params.push(options.max_market_cap);
    }

    sql += ' ORDER BY sentiment_score DESC, identified_at DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const opportunities = await database.query(sql, params);
    return opportunities.map(opportunityData => {
      if (opportunityData.social_momentum) {
        opportunityData.social_momentum = JSON.parse(opportunityData.social_momentum);
      }
      if (opportunityData.technical_analysis) {
        opportunityData.technical_analysis = JSON.parse(opportunityData.technical_analysis);
      }
      return new MemeOpportunity(opportunityData);
    });
  }

  static async findExpired() {
    const sql = `
      SELECT * FROM meme_opportunities
      WHERE expires_at <= NOW() AND status NOT IN ('expired', 'cancelled', 'triggered')
    `;

    const opportunities = await database.query(sql);
    return opportunities.map(opportunityData => {
      if (opportunityData.social_momentum) {
        opportunityData.social_momentum = JSON.parse(opportunityData.social_momentum);
      }
      if (opportunityData.technical_analysis) {
        opportunityData.technical_analysis = JSON.parse(opportunityData.technical_analysis);
      }
      return new MemeOpportunity(opportunityData);
    });
  }

  static async findByRiskLevel(riskLevel, options = {}) {
    let sql = 'SELECT * FROM meme_opportunities WHERE risk_level = ? AND status = ?';
    const params = [riskLevel, 'active'];

    if (options.min_sentiment) {
      sql += ' AND sentiment_score >= ?';
      params.push(options.min_sentiment);
    }

    sql += ' ORDER BY sentiment_score DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const opportunities = await database.query(sql, params);
    return opportunities.map(opportunityData => {
      if (opportunityData.social_momentum) {
        opportunityData.social_momentum = JSON.parse(opportunityData.social_momentum);
      }
      if (opportunityData.technical_analysis) {
        opportunityData.technical_analysis = JSON.parse(opportunityData.technical_analysis);
      }
      return new MemeOpportunity(opportunityData);
    });
  }

  async updateStatus(status) {
    if (!['active', 'expired', 'triggered', 'cancelled'].includes(status)) {
      throw new Error('Invalid status');
    }

    this.status = status;
    const sql = 'UPDATE meme_opportunities SET status = ? WHERE opportunity_id = ?';
    await database.query(sql, [status, this.opportunity_id]);
    return this;
  }

  async markAsExpired() {
    return this.updateStatus('expired');
  }

  async markAsTriggered() {
    return this.updateStatus('triggered');
  }

  calculateViralScore() {
    const sentimentWeight = 0.4;
    const momentumWeight = 0.6;

    let momentumScore = 0;
    if (this.social_momentum.twitter_mentions) {
      momentumScore += Math.min(this.social_momentum.twitter_mentions / 1000, 1) * 0.3;
    }
    if (this.social_momentum.telegram_mentions) {
      momentumScore += Math.min(this.social_momentum.telegram_mentions / 500, 1) * 0.4;
    }
    if (this.social_momentum.reddit_mentions) {
      momentumScore += Math.min(this.social_momentum.reddit_mentions / 100, 1) * 0.3;
    }

    return (this.sentiment_score * sentimentWeight) + (momentumScore * momentumWeight);
  }

  async delete() {
    if (!this.opportunity_id) {
      throw new Error('Cannot delete opportunity: no opportunity_id');
    }

    const sql = 'DELETE FROM meme_opportunities WHERE opportunity_id = ?';
    await database.query(sql, [this.opportunity_id]);
    return true;
  }

  toJSON() {
    return {
      opportunity_id: this.opportunity_id,
      token_id: this.token_id,
      opportunity_type: this.opportunity_type,
      market_cap_potential: this.market_cap_potential,
      risk_level: this.risk_level,
      sentiment_score: this.sentiment_score,
      social_momentum: this.social_momentum,
      technical_analysis: this.technical_analysis,
      narrative: this.narrative,
      identified_at: this.identified_at,
      expires_at: this.expires_at,
      status: this.status
    };
  }
}

module.exports = MemeOpportunity;
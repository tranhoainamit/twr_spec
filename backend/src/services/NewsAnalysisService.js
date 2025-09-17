const NewsEvent = require('../models/NewsEvent');
const MemeOpportunity = require('../models/MemeOpportunity');
const Token = require('../models/Token');
const ConfigurationSettings = require('../models/ConfigurationSettings');

class NewsAnalysisService {
  constructor() {
    this.processingInterval = null;
    this.processIntervalMinutes = 10;
    this.isProcessing = false;
    this.maxEventsPerBatch = 50;
  }

  async initialize() {
    try {
      this.processIntervalMinutes = await ConfigurationSettings.findByKey('news.process_interval_minutes') || 10;
      this.maxEventsPerBatch = await ConfigurationSettings.findByKey('news.max_events_per_batch') || 50;

      console.log('NewsAnalysisService initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize NewsAnalysisService:', error);
      throw error;
    }
  }

  async startProcessing() {
    if (this.processingInterval) {
      console.log('News processing already running');
      return;
    }

    this.processingInterval = setInterval(
      () => this.processUnprocessedNews(),
      this.processIntervalMinutes * 60 * 1000
    );

    console.log(`News processing started with ${this.processIntervalMinutes} minute intervals`);
  }

  async stopProcessing() {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }

    console.log('News processing stopped');
  }

  async processUnprocessedNews() {
    if (this.isProcessing) {
      console.log('News processing already in progress, skipping...');
      return;
    }

    this.isProcessing = true;

    try {
      console.log('Starting news analysis batch...');

      const unprocessedEvents = await NewsEvent.findRecent({
        status: 'unprocessed',
        limit: this.maxEventsPerBatch
      });

      const results = { processed: 0, opportunities: 0, failed: 0 };

      for (const event of unprocessedEvents) {
        try {
          const analysisResult = await this.analyzeNewsEvent(event);

          if (analysisResult.createOpportunity) {
            await this.createMemeOpportunity(event, analysisResult);
            results.opportunities++;
          }

          await event.updateStatus('processed');
          results.processed++;

        } catch (error) {
          console.error(`Error processing news event ${event.news_id}:`, error);
          results.failed++;
        }
      }

      console.log(`News analysis completed: ${results.processed} processed, ${results.opportunities} opportunities, ${results.failed} failed`);

    } catch (error) {
      console.error('Error in news processing batch:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  async analyzeNewsEvent(newsEvent) {
    try {
      const analysis = {
        viralPotential: this.calculateViralPotential(newsEvent),
        marketImpact: this.assessMarketImpact(newsEvent),
        tokenRelevance: await this.analyzeTokenRelevance(newsEvent),
        memePotential: this.assessMemePotential(newsEvent),
        riskAssessment: this.assessRisk(newsEvent)
      };

      const overallScore = this.calculateOverallOpportunityScore(analysis);

      return {
        analysis: analysis,
        overallScore: overallScore,
        createOpportunity: overallScore >= 0.6 && analysis.memePotential.score >= 0.5,
        opportunityType: this.determineOpportunityType(analysis),
        riskLevel: this.determineRiskLevel(analysis)
      };

    } catch (error) {
      console.error('Error analyzing news event:', error);
      throw error;
    }
  }

  calculateViralPotential(newsEvent) {
    let score = 0.3;

    const viralKeywords = [
      'breaking', 'exclusive', 'first', 'launched', 'moon', 'rocket',
      'partnership', 'celebrity', 'elon', 'major', 'huge', 'massive'
    ];

    const content = (newsEvent.title + ' ' + newsEvent.content).toLowerCase();

    viralKeywords.forEach(keyword => {
      if (content.includes(keyword)) {
        score += 0.1;
      }
    });

    if (newsEvent.event_type === 'token_launch') score += 0.2;
    if (newsEvent.event_type === 'partnership') score += 0.15;
    if (newsEvent.impact_score > 0.7) score += 0.1;

    const emojiCount = (newsEvent.content.match(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]/gu) || []).length;
    if (emojiCount > 3) score += 0.1;

    return {
      score: Math.min(score, 1),
      factors: {
        keywordMatches: viralKeywords.filter(k => content.includes(k)),
        eventType: newsEvent.event_type,
        impactScore: newsEvent.impact_score,
        emojiCount: emojiCount
      }
    };
  }

  assessMarketImpact(newsEvent) {
    const impactMultipliers = {
      'token_launch': 0.8,
      'partnership': 0.7,
      'listing': 0.9,
      'burn': 0.6,
      'airdrop': 0.5,
      'hack': 0.3,
      'regulation': 0.4
    };

    const baseImpact = impactMultipliers[newsEvent.event_type] || 0.5;
    const sentimentMultiplier = newsEvent.sentiment === 'positive' ? 1.2 :
                               newsEvent.sentiment === 'negative' ? 0.8 : 1.0;

    return {
      score: Math.min(baseImpact * sentimentMultiplier, 1),
      baseImpact: baseImpact,
      sentiment: newsEvent.sentiment,
      eventType: newsEvent.event_type
    };
  }

  async analyzeTokenRelevance(newsEvent) {
    try {
      const relevantTokens = [];

      for (const contractAddress of newsEvent.related_tokens) {
        const token = await Token.findByContract(contractAddress, 1);
        if (token) {
          relevantTokens.push({
            token: token,
            marketCap: parseFloat(token.market_cap_usd || 0),
            isLowCap: parseFloat(token.market_cap_usd || 0) < 10000000
          });
        }
      }

      const lowCapTokens = relevantTokens.filter(t => t.isLowCap);
      const avgMarketCap = relevantTokens.length > 0 ?
        relevantTokens.reduce((sum, t) => sum + t.marketCap, 0) / relevantTokens.length : 0;

      return {
        totalTokens: relevantTokens.length,
        lowCapTokens: lowCapTokens.length,
        avgMarketCap: avgMarketCap,
        relevanceScore: this.calculateTokenRelevanceScore(relevantTokens),
        tokens: relevantTokens
      };

    } catch (error) {
      console.error('Error analyzing token relevance:', error);
      return {
        totalTokens: 0,
        lowCapTokens: 0,
        avgMarketCap: 0,
        relevanceScore: 0,
        tokens: []
      };
    }
  }

  calculateTokenRelevanceScore(relevantTokens) {
    if (relevantTokens.length === 0) return 0;

    let score = 0.2;

    relevantTokens.forEach(tokenInfo => {
      if (tokenInfo.isLowCap) score += 0.3;
      if (tokenInfo.marketCap < 1000000) score += 0.2;
      if (tokenInfo.token.status === 'active') score += 0.1;
    });

    return Math.min(score, 1);
  }

  assessMemePotential(newsEvent) {
    let score = 0.2;

    const memeKeywords = [
      'dog', 'cat', 'frog', 'pepe', 'doge', 'shib', 'inu', 'moon',
      'diamond', 'hands', 'hodl', 'ape', 'rocket', 'lambo', 'gm'
    ];

    const viralElements = [
      'trending', 'viral', 'meme', 'community', 'cult', 'army',
      'together', 'strong', 'diamond', 'paper', 'hands'
    ];

    const content = (newsEvent.title + ' ' + newsEvent.content).toLowerCase();

    memeKeywords.forEach(keyword => {
      if (content.includes(keyword)) score += 0.15;
    });

    viralElements.forEach(element => {
      if (content.includes(element)) score += 0.1;
    });

    if (newsEvent.event_type === 'token_launch' && score > 0.4) score += 0.2;

    const capsRatio = (newsEvent.content.match(/[A-Z]/g) || []).length / newsEvent.content.length;
    if (capsRatio > 0.3) score += 0.1;

    return {
      score: Math.min(score, 1),
      factors: {
        memeKeywords: memeKeywords.filter(k => content.includes(k)),
        viralElements: viralElements.filter(e => content.includes(e)),
        capsRatio: capsRatio,
        eventType: newsEvent.event_type
      }
    };
  }

  assessRisk(newsEvent) {
    let riskScore = 0.5;

    const highRiskKeywords = [
      'hack', 'scam', 'rug', 'dump', 'exit', 'exploit', 'drain',
      'suspicious', 'warning', 'caution', 'risk'
    ];

    const lowRiskKeywords = [
      'verified', 'audit', 'legitimate', 'partnership', 'established',
      'team', 'doxxed', 'transparent', 'regulated'
    ];

    const content = (newsEvent.title + ' ' + newsEvent.content).toLowerCase();

    highRiskKeywords.forEach(keyword => {
      if (content.includes(keyword)) riskScore += 0.2;
    });

    lowRiskKeywords.forEach(keyword => {
      if (content.includes(keyword)) riskScore -= 0.1;
    });

    if (newsEvent.sentiment === 'negative') riskScore += 0.1;
    if (newsEvent.event_type === 'hack') riskScore += 0.3;

    const finalRisk = Math.max(0.1, Math.min(riskScore, 1));

    let riskLevel = 'medium';
    if (finalRisk < 0.3) riskLevel = 'low';
    else if (finalRisk > 0.7) riskLevel = 'high';
    else if (finalRisk > 0.85) riskLevel = 'extreme';

    return {
      score: finalRisk,
      level: riskLevel,
      factors: {
        highRiskKeywords: highRiskKeywords.filter(k => content.includes(k)),
        lowRiskKeywords: lowRiskKeywords.filter(k => content.includes(k)),
        sentiment: newsEvent.sentiment,
        eventType: newsEvent.event_type
      }
    };
  }

  calculateOverallOpportunityScore(analysis) {
    const weights = {
      viral: 0.25,
      market: 0.2,
      token: 0.2,
      meme: 0.25,
      risk: 0.1
    };

    const riskPenalty = analysis.riskAssessment.score > 0.7 ? 0.3 : 0;

    const score = (
      analysis.viralPotential.score * weights.viral +
      analysis.marketImpact.score * weights.market +
      analysis.tokenRelevance.relevanceScore * weights.token +
      analysis.memePotential.score * weights.meme +
      (1 - analysis.riskAssessment.score) * weights.risk
    ) - riskPenalty;

    return Math.max(0, Math.min(score, 1));
  }

  determineOpportunityType(analysis) {
    if (analysis.memePotential.score > 0.7) {
      return 'viral_potential';
    }

    if (analysis.viralPotential.score > 0.6) {
      return 'trending_meme';
    }

    return 'early_meme';
  }

  determineRiskLevel(analysis) {
    return analysis.riskAssessment.level;
  }

  async createMemeOpportunity(newsEvent, analysisResult) {
    try {
      if (newsEvent.related_tokens.length === 0) {
        console.log('No related tokens found, skipping opportunity creation');
        return null;
      }

      const primaryTokenContract = newsEvent.related_tokens[0];
      const token = await Token.findByContract(primaryTokenContract, 1);

      if (!token) {
        console.log(`Token not found for contract ${primaryTokenContract}`);
        return null;
      }

      const socialMomentum = this.extractSocialMomentum(newsEvent, analysisResult);
      const technicalAnalysis = this.extractTechnicalAnalysis(token, analysisResult);

      const opportunityData = {
        token_id: token.token_id,
        opportunity_type: analysisResult.opportunityType,
        market_cap_potential: this.calculateMarketCapPotential(token, analysisResult),
        risk_level: analysisResult.riskLevel,
        sentiment_score: analysisResult.overallScore,
        social_momentum: socialMomentum,
        technical_analysis: technicalAnalysis,
        narrative: this.generateOpportunityNarrative(newsEvent, token, analysisResult),
        identified_at: new Date()
      };

      const opportunity = new MemeOpportunity(opportunityData);
      await opportunity.save();

      console.log(`Created meme opportunity ${opportunity.opportunity_id} for token ${token.symbol}`);
      return opportunity;

    } catch (error) {
      console.error('Error creating meme opportunity:', error);
      throw error;
    }
  }

  extractSocialMomentum(newsEvent, analysisResult) {
    const viralFactors = analysisResult.analysis.viralPotential.factors;
    const memeFactors = analysisResult.analysis.memePotential.factors;

    return {
      viral_keywords: viralFactors.keywordMatches,
      meme_elements: memeFactors.memeKeywords.concat(memeFactors.viralElements),
      engagement_indicators: {
        emoji_count: viralFactors.emojiCount,
        caps_ratio: memeFactors.capsRatio
      },
      news_source: {
        channel_id: newsEvent.channel_id,
        event_type: newsEvent.event_type,
        impact_score: newsEvent.impact_score
      }
    };
  }

  extractTechnicalAnalysis(token, analysisResult) {
    const tokenAnalysis = analysisResult.analysis.tokenRelevance;

    return {
      current_market_cap: parseFloat(token.market_cap_usd || 0),
      is_low_cap: parseFloat(token.market_cap_usd || 0) < 10000000,
      price_change_24h: parseFloat(token.price_change_24h || 0),
      volume_24h: parseFloat(token.volume_24h_usd || 0),
      liquidity: parseFloat(token.liquidity_usd || 0),
      token_count: tokenAnalysis.totalTokens,
      avg_related_market_cap: tokenAnalysis.avgMarketCap
    };
  }

  calculateMarketCapPotential(token, analysisResult) {
    const currentMarketCap = parseFloat(token.market_cap_usd || 0);
    const overallScore = analysisResult.overallScore;

    let multiplier = 2;

    if (overallScore > 0.8) multiplier = 10;
    else if (overallScore > 0.7) multiplier = 5;
    else if (overallScore > 0.6) multiplier = 3;

    if (currentMarketCap < 1000000) multiplier *= 2;

    return currentMarketCap * multiplier;
  }

  generateOpportunityNarrative(newsEvent, token, analysisResult) {
    const templates = {
      viral_potential: [
        `🚀 VIRAL ALERT: ${token.symbol} showing massive viral potential following ${newsEvent.event_type}. ${newsEvent.title} - Current MC: ${this.formatNumber(token.market_cap_usd)}, potential ${this.calculateMultiplier(token, analysisResult)}x based on social momentum and meme factors.`,
        `🔥 TRENDING NOW: ${token.symbol} gaining viral traction! ${newsEvent.title.substring(0, 100)}... Strong meme potential with ${(analysisResult.analysis.memePotential.score * 100).toFixed(0)}% meme score.`
      ],
      trending_meme: [
        `📈 MEME MOMENTUM: ${token.symbol} building serious momentum. ${newsEvent.title} indicates strong community engagement and viral elements detected. Current cap ${this.formatNumber(token.market_cap_usd)}.`,
        `🎯 TRENDING MEME: ${token.symbol} showing solid trending potential following ${newsEvent.event_type}. Community-driven narrative with strong viral indicators.`
      ],
      early_meme: [
        `💎 EARLY OPPORTUNITY: ${token.symbol} in early meme development phase. ${newsEvent.title.substring(0, 120)}... Low cap gem with ${(analysisResult.overallScore * 100).toFixed(0)}% opportunity score.`,
        `🔍 EARLY DETECTION: ${token.symbol} showing initial meme characteristics. Ground floor opportunity with strong fundamentals and growing community interest.`
      ]
    };

    const options = templates[analysisResult.opportunityType] || templates.early_meme;
    return options[Math.floor(Math.random() * options.length)];
  }

  calculateMultiplier(token, analysisResult) {
    const currentMC = parseFloat(token.market_cap_usd || 0);
    const potential = this.calculateMarketCapPotential(token, analysisResult);
    return Math.round(potential / currentMC);
  }

  formatNumber(num) {
    const number = parseFloat(num) || 0;
    if (number >= 1000000) return `$${(number / 1000000).toFixed(1)}M`;
    if (number >= 1000) return `$${(number / 1000).toFixed(1)}K`;
    return `$${number.toFixed(0)}`;
  }

  async getAnalysisStatistics(days = 7) {
    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const processedEvents = await NewsEvent.findRecent({
        status: 'processed',
        limit: 1000
      });

      const opportunities = await MemeOpportunity.findActive({ limit: 1000 });

      const eventsByType = {};
      const opportunitiesByType = {};
      const opportunitiesByRisk = {};

      processedEvents.forEach(event => {
        eventsByType[event.event_type] = (eventsByType[event.event_type] || 0) + 1;
      });

      opportunities.forEach(opp => {
        opportunitiesByType[opp.opportunity_type] = (opportunitiesByType[opp.opportunity_type] || 0) + 1;
        opportunitiesByRisk[opp.risk_level] = (opportunitiesByRisk[opp.risk_level] || 0) + 1;
      });

      return {
        period_days: days,
        events_processed: processedEvents.length,
        opportunities_created: opportunities.length,
        conversion_rate: processedEvents.length > 0 ?
          (opportunities.length / processedEvents.length * 100).toFixed(2) : 0,
        events_by_type: eventsByType,
        opportunities_by_type: opportunitiesByType,
        opportunities_by_risk: opportunitiesByRisk,
        avg_sentiment_score: opportunities.length > 0 ?
          (opportunities.reduce((sum, o) => sum + o.sentiment_score, 0) / opportunities.length).toFixed(3) : 0
      };

    } catch (error) {
      console.error('Error getting analysis statistics:', error);
      throw error;
    }
  }
}

module.exports = new NewsAnalysisService();
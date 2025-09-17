const TradingSignal = require('../models/TradingSignal');
const SmartMoneyTransaction = require('../models/SmartMoneyTransaction');
const Token = require('../models/Token');
const User = require('../models/User');
const ConfigurationSettings = require('../models/ConfigurationSettings');

class SignalGenerationService {
  constructor() {
    this.isProcessing = false;
    this.minConfidenceScore = 0.7;
    this.maxSignalsPerHour = 5;
    this.signalExpiryHours = 24;
  }

  async initialize() {
    try {
      this.minConfidenceScore = await ConfigurationSettings.findByKey('trading.min_confidence_score') || 0.7;
      this.maxSignalsPerHour = await ConfigurationSettings.findByKey('trading.max_signals_per_hour') || 5;
      this.signalExpiryHours = await ConfigurationSettings.findByKey('trading.signal_expiry_hours') || 24;

      console.log('SignalGenerationService initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize SignalGenerationService:', error);
      throw error;
    }
  }

  async processSmartMoneyTransaction(transaction) {
    if (this.isProcessing) {
      console.log('Signal generation already in progress, skipping...');
      return;
    }

    this.isProcessing = true;

    try {
      if (transaction.confidence_score < this.minConfidenceScore) {
        console.log(`Transaction confidence too low: ${transaction.confidence_score}`);
        return null;
      }

      const token = await Token.findByContract(transaction.token_contract, 1);
      if (!token) {
        console.log(`Token not found for contract: ${transaction.token_contract}`);
        return null;
      }

      const signalData = await this.analyzeTransactionForSignal(transaction, token);
      if (!signalData) {
        return null;
      }

      const signals = await this.generateSignalsForUsers(signalData, transaction);
      console.log(`Generated ${signals.length} trading signals`);

      return signals;

    } catch (error) {
      console.error('Error processing smart money transaction:', error);
      throw error;
    } finally {
      this.isProcessing = false;
    }
  }

  async analyzeTransactionForSignal(transaction, token) {
    try {
      const analysis = {
        marketCapAnalysis: await this.analyzeMarketCap(transaction, token),
        volumeAnalysis: await this.analyzeVolume(transaction, token),
        smartMoneyAnalysis: await this.analyzeSmartMoneyActivity(transaction, token),
        technicalAnalysis: await this.performTechnicalAnalysis(token),
        sentimentAnalysis: await this.analyzeSentiment(token)
      };

      const overallScore = this.calculateOverallSignalScore(analysis);

      if (overallScore < this.minConfidenceScore) {
        return null;
      }

      const signalType = this.determineSignalType(transaction, analysis);
      const prices = this.calculatePriceTargets(token, signalType, analysis);

      return {
        signal_type: signalType,
        entry_price: token.current_price_usd,
        target_price: prices.target,
        stop_loss: prices.stopLoss,
        confidence_score: overallScore,
        narrative: this.generateNarrative(transaction, token, analysis),
        market_cap_at_signal: token.market_cap_usd,
        research_data: analysis
      };

    } catch (error) {
      console.error('Error analyzing transaction for signal:', error);
      return null;
    }
  }

  async analyzeMarketCap(transaction, token) {
    const transactionThreshold = transaction.amount_usd * 120 / 100;
    const currentMarketCap = parseFloat(token.market_cap_usd) || 0;

    return {
      current_market_cap: currentMarketCap,
      transaction_threshold: transactionThreshold,
      is_below_threshold: currentMarketCap <= transactionThreshold,
      market_cap_score: currentMarketCap <= transactionThreshold ? 0.8 : 0.4
    };
  }

  async analyzeVolume(transaction, token) {
    const recentTransactions = await SmartMoneyTransaction.findByToken(
      transaction.token_contract,
      { hours_ago: 24, limit: 100 }
    );

    const totalVolume24h = recentTransactions.reduce((sum, tx) => sum + parseFloat(tx.amount_usd), 0);
    const uniqueWallets = await SmartMoneyTransaction.getUniqueWalletCount(transaction.token_contract, 24);

    return {
      volume_24h: totalVolume24h,
      unique_wallets_24h: uniqueWallets,
      transaction_count_24h: recentTransactions.length,
      volume_score: Math.min(totalVolume24h / 100000, 1) * 0.3 + Math.min(uniqueWallets / 10, 1) * 0.7
    };
  }

  async analyzeSmartMoneyActivity(transaction, token) {
    const recentBuys = await SmartMoneyTransaction.findByToken(
      transaction.token_contract,
      { transaction_type: 'buy', hours_ago: 24 }
    );

    const recentSells = await SmartMoneyTransaction.findByToken(
      transaction.token_contract,
      { transaction_type: 'sell', hours_ago: 24 }
    );

    const buyVolume = recentBuys.reduce((sum, tx) => sum + parseFloat(tx.amount_usd), 0);
    const sellVolume = recentSells.reduce((sum, tx) => sum + parseFloat(tx.amount_usd), 0);

    const buyPressure = buyVolume / (buyVolume + sellVolume);

    return {
      buy_transactions: recentBuys.length,
      sell_transactions: recentSells.length,
      buy_volume: buyVolume,
      sell_volume: sellVolume,
      buy_pressure: buyPressure,
      smart_money_score: buyPressure > 0.6 ? 0.8 : buyPressure > 0.4 ? 0.5 : 0.2
    };
  }

  async performTechnicalAnalysis(token) {
    const priceHistory = await this.getPriceHistory(token);

    return {
      current_price: parseFloat(token.current_price_usd),
      price_change_24h: parseFloat(token.price_change_24h) || 0,
      support_level: this.calculateSupportLevel(priceHistory),
      resistance_level: this.calculateResistanceLevel(priceHistory),
      rsi: this.calculateRSI(priceHistory),
      technical_score: this.calculateTechnicalScore(token, priceHistory)
    };
  }

  async getPriceHistory(token) {
    return [
      { price: parseFloat(token.current_price_usd), timestamp: new Date() }
    ];
  }

  calculateSupportLevel(priceHistory) {
    if (priceHistory.length === 0) return 0;
    const prices = priceHistory.map(p => p.price);
    return Math.min(...prices) * 0.95;
  }

  calculateResistanceLevel(priceHistory) {
    if (priceHistory.length === 0) return 0;
    const prices = priceHistory.map(p => p.price);
    return Math.max(...prices) * 1.05;
  }

  calculateRSI(priceHistory) {
    if (priceHistory.length < 2) return 50;
    return 50;
  }

  calculateTechnicalScore(token, priceHistory) {
    const priceChange = parseFloat(token.price_change_24h) || 0;

    if (priceChange > 10) return 0.8;
    if (priceChange > 5) return 0.6;
    if (priceChange > 0) return 0.5;
    if (priceChange > -5) return 0.4;
    return 0.2;
  }

  async analyzeSentiment(token) {
    return {
      overall_sentiment: 'neutral',
      sentiment_score: 0.5,
      social_mentions: 0,
      sentiment_analysis_score: 0.5
    };
  }

  calculateOverallSignalScore(analysis) {
    const weights = {
      marketCap: 0.3,
      volume: 0.2,
      smartMoney: 0.3,
      technical: 0.15,
      sentiment: 0.05
    };

    return (
      analysis.marketCapAnalysis.market_cap_score * weights.marketCap +
      analysis.volumeAnalysis.volume_score * weights.volume +
      analysis.smartMoneyAnalysis.smart_money_score * weights.smartMoney +
      analysis.technicalAnalysis.technical_score * weights.technical +
      analysis.sentimentAnalysis.sentiment_analysis_score * weights.sentiment
    );
  }

  determineSignalType(transaction, analysis) {
    if (transaction.transaction_type === 'buy' && analysis.smartMoneyAnalysis.buy_pressure > 0.6) {
      return 'buy';
    }

    if (transaction.transaction_type === 'sell' && analysis.smartMoneyAnalysis.buy_pressure < 0.4) {
      return 'sell';
    }

    return 'hold';
  }

  calculatePriceTargets(token, signalType, analysis) {
    const currentPrice = parseFloat(token.current_price_usd);
    const supportLevel = analysis.technicalAnalysis.support_level;
    const resistanceLevel = analysis.technicalAnalysis.resistance_level;

    if (signalType === 'buy') {
      return {
        target: currentPrice * 1.5,
        stopLoss: Math.max(supportLevel, currentPrice * 0.85)
      };
    }

    if (signalType === 'sell') {
      return {
        target: currentPrice * 0.7,
        stopLoss: Math.min(resistanceLevel, currentPrice * 1.15)
      };
    }

    return {
      target: currentPrice,
      stopLoss: currentPrice
    };
  }

  generateNarrative(transaction, token, analysis) {
    const narratives = {
      buy: [
        `Smart money wallet just bought $${transaction.amount_usd} worth of ${token.symbol}. Market cap is only ${this.formatNumber(token.market_cap_usd)}, indicating significant upside potential with strong whale accumulation patterns.`,
        `Major smart money transaction detected: $${transaction.amount_usd} purchase of ${token.symbol}. Current buy pressure at ${(analysis.smartMoneyAnalysis.buy_pressure * 100).toFixed(1)}% suggests bullish momentum building.`,
        `Whale alert: Large ${token.symbol} accumulation of $${transaction.amount_usd}. Technical indicators show ${analysis.technicalAnalysis.price_change_24h > 0 ? 'positive' : 'consolidation'} momentum with low market cap offering high growth potential.`
      ],
      sell: [
        `Smart money is taking profits: $${transaction.amount_usd} ${token.symbol} sell detected. Consider profit-taking or position adjustment as institutional players reduce exposure.`,
        `Major whale dump alert: $${transaction.amount_usd} worth of ${token.symbol} sold. Sell pressure increasing with only ${(analysis.smartMoneyAnalysis.buy_pressure * 100).toFixed(1)}% buy pressure remaining.`,
        `Risk management signal: Smart money exiting ${token.symbol} position worth $${transaction.amount_usd}. Market dynamics shifting bearish with technical resistance at current levels.`
      ],
      hold: [
        `Smart money activity detected in ${token.symbol} but mixed signals suggest holding current positions. Market cap at ${this.formatNumber(token.market_cap_usd)} with balanced buy/sell pressure.`,
        `Neutral smart money signal for ${token.symbol}: $${transaction.amount_usd} transaction but market conditions suggest patience. Monitor for clearer directional moves.`
      ]
    };

    const options = narratives[signalType] || narratives.hold;
    return options[Math.floor(Math.random() * options.length)];
  }

  formatNumber(num) {
    const number = parseFloat(num) || 0;
    if (number >= 1000000) {
      return `$${(number / 1000000).toFixed(1)}M`;
    }
    if (number >= 1000) {
      return `$${(number / 1000).toFixed(1)}K`;
    }
    return `$${number.toFixed(0)}`;
  }

  async generateSignalsForUsers(signalData, transaction) {
    try {
      const activeUsers = await User.findAll({ status: 'active' });
      const signals = [];

      for (const user of activeUsers) {
        const hourlySignalCount = await TradingSignal.countByUser(user.user_id, 1);

        if (hourlySignalCount >= this.maxSignalsPerHour) {
          console.log(`User ${user.user_id} has reached hourly signal limit`);
          continue;
        }

        const userSignalData = {
          ...signalData,
          user_id: user.user_id,
          token_id: await this.getOrCreateTokenId(transaction.token_contract),
          smart_money_transaction_id: transaction.transaction_id
        };

        const signal = new TradingSignal(userSignalData);
        await signal.save();
        signals.push(signal);
      }

      return signals;

    } catch (error) {
      console.error('Error generating signals for users:', error);
      throw error;
    }
  }

  async getOrCreateTokenId(contractAddress) {
    let token = await Token.findByContract(contractAddress, 1);

    if (!token) {
      token = await Token.findOrCreate(contractAddress, 1, {
        symbol: 'UNKNOWN',
        name: 'Unknown Token',
        status: 'unknown'
      });
    }

    return token.token_id;
  }

  async generatePeriodicSignals() {
    try {
      console.log('Starting periodic signal generation...');

      const recentTransactions = await SmartMoneyTransaction.findRecent({
        hours_ago: 1,
        min_confidence: this.minConfidenceScore,
        limit: 10
      });

      for (const transaction of recentTransactions) {
        await this.processSmartMoneyTransaction(transaction);
      }

      console.log('Periodic signal generation completed');

    } catch (error) {
      console.error('Error in periodic signal generation:', error);
      throw error;
    }
  }

  async expireOldSignals() {
    try {
      const expiredSignals = await TradingSignal.findExpired();

      for (const signal of expiredSignals) {
        await signal.markAsExpired();
      }

      console.log(`Expired ${expiredSignals.length} old signals`);
      return expiredSignals.length;

    } catch (error) {
      console.error('Error expiring old signals:', error);
      throw error;
    }
  }

  async getSignalStatistics(days = 7) {
    try {
      const signals = await TradingSignal.findAll({
        limit: 1000,
        created_after: new Date(Date.now() - days * 24 * 60 * 60 * 1000)
      });

      const stats = {
        total_signals: signals.length,
        by_type: { buy: 0, sell: 0, hold: 0 },
        by_status: { pending: 0, sent: 0, triggered: 0, expired: 0 },
        avg_confidence: 0,
        top_tokens: {}
      };

      signals.forEach(signal => {
        stats.by_type[signal.signal_type]++;
        stats.by_status[signal.status]++;
        stats.avg_confidence += signal.confidence_score;
      });

      if (signals.length > 0) {
        stats.avg_confidence = stats.avg_confidence / signals.length;
      }

      return stats;

    } catch (error) {
      console.error('Error getting signal statistics:', error);
      throw error;
    }
  }
}

module.exports = new SignalGenerationService();
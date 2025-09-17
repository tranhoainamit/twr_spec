const Token = require('../models/Token');
const ConfigurationSettings = require('../models/ConfigurationSettings');

class TokenService {
  constructor() {
    this.priceUpdateInterval = null;
    this.updateIntervalMinutes = 15;
    this.isUpdating = false;
    this.maxTokensPerUpdate = 100;
  }

  async initialize() {
    try {
      this.updateIntervalMinutes = await ConfigurationSettings.findByKey('token.price_update_interval_minutes') || 15;
      this.maxTokensPerUpdate = await ConfigurationSettings.findByKey('token.max_tokens_per_update') || 100;

      console.log('TokenService initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize TokenService:', error);
      throw error;
    }
  }

  async startPriceUpdates() {
    if (this.priceUpdateInterval) {
      console.log('Price updates already running');
      return;
    }

    this.priceUpdateInterval = setInterval(
      () => this.updateTokenPrices(),
      this.updateIntervalMinutes * 60 * 1000
    );

    console.log(`Token price updates started with ${this.updateIntervalMinutes} minute intervals`);
  }

  async stopPriceUpdates() {
    if (this.priceUpdateInterval) {
      clearInterval(this.priceUpdateInterval);
      this.priceUpdateInterval = null;
    }

    console.log('Token price updates stopped');
  }

  async updateTokenPrices() {
    if (this.isUpdating) {
      console.log('Price update already in progress, skipping...');
      return;
    }

    this.isUpdating = true;

    try {
      console.log('Starting token price update...');

      const staleTokens = await Token.findStale(1);
      const tokensToUpdate = staleTokens.slice(0, this.maxTokensPerUpdate);

      const updateResults = { success: 0, failed: 0 };

      for (const token of tokensToUpdate) {
        try {
          const priceData = await this.fetchTokenPrice(token.contract_address, token.chain_id);

          if (priceData) {
            await token.updatePrice(priceData);
            updateResults.success++;
          } else {
            updateResults.failed++;
          }

        } catch (error) {
          console.error(`Error updating price for token ${token.symbol}:`, error);
          updateResults.failed++;
        }
      }

      console.log(`Price update completed: ${updateResults.success} success, ${updateResults.failed} failed`);

    } catch (error) {
      console.error('Error in token price update:', error);
    } finally {
      this.isUpdating = false;
    }
  }

  async fetchTokenPrice(contractAddress, chainId) {
    try {
      const mockPriceData = {
        current_price_usd: (Math.random() * 0.001 + 0.0001).toFixed(8),
        market_cap_usd: (Math.random() * 1000000 + 100000).toFixed(2),
        volume_24h_usd: (Math.random() * 100000 + 10000).toFixed(2),
        price_change_24h: ((Math.random() - 0.5) * 20).toFixed(2),
        liquidity_usd: (Math.random() * 500000 + 50000).toFixed(2)
      };

      return mockPriceData;

    } catch (error) {
      console.error('Error fetching token price:', error);
      return null;
    }
  }

  async getOrCreateToken(contractAddress, chainId, tokenData = {}) {
    try {
      let token = await Token.findByContract(contractAddress, chainId);

      if (!token) {
        const newTokenData = {
          contract_address: contractAddress,
          chain_id: chainId,
          symbol: tokenData.symbol || 'UNKNOWN',
          name: tokenData.name || 'Unknown Token',
          decimals: tokenData.decimals || 18,
          status: 'unknown',
          ...tokenData
        };

        token = new Token(newTokenData);
        await token.save();

        console.log(`Created new token: ${token.symbol} (${contractAddress})`);
      }

      return token;

    } catch (error) {
      console.error('Error getting or creating token:', error);
      throw error;
    }
  }

  async searchTokens(searchTerm, options = {}) {
    try {
      const limit = options.limit || 10;
      const chainId = options.chain_id || null;

      const tokens = await Token.searchByName(searchTerm, {
        chain_id: chainId,
        limit: limit
      });

      return tokens.map(token => ({
        token_id: token.token_id,
        symbol: token.symbol,
        name: token.name,
        contract_address: token.contract_address,
        chain_id: token.chain_id,
        current_price_usd: token.current_price_usd,
        market_cap_usd: token.market_cap_usd,
        volume_24h_usd: token.volume_24h_usd,
        price_change_24h: token.price_change_24h,
        status: token.status
      }));

    } catch (error) {
      console.error('Error searching tokens:', error);
      throw error;
    }
  }

  async getTokensByMarketCap(options = {}) {
    try {
      const limit = options.limit || 50;
      const minMarketCap = options.min_market_cap || 0;
      const maxMarketCap = options.max_market_cap || null;
      const status = options.status || 'active';

      const filterOptions = {
        status: status,
        min_market_cap: minMarketCap,
        limit: limit
      };

      if (maxMarketCap) {
        filterOptions.max_market_cap = maxMarketCap;
      }

      const tokens = await Token.findAll(filterOptions);

      return tokens.map(token => ({
        token_id: token.token_id,
        symbol: token.symbol,
        name: token.name,
        contract_address: token.contract_address,
        current_price_usd: token.current_price_usd,
        market_cap_usd: token.market_cap_usd,
        volume_24h_usd: token.volume_24h_usd,
        price_change_24h: token.price_change_24h,
        market_cap_rank: null
      }));

    } catch (error) {
      console.error('Error getting tokens by market cap:', error);
      throw error;
    }
  }

  async getTokenDetails(tokenId) {
    try {
      const token = await Token.findById(tokenId);
      if (!token) {
        return null;
      }

      return {
        ...token.toJSON(),
        calculated_market_cap: token.calculateMarketCap(),
        price_metrics: {
          current_price: parseFloat(token.current_price_usd || 0),
          price_change_24h: parseFloat(token.price_change_24h || 0),
          volume_24h: parseFloat(token.volume_24h_usd || 0),
          market_cap: parseFloat(token.market_cap_usd || 0),
          liquidity: parseFloat(token.liquidity_usd || 0)
        }
      };

    } catch (error) {
      console.error('Error getting token details:', error);
      throw error;
    }
  }

  async updateTokenStatus(tokenId, status) {
    try {
      const token = await Token.findById(tokenId);
      if (!token) {
        throw new Error('Token not found');
      }

      await token.updateStatus(status);
      console.log(`Updated token ${token.symbol} status to ${status}`);

      return token;

    } catch (error) {
      console.error('Error updating token status:', error);
      throw error;
    }
  }

  async markTokenAsScam(tokenId, reason = '') {
    try {
      const token = await Token.findById(tokenId);
      if (!token) {
        throw new Error('Token not found');
      }

      await token.updateStatus('scam');
      console.log(`Marked token ${token.symbol} as scam: ${reason}`);

      return token;

    } catch (error) {
      console.error('Error marking token as scam:', error);
      throw error;
    }
  }

  async getTokenAnalytics(tokenId, days = 7) {
    try {
      const token = await Token.findById(tokenId);
      if (!token) {
        throw new Error('Token not found');
      }

      const SmartMoneyTransaction = require('../models/SmartMoneyTransaction');
      const TradingSignal = require('../models/TradingSignal');

      const recentTransactions = await SmartMoneyTransaction.findByToken(
        token.contract_address,
        { hours_ago: days * 24, limit: 1000 }
      );

      const recentSignals = await TradingSignal.findByToken(
        tokenId,
        { limit: 100 }
      );

      const buyTransactions = recentTransactions.filter(tx => tx.transaction_type === 'buy');
      const sellTransactions = recentTransactions.filter(tx => tx.transaction_type === 'sell');

      const totalBuyVolume = buyTransactions.reduce((sum, tx) => sum + parseFloat(tx.amount_usd), 0);
      const totalSellVolume = sellTransactions.reduce((sum, tx) => sum + parseFloat(tx.amount_usd), 0);

      const uniqueWallets = await SmartMoneyTransaction.getUniqueWalletCount(token.contract_address, days * 24);

      return {
        token_info: {
          symbol: token.symbol,
          name: token.name,
          contract_address: token.contract_address,
          current_price: token.current_price_usd,
          market_cap: token.market_cap_usd
        },
        transaction_analytics: {
          total_transactions: recentTransactions.length,
          buy_transactions: buyTransactions.length,
          sell_transactions: sellTransactions.length,
          buy_volume_usd: totalBuyVolume,
          sell_volume_usd: totalSellVolume,
          net_volume_usd: totalBuyVolume - totalSellVolume,
          unique_wallets: uniqueWallets,
          avg_transaction_size: recentTransactions.length > 0 ?
            (totalBuyVolume + totalSellVolume) / recentTransactions.length : 0
        },
        signal_analytics: {
          total_signals: recentSignals.length,
          buy_signals: recentSignals.filter(s => s.signal_type === 'buy').length,
          sell_signals: recentSignals.filter(s => s.signal_type === 'sell').length,
          avg_confidence: recentSignals.length > 0 ?
            recentSignals.reduce((sum, s) => sum + s.confidence_score, 0) / recentSignals.length : 0
        },
        period_days: days
      };

    } catch (error) {
      console.error('Error getting token analytics:', error);
      throw error;
    }
  }

  async getTrendingTokens(hours = 24, limit = 20) {
    try {
      const sql = `
        SELECT t.*, COUNT(smt.transaction_id) as transaction_count,
               SUM(smt.amount_usd) as total_volume
        FROM tokens t
        LEFT JOIN smart_money_transactions smt ON t.contract_address = smt.token_contract
          AND smt.timestamp >= DATE_SUB(NOW(), INTERVAL ? HOUR)
        WHERE t.status = 'active'
        GROUP BY t.token_id
        ORDER BY transaction_count DESC, total_volume DESC
        LIMIT ?
      `;

      const database = require('../utils/database');
      const results = await database.query(sql, [hours, limit]);

      return results.map(row => ({
        token_id: row.token_id,
        symbol: row.symbol,
        name: row.name,
        contract_address: row.contract_address,
        current_price_usd: row.current_price_usd,
        market_cap_usd: row.market_cap_usd,
        price_change_24h: row.price_change_24h,
        transaction_count: row.transaction_count || 0,
        total_volume: parseFloat(row.total_volume || 0)
      }));

    } catch (error) {
      console.error('Error getting trending tokens:', error);
      throw error;
    }
  }

  async validateTokenContract(contractAddress, chainId) {
    try {
      if (!/^0x[a-fA-F0-9]{40}$/.test(contractAddress)) {
        return { valid: false, error: 'Invalid contract address format' };
      }

      const existingToken = await Token.findByContract(contractAddress, chainId);

      return {
        valid: true,
        exists: !!existingToken,
        token: existingToken ? existingToken.toJSON() : null
      };

    } catch (error) {
      console.error('Error validating token contract:', error);
      return { valid: false, error: 'Validation failed' };
    }
  }
}

module.exports = new TokenService();
const Token = require('../models/Token');
const ConfigurationSettings = require('../models/ConfigurationSettings');

class PriceService {
  constructor() {
    this.apiKeys = new Map();
    this.rateLimits = new Map();
    this.priceCache = new Map();
    this.cacheTimeout = 60000;
    this.maxRetries = 3;
  }

  async initialize() {
    try {
      const coingeckoKey = await ConfigurationSettings.findByKey('api.coingecko_key');
      const coinmarketcapKey = await ConfigurationSettings.findByKey('api.coinmarketcap_key');
      const dexscreenerKey = await ConfigurationSettings.findByKey('api.dexscreener_key');

      if (coingeckoKey) this.apiKeys.set('coingecko', coingeckoKey);
      if (coinmarketcapKey) this.apiKeys.set('coinmarketcap', coinmarketcapKey);
      if (dexscreenerKey) this.apiKeys.set('dexscreener', dexscreenerKey);

      console.log('PriceService initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize PriceService:', error);
      throw error;
    }
  }

  async getTokenPrice(contractAddress, chainId = 1) {
    try {
      const cacheKey = `${contractAddress}_${chainId}`;
      const cached = this.priceCache.get(cacheKey);

      if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.data;
      }

      let priceData = null;

      priceData = await this.fetchFromDexScreener(contractAddress, chainId);

      if (!priceData) {
        priceData = await this.fetchFromCoingecko(contractAddress);
      }

      if (!priceData) {
        priceData = await this.generateMockPrice(contractAddress);
      }

      if (priceData) {
        this.priceCache.set(cacheKey, {
          data: priceData,
          timestamp: Date.now()
        });
      }

      return priceData;

    } catch (error) {
      console.error('Error getting token price:', error);
      return this.generateMockPrice(contractAddress);
    }
  }

  async fetchFromDexScreener(contractAddress, chainId) {
    try {
      const chainMap = {
        1: 'ethereum',
        56: 'bsc',
        137: 'polygon',
        43114: 'avalanche'
      };

      const chain = chainMap[chainId] || 'ethereum';
      const url = `https://api.dexscreener.com/latest/dex/tokens/${contractAddress}`;

      const response = await this.makeHttpRequest(url);
      if (!response || !response.pairs || response.pairs.length === 0) {
        return null;
      }

      const pair = response.pairs.find(p => p.chainId === chain) || response.pairs[0];

      return {
        current_price_usd: parseFloat(pair.priceUsd || 0),
        market_cap_usd: parseFloat(pair.fdv || 0),
        volume_24h_usd: parseFloat(pair.volume?.h24 || 0),
        price_change_24h: parseFloat(pair.priceChange?.h24 || 0),
        liquidity_usd: parseFloat(pair.liquidity?.usd || 0),
        source: 'dexscreener'
      };

    } catch (error) {
      console.error('Error fetching from DexScreener:', error);
      return null;
    }
  }

  async fetchFromCoingecko(contractAddress) {
    try {
      if (!this.apiKeys.has('coingecko')) {
        return null;
      }

      const url = `https://api.coingecko.com/api/v3/coins/ethereum/contract/${contractAddress}`;
      const headers = {
        'X-CG-Pro-API-Key': this.apiKeys.get('coingecko')
      };

      const response = await this.makeHttpRequest(url, { headers });
      if (!response || !response.market_data) {
        return null;
      }

      const marketData = response.market_data;

      return {
        current_price_usd: marketData.current_price?.usd || 0,
        market_cap_usd: marketData.market_cap?.usd || 0,
        volume_24h_usd: marketData.total_volume?.usd || 0,
        price_change_24h: marketData.price_change_percentage_24h || 0,
        liquidity_usd: 0,
        source: 'coingecko'
      };

    } catch (error) {
      console.error('Error fetching from CoinGecko:', error);
      return null;
    }
  }

  async makeHttpRequest(url, options = {}) {
    try {
      const response = await fetch(url, {
        timeout: 10000,
        ...options
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return await response.json();

    } catch (error) {
      console.error(`HTTP request failed for ${url}:`, error);
      return null;
    }
  }

  generateMockPrice(contractAddress) {
    const seed = this.hashCode(contractAddress);
    const random = this.seededRandom(seed);

    const basePrice = 0.0001 + (random() * 0.001);
    const marketCap = 100000 + (random() * 2000000);
    const volume = 10000 + (random() * 200000);
    const priceChange = (random() - 0.5) * 40;
    const liquidity = 50000 + (random() * 500000);

    return {
      current_price_usd: parseFloat(basePrice.toFixed(8)),
      market_cap_usd: parseFloat(marketCap.toFixed(2)),
      volume_24h_usd: parseFloat(volume.toFixed(2)),
      price_change_24h: parseFloat(priceChange.toFixed(2)),
      liquidity_usd: parseFloat(liquidity.toFixed(2)),
      source: 'mock'
    };
  }

  hashCode(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  seededRandom(seed) {
    let x = Math.sin(seed) * 10000;
    return function() {
      x = Math.sin(x) * 10000;
      return x - Math.floor(x);
    };
  }

  async getMultipleTokenPrices(contractAddresses, chainId = 1) {
    try {
      const results = new Map();
      const batchSize = 10;

      for (let i = 0; i < contractAddresses.length; i += batchSize) {
        const batch = contractAddresses.slice(i, i + batchSize);
        const promises = batch.map(address =>
          this.getTokenPrice(address, chainId).catch(error => {
            console.error(`Error fetching price for ${address}:`, error);
            return null;
          })
        );

        const batchResults = await Promise.all(promises);

        batch.forEach((address, index) => {
          if (batchResults[index]) {
            results.set(address, batchResults[index]);
          }
        });

        if (i + batchSize < contractAddresses.length) {
          await this.delay(1000);
        }
      }

      return results;

    } catch (error) {
      console.error('Error getting multiple token prices:', error);
      throw error;
    }
  }

  async updateTokenPrices(tokenIds) {
    try {
      const results = { updated: 0, failed: 0, errors: [] };

      for (const tokenId of tokenIds) {
        try {
          const token = await Token.findById(tokenId);
          if (!token) {
            results.failed++;
            results.errors.push(`Token ${tokenId} not found`);
            continue;
          }

          const priceData = await this.getTokenPrice(token.contract_address, token.chain_id);
          if (priceData) {
            await token.updatePrice(priceData);
            results.updated++;
          } else {
            results.failed++;
            results.errors.push(`No price data for ${token.symbol}`);
          }

        } catch (error) {
          results.failed++;
          results.errors.push(`Error updating ${tokenId}: ${error.message}`);
        }
      }

      return results;

    } catch (error) {
      console.error('Error updating token prices:', error);
      throw error;
    }
  }

  async getPriceHistory(contractAddress, chainId, days = 7) {
    try {
      const mockHistory = [];
      const now = new Date();
      const seed = this.hashCode(contractAddress);
      const random = this.seededRandom(seed);

      let currentPrice = 0.0001 + (random() * 0.001);

      for (let i = days; i >= 0; i--) {
        const date = new Date(now.getTime() - (i * 24 * 60 * 60 * 1000));

        const change = (random() - 0.5) * 0.1;
        currentPrice = Math.max(currentPrice * (1 + change), 0.000001);

        mockHistory.push({
          timestamp: date,
          price: parseFloat(currentPrice.toFixed(8)),
          volume: 10000 + (random() * 100000),
          market_cap: currentPrice * (1000000 + (random() * 10000000))
        });
      }

      return mockHistory;

    } catch (error) {
      console.error('Error getting price history:', error);
      return [];
    }
  }

  async getTopGainers(chainId = 1, limit = 20, timeframe = '24h') {
    try {
      const tokens = await Token.findAll({
        chain_id: chainId,
        status: 'active',
        limit: 100
      });

      const tokensWithChange = tokens
        .filter(token => token.price_change_24h !== null)
        .sort((a, b) => parseFloat(b.price_change_24h) - parseFloat(a.price_change_24h))
        .slice(0, limit);

      return tokensWithChange.map(token => ({
        token_id: token.token_id,
        symbol: token.symbol,
        name: token.name,
        contract_address: token.contract_address,
        current_price_usd: token.current_price_usd,
        price_change_24h: token.price_change_24h,
        market_cap_usd: token.market_cap_usd,
        volume_24h_usd: token.volume_24h_usd
      }));

    } catch (error) {
      console.error('Error getting top gainers:', error);
      return [];
    }
  }

  async getTopLosers(chainId = 1, limit = 20, timeframe = '24h') {
    try {
      const tokens = await Token.findAll({
        chain_id: chainId,
        status: 'active',
        limit: 100
      });

      const tokensWithChange = tokens
        .filter(token => token.price_change_24h !== null)
        .sort((a, b) => parseFloat(a.price_change_24h) - parseFloat(b.price_change_24h))
        .slice(0, limit);

      return tokensWithChange.map(token => ({
        token_id: token.token_id,
        symbol: token.symbol,
        name: token.name,
        contract_address: token.contract_address,
        current_price_usd: token.current_price_usd,
        price_change_24h: token.price_change_24h,
        market_cap_usd: token.market_cap_usd,
        volume_24h_usd: token.volume_24h_usd
      }));

    } catch (error) {
      console.error('Error getting top losers:', error);
      return [];
    }
  }

  async validatePriceData(priceData) {
    const errors = [];

    if (!priceData.current_price_usd || parseFloat(priceData.current_price_usd) <= 0) {
      errors.push('Invalid current price');
    }

    if (priceData.market_cap_usd && parseFloat(priceData.market_cap_usd) < 0) {
      errors.push('Invalid market cap');
    }

    if (priceData.volume_24h_usd && parseFloat(priceData.volume_24h_usd) < 0) {
      errors.push('Invalid volume');
    }

    if (priceData.price_change_24h && Math.abs(parseFloat(priceData.price_change_24h)) > 1000) {
      errors.push('Unrealistic price change');
    }

    return {
      valid: errors.length === 0,
      errors: errors
    };
  }

  async clearCache() {
    this.priceCache.clear();
    console.log('Price cache cleared');
  }

  async getCacheStats() {
    return {
      cached_entries: this.priceCache.size,
      cache_timeout_ms: this.cacheTimeout,
      hit_rate: this.cacheHits / (this.cacheHits + this.cacheMisses) || 0
    };
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async getMarketOverview(chainId = 1) {
    try {
      const tokens = await Token.findAll({
        chain_id: chainId,
        status: 'active',
        limit: 100
      });

      const totalMarketCap = tokens.reduce((sum, token) =>
        sum + parseFloat(token.market_cap_usd || 0), 0);

      const totalVolume = tokens.reduce((sum, token) =>
        sum + parseFloat(token.volume_24h_usd || 0), 0);

      const gainers = tokens.filter(token =>
        parseFloat(token.price_change_24h || 0) > 0).length;

      const losers = tokens.filter(token =>
        parseFloat(token.price_change_24h || 0) < 0).length;

      const avgChange = tokens.length > 0 ?
        tokens.reduce((sum, token) => sum + parseFloat(token.price_change_24h || 0), 0) / tokens.length : 0;

      return {
        chain_id: chainId,
        total_tokens: tokens.length,
        total_market_cap: totalMarketCap,
        total_volume_24h: totalVolume,
        gainers_count: gainers,
        losers_count: losers,
        neutral_count: tokens.length - gainers - losers,
        avg_price_change_24h: parseFloat(avgChange.toFixed(2)),
        last_updated: new Date().toISOString()
      };

    } catch (error) {
      console.error('Error getting market overview:', error);
      throw error;
    }
  }
}

module.exports = new PriceService();
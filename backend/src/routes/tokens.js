const express = require('express');
const router = express.Router();
const Token = require('../models/Token');
const TokenService = require('../services/TokenService');
const PriceService = require('../services/PriceService');
const SmartMoneyTransaction = require('../models/SmartMoneyTransaction');

// GET /api/tokens
router.get('/', async (req, res) => {
  try {
    const {
      status = 'active',
      chain_id,
      min_market_cap,
      max_market_cap,
      limit = 50,
      offset = 0
    } = req.query;

    const options = {
      status,
      limit: parseInt(limit),
      offset: parseInt(offset)
    };

    if (chain_id) options.chain_id = parseInt(chain_id);
    if (min_market_cap) options.min_market_cap = parseFloat(min_market_cap);
    if (max_market_cap) options.max_market_cap = parseFloat(max_market_cap);

    const tokens = await Token.findAll(options);

    res.json({
      tokens: tokens.map(token => token.toJSON()),
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: tokens.length
      }
    });

  } catch (error) {
    console.error('Error fetching tokens:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/:token_id
router.get('/:token_id', async (req, res) => {
  try {
    const { token_id } = req.params;

    const tokenDetails = await TokenService.getTokenDetails(token_id);
    if (!tokenDetails) {
      return res.status(404).json({ error: 'Token not found' });
    }

    res.json({ token: tokenDetails });

  } catch (error) {
    console.error('Error fetching token details:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/search/:search_term
router.get('/search/:search_term', async (req, res) => {
  try {
    const { search_term } = req.params;
    const { chain_id, limit = 20 } = req.query;

    if (search_term.length < 2) {
      return res.status(400).json({
        error: 'Search term must be at least 2 characters'
      });
    }

    const options = { limit: parseInt(limit) };
    if (chain_id) options.chain_id = parseInt(chain_id);

    const tokens = await TokenService.searchTokens(search_term, options);

    res.json({
      search_term,
      tokens,
      total_results: tokens.length
    });

  } catch (error) {
    console.error('Error searching tokens:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/by-symbol/:symbol
router.get('/by-symbol/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { chain_id, status = 'active', limit = 10 } = req.query;

    const options = {
      status,
      limit: parseInt(limit)
    };

    if (chain_id) options.chain_id = parseInt(chain_id);

    const tokens = await Token.findBySymbol(symbol, options);

    res.json({
      symbol,
      tokens: tokens.map(token => token.toJSON()),
      total_results: tokens.length
    });

  } catch (error) {
    console.error('Error fetching tokens by symbol:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/by-contract/:contract_address
router.get('/by-contract/:contract_address', async (req, res) => {
  try {
    const { contract_address } = req.params;
    const { chain_id = 1 } = req.query;

    const token = await Token.findByContract(contract_address, parseInt(chain_id));
    if (!token) {
      return res.status(404).json({ error: 'Token not found' });
    }

    res.json({ token: token.toJSON() });

  } catch (error) {
    console.error('Error fetching token by contract:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/tokens
router.post('/', async (req, res) => {
  try {
    const {
      contract_address,
      symbol,
      name,
      chain_id = 1,
      decimals = 18,
      total_supply,
      status = 'unknown'
    } = req.body;

    if (!contract_address || !symbol || !name) {
      return res.status(400).json({
        error: 'Contract address, symbol, and name are required'
      });
    }

    const existingToken = await Token.findByContract(contract_address, chain_id);
    if (existingToken) {
      return res.status(409).json({
        error: 'Token with this contract address and chain already exists'
      });
    }

    const tokenData = {
      contract_address,
      symbol,
      name,
      chain_id,
      decimals,
      total_supply,
      status
    };

    const token = new Token(tokenData);
    await token.save();

    res.status(201).json({
      message: 'Token created successfully',
      token: token.toJSON()
    });

  } catch (error) {
    console.error('Error creating token:', error);

    if (error.message.includes('Validation failed')) {
      return res.status(400).json({ error: error.message });
    }

    if (error.message.includes('already exists')) {
      return res.status(409).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/tokens/:token_id
router.put('/:token_id', async (req, res) => {
  try {
    const { token_id } = req.params;
    const updates = req.body;

    const token = await Token.findById(token_id);
    if (!token) {
      return res.status(404).json({ error: 'Token not found' });
    }

    Object.keys(updates).forEach(key => {
      if (updates[key] !== undefined && key !== 'token_id') {
        token[key] = updates[key];
      }
    });

    await token.save();

    res.json({
      message: 'Token updated successfully',
      token: token.toJSON()
    });

  } catch (error) {
    console.error('Error updating token:', error);

    if (error.message.includes('Validation failed')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/tokens/:token_id/status
router.put('/:token_id/status', async (req, res) => {
  try {
    const { token_id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'Status is required' });
    }

    const token = await TokenService.updateTokenStatus(token_id, status);

    res.json({
      message: 'Token status updated successfully',
      token: {
        token_id: token.token_id,
        symbol: token.symbol,
        status: token.status
      }
    });

  } catch (error) {
    console.error('Error updating token status:', error);

    if (error.message.includes('Token not found')) {
      return res.status(404).json({ error: error.message });
    }

    if (error.message.includes('Invalid status')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/tokens/:token_id/mark-scam
router.post('/:token_id/mark-scam', async (req, res) => {
  try {
    const { token_id } = req.params;
    const { reason = '' } = req.body;

    const token = await TokenService.markTokenAsScam(token_id, reason);

    res.json({
      message: 'Token marked as scam successfully',
      token: {
        token_id: token.token_id,
        symbol: token.symbol,
        status: token.status
      }
    });

  } catch (error) {
    console.error('Error marking token as scam:', error);

    if (error.message.includes('Token not found')) {
      return res.status(404).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/:token_id/price
router.get('/:token_id/price', async (req, res) => {
  try {
    const { token_id } = req.params;

    const token = await Token.findById(token_id);
    if (!token) {
      return res.status(404).json({ error: 'Token not found' });
    }

    const priceData = await PriceService.getTokenPrice(
      token.contract_address,
      token.chain_id
    );

    res.json({
      token: {
        symbol: token.symbol,
        contract_address: token.contract_address
      },
      price_data: priceData
    });

  } catch (error) {
    console.error('Error fetching token price:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/tokens/:token_id/update-price
router.post('/:token_id/update-price', async (req, res) => {
  try {
    const { token_id } = req.params;

    const token = await Token.findById(token_id);
    if (!token) {
      return res.status(404).json({ error: 'Token not found' });
    }

    const priceData = await PriceService.getTokenPrice(
      token.contract_address,
      token.chain_id
    );

    if (priceData) {
      await token.updatePrice(priceData);
    }

    res.json({
      message: 'Token price updated successfully',
      token: {
        symbol: token.symbol,
        current_price_usd: token.current_price_usd,
        last_updated: token.last_updated
      }
    });

  } catch (error) {
    console.error('Error updating token price:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/:token_id/analytics
router.get('/:token_id/analytics', async (req, res) => {
  try {
    const { token_id } = req.params;
    const { days = 7 } = req.query;

    const analytics = await TokenService.getTokenAnalytics(token_id, parseInt(days));

    res.json(analytics);

  } catch (error) {
    console.error('Error fetching token analytics:', error);

    if (error.message.includes('Token not found')) {
      return res.status(404).json({ error: error.message });
    }

    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/trending/list
router.get('/trending/list', async (req, res) => {
  try {
    const { hours = 24, limit = 20 } = req.query;

    const trendingTokens = await TokenService.getTrendingTokens(
      parseInt(hours),
      parseInt(limit)
    );

    res.json({
      trending_tokens: trendingTokens,
      period_hours: parseInt(hours),
      total_count: trendingTokens.length
    });

  } catch (error) {
    console.error('Error fetching trending tokens:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/market-cap/top
router.get('/market-cap/top', async (req, res) => {
  try {
    const {
      limit = 50,
      min_market_cap = 0,
      max_market_cap,
      status = 'active'
    } = req.query;

    const options = {
      limit: parseInt(limit),
      min_market_cap: parseFloat(min_market_cap),
      status
    };

    if (max_market_cap) {
      options.max_market_cap = parseFloat(max_market_cap);
    }

    const tokens = await TokenService.getTokensByMarketCap(options);

    res.json({
      tokens,
      filters: options,
      total_count: tokens.length
    });

  } catch (error) {
    console.error('Error fetching tokens by market cap:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/gainers/top
router.get('/gainers/top', async (req, res) => {
  try {
    const { chain_id = 1, limit = 20, timeframe = '24h' } = req.query;

    const topGainers = await PriceService.getTopGainers(
      parseInt(chain_id),
      parseInt(limit),
      timeframe
    );

    res.json({
      top_gainers: topGainers,
      chain_id: parseInt(chain_id),
      timeframe,
      total_count: topGainers.length
    });

  } catch (error) {
    console.error('Error fetching top gainers:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/tokens/losers/top
router.get('/losers/top', async (req, res) => {
  try {
    const { chain_id = 1, limit = 20, timeframe = '24h' } = req.query;

    const topLosers = await PriceService.getTopLosers(
      parseInt(chain_id),
      parseInt(limit),
      timeframe
    );

    res.json({
      top_losers: topLosers,
      chain_id: parseInt(chain_id),
      timeframe,
      total_count: topLosers.length
    });

  } catch (error) {
    console.error('Error fetching top losers:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/tokens/validate-contract
router.post('/validate-contract', async (req, res) => {
  try {
    const { contract_address, chain_id = 1 } = req.body;

    if (!contract_address) {
      return res.status(400).json({
        error: 'Contract address is required'
      });
    }

    const validation = await TokenService.validateTokenContract(
      contract_address,
      parseInt(chain_id)
    );

    res.json(validation);

  } catch (error) {
    console.error('Error validating token contract:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/tokens/:token_id
router.delete('/:token_id', async (req, res) => {
  try {
    const { token_id } = req.params;

    const token = await Token.findById(token_id);
    if (!token) {
      return res.status(404).json({ error: 'Token not found' });
    }

    await token.delete();

    res.json({ message: 'Token deleted successfully' });

  } catch (error) {
    console.error('Error deleting token:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
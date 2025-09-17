const TelegramBot = require('node-telegram-bot-api');
const TelegramChannel = require('../models/TelegramChannel');
const ConfigurationSettings = require('../models/ConfigurationSettings');

class TelegramService {
  constructor() {
    this.bot = null;
    this.webhookUrl = null;
    this.isInitialized = false;
    this.messageHandlers = new Map();
    this.channelProcessors = new Map();
  }

  async initialize() {
    try {
      const botToken = await ConfigurationSettings.findByKey('telegram.bot_token');
      const webhookUrl = await ConfigurationSettings.findByKey('telegram.webhook_url');

      if (!botToken) {
        throw new Error('Telegram bot token not configured');
      }

      this.bot = new TelegramBot(botToken, { polling: false });
      this.webhookUrl = webhookUrl;

      if (this.webhookUrl) {
        await this.bot.setWebHook(this.webhookUrl);
      }

      this.setupDefaultHandlers();
      this.isInitialized = true;

      console.log('TelegramService initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize TelegramService:', error);
      throw error;
    }
  }

  setupDefaultHandlers() {
    this.addMessageHandler('smart_money_activity', this.processSmartMoneyMessage.bind(this));
    this.addMessageHandler('off_chain_news', this.processNewsMessage.bind(this));
  }

  addMessageHandler(channelType, handler) {
    this.messageHandlers.set(channelType, handler);
  }

  addChannelProcessor(channelId, processor) {
    this.channelProcessors.set(channelId, processor);
  }

  async processWebhookUpdate(update) {
    if (!this.isInitialized) {
      throw new Error('TelegramService not initialized');
    }

    try {
      if (update.message) {
        await this.handleMessage(update.message);
      } else if (update.channel_post) {
        await this.handleChannelPost(update.channel_post);
      }
    } catch (error) {
      console.error('Error processing webhook update:', error);
      throw error;
    }
  }

  async handleMessage(message) {
    const chatId = message.chat.id;
    const messageText = message.text || message.caption || '';

    const channel = await TelegramChannel.findByTelegramId(chatId);
    if (!channel) {
      console.log(`Received message from unregistered chat: ${chatId}`);
      return;
    }

    await this.processChannelMessage(channel, message, messageText);
  }

  async handleChannelPost(channelPost) {
    const chatId = channelPost.chat.id;
    const messageText = channelPost.text || channelPost.caption || '';

    const channel = await TelegramChannel.findByTelegramId(chatId);
    if (!channel || channel.status !== 'active') {
      console.log(`Received post from inactive/unregistered channel: ${chatId}`);
      return;
    }

    await this.processChannelMessage(channel, channelPost, messageText);
  }

  async processChannelMessage(channel, message, messageText) {
    try {
      await channel.updateLastMessageId(message.message_id);

      const handler = this.messageHandlers.get(channel.channel_type);
      if (handler) {
        await handler(channel, message, messageText);
      }

      const processor = this.channelProcessors.get(channel.channel_id);
      if (processor) {
        await processor(channel, message, messageText);
      }

    } catch (error) {
      console.error(`Error processing message from channel ${channel.channel_id}:`, error);
      await channel.updateStatus('error');
    }
  }

  async processSmartMoneyMessage(channel, message, messageText) {
    const SmartMoneyTransaction = require('../models/SmartMoneyTransaction');

    try {
      const transactionData = this.parseSmartMoneyMessage(messageText);
      if (!transactionData) {
        return;
      }

      transactionData.channel_id = channel.channel_id;
      transactionData.timestamp = new Date(message.date * 1000);
      transactionData.raw_message = messageText;

      const transaction = new SmartMoneyTransaction(transactionData);
      await transaction.save();

      console.log(`Smart money transaction saved: ${transaction.transaction_id}`);
      return transaction;

    } catch (error) {
      console.error('Error processing smart money message:', error);
      throw error;
    }
  }

  parseSmartMoneyMessage(messageText) {
    const patterns = {
      wallet: /(?:wallet|address):\s*(0x[a-fA-F0-9]{40})/i,
      token: /(?:token|contract):\s*(0x[a-fA-F0-9]{40})/i,
      amount: /(?:amount|value):\s*\$?([\d,]+(?:\.\d+)?)/i,
      type: /(?:bought|sold|buy|sell)/i,
      hash: /(?:hash|tx):\s*(0x[a-fA-F0-9]{64})/i
    };

    const walletMatch = messageText.match(patterns.wallet);
    const tokenMatch = messageText.match(patterns.token);
    const amountMatch = messageText.match(patterns.amount);
    const typeMatch = messageText.match(patterns.type);
    const hashMatch = messageText.match(patterns.hash);

    if (!walletMatch || !tokenMatch || !amountMatch || !typeMatch) {
      return null;
    }

    const transactionType = typeMatch[0].toLowerCase().includes('buy') ? 'buy' : 'sell';
    const amountUsd = parseFloat(amountMatch[1].replace(/,/g, ''));

    const confidenceScore = this.calculateConfidenceScore(messageText, {
      hasWallet: !!walletMatch,
      hasToken: !!tokenMatch,
      hasAmount: !!amountMatch,
      hasHash: !!hashMatch
    });

    return {
      wallet_address: walletMatch[1],
      token_contract: tokenMatch[1],
      transaction_type: transactionType,
      amount_usd: amountUsd,
      transaction_hash: hashMatch ? hashMatch[1] : null,
      confidence_score: confidenceScore
    };
  }

  calculateConfidenceScore(messageText, features) {
    let score = 0.5;

    if (features.hasWallet) score += 0.2;
    if (features.hasToken) score += 0.2;
    if (features.hasAmount) score += 0.15;
    if (features.hasHash) score += 0.15;

    if (messageText.toLowerCase().includes('verified')) score += 0.1;
    if (messageText.toLowerCase().includes('confirmed')) score += 0.1;

    if (messageText.includes('💰') || messageText.includes('🚀')) score += 0.05;

    return Math.min(Math.max(score, 0), 1);
  }

  async processNewsMessage(channel, message, messageText) {
    const NewsEvent = require('../models/NewsEvent');

    try {
      const newsData = this.parseNewsMessage(messageText);
      if (!newsData) {
        return;
      }

      newsData.channel_id = channel.channel_id;
      newsData.timestamp = new Date(message.date * 1000);
      newsData.source_message_id = message.message_id;

      const newsEvent = new NewsEvent(newsData);
      await newsEvent.save();

      console.log(`News event saved: ${newsEvent.news_id}`);
      return newsEvent;

    } catch (error) {
      console.error('Error processing news message:', error);
      throw error;
    }
  }

  parseNewsMessage(messageText) {
    const eventTypes = {
      'launch': 'token_launch',
      'partnership': 'partnership',
      'listing': 'listing',
      'burn': 'burn',
      'airdrop': 'airdrop',
      'hack': 'hack',
      'regulation': 'regulation'
    };

    let detectedType = null;
    for (const [keyword, type] of Object.entries(eventTypes)) {
      if (messageText.toLowerCase().includes(keyword)) {
        detectedType = type;
        break;
      }
    }

    if (!detectedType) {
      return null;
    }

    const sentiment = this.analyzeSentiment(messageText);
    const impactScore = this.calculateImpactScore(messageText, detectedType);
    const relatedTokens = this.extractTokenContracts(messageText);

    const title = this.extractTitle(messageText);
    if (!title || title.length < 5) {
      return null;
    }

    return {
      event_type: detectedType,
      title: title,
      content: messageText.substring(0, 2000),
      sentiment: sentiment,
      impact_score: impactScore,
      related_tokens: relatedTokens
    };
  }

  analyzeSentiment(messageText) {
    const positiveWords = ['bullish', 'moon', 'pump', 'rocket', 'partnership', 'launch', 'listing'];
    const negativeWords = ['bearish', 'dump', 'crash', 'hack', 'scam', 'rug', 'exit'];

    const text = messageText.toLowerCase();
    let positiveCount = 0;
    let negativeCount = 0;

    positiveWords.forEach(word => {
      if (text.includes(word)) positiveCount++;
    });

    negativeWords.forEach(word => {
      if (text.includes(word)) negativeCount++;
    });

    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  calculateImpactScore(messageText, eventType) {
    let baseScore = 0.5;

    const impactMultipliers = {
      'token_launch': 0.8,
      'partnership': 0.7,
      'listing': 0.9,
      'burn': 0.6,
      'airdrop': 0.5,
      'hack': 0.9,
      'regulation': 0.8
    };

    baseScore = impactMultipliers[eventType] || 0.5;

    if (messageText.toLowerCase().includes('major')) baseScore += 0.1;
    if (messageText.toLowerCase().includes('breaking')) baseScore += 0.1;
    if (messageText.includes('🚨') || messageText.includes('⚠️')) baseScore += 0.05;

    return Math.min(Math.max(baseScore, 0), 1);
  }

  extractTokenContracts(messageText) {
    const contractPattern = /0x[a-fA-F0-9]{40}/g;
    const matches = messageText.match(contractPattern);
    return matches ? [...new Set(matches)] : [];
  }

  extractTitle(messageText) {
    const lines = messageText.split('\n');
    const firstLine = lines[0].trim();

    if (firstLine.length > 200) {
      return firstLine.substring(0, 197) + '...';
    }

    return firstLine;
  }

  async sendMessage(chatId, message, options = {}) {
    if (!this.isInitialized) {
      throw new Error('TelegramService not initialized');
    }

    try {
      return await this.bot.sendMessage(chatId, message, options);
    } catch (error) {
      console.error('Error sending message:', error);
      throw error;
    }
  }

  async getChannelInfo(channelId) {
    if (!this.isInitialized) {
      throw new Error('TelegramService not initialized');
    }

    try {
      return await this.bot.getChat(channelId);
    } catch (error) {
      console.error('Error getting channel info:', error);
      throw error;
    }
  }

  async isChannelMember(channelId, userId) {
    if (!this.isInitialized) {
      throw new Error('TelegramService not initialized');
    }

    try {
      const member = await this.bot.getChatMember(channelId, userId);
      return ['creator', 'administrator', 'member'].includes(member.status);
    } catch (error) {
      return false;
    }
  }

  async getMe() {
    if (!this.isInitialized) {
      throw new Error('TelegramService not initialized');
    }

    return await this.bot.getMe();
  }

  async setWebhook(url) {
    if (!this.isInitialized) {
      throw new Error('TelegramService not initialized');
    }

    this.webhookUrl = url;
    return await this.bot.setWebHook(url);
  }

  async deleteWebhook() {
    if (!this.isInitialized) {
      throw new Error('TelegramService not initialized');
    }

    this.webhookUrl = null;
    return await this.bot.deleteWebHook();
  }

  getWebhookInfo() {
    if (!this.isInitialized) {
      throw new Error('TelegramService not initialized');
    }

    return this.bot.getWebHookInfo();
  }
}

module.exports = new TelegramService();
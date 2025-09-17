const TelegramService = require('./TelegramService');
const User = require('../models/User');
const TradingSignal = require('../models/TradingSignal');
const ConfigurationSettings = require('../models/ConfigurationSettings');

class NotificationService {
  constructor() {
    this.notificationQueue = [];
    this.isProcessing = false;
    this.processingInterval = null;
    this.processIntervalSeconds = 30;
    this.maxRetries = 3;
    this.retryDelay = 5000;
  }

  async initialize() {
    try {
      this.processIntervalSeconds = await ConfigurationSettings.findByKey('notification.process_interval_seconds') || 30;

      console.log('NotificationService initialized successfully');
      return true;
    } catch (error) {
      console.error('Failed to initialize NotificationService:', error);
      throw error;
    }
  }

  async startProcessing() {
    if (this.processingInterval) {
      console.log('Notification processing already running');
      return;
    }

    this.processingInterval = setInterval(
      () => this.processNotificationQueue(),
      this.processIntervalSeconds * 1000
    );

    console.log(`Notification processing started with ${this.processIntervalSeconds} second intervals`);
  }

  async stopProcessing() {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }

    console.log('Notification processing stopped');
  }

  async sendTradingSignalNotification(signalId) {
    try {
      const signal = await TradingSignal.findById(signalId);
      if (!signal) {
        throw new Error('Signal not found');
      }

      const user = await User.findById(signal.user_id);
      if (!user || !user.telegram_user_id) {
        throw new Error('User not found or no Telegram ID');
      }

      const message = this.formatTradingSignalMessage(signal);

      await this.queueNotification({
        type: 'trading_signal',
        user_id: user.user_id,
        telegram_user_id: user.telegram_user_id,
        signal_id: signalId,
        message: message,
        priority: 'high',
        created_at: new Date()
      });

      console.log(`Queued trading signal notification for user ${user.user_id}`);
      return true;

    } catch (error) {
      console.error('Error sending trading signal notification:', error);
      throw error;
    }
  }

  formatTradingSignalMessage(signal) {
    const signalEmoji = signal.signal_type === 'buy' ? '📈' : signal.signal_type === 'sell' ? '📉' : '📊';
    const confidenceEmoji = signal.confidence_score >= 0.8 ? '🔥' : signal.confidence_score >= 0.6 ? '⚡' : '💡';

    return `${signalEmoji} ${confidenceEmoji} TRADING SIGNAL ALERT

🎯 Action: ${signal.signal_type.toUpperCase()}
💰 Entry: $${parseFloat(signal.entry_price).toFixed(8)}
🎯 Target: $${parseFloat(signal.target_price || 0).toFixed(8)}
🛡️ Stop Loss: $${parseFloat(signal.stop_loss || 0).toFixed(8)}
📊 Confidence: ${(signal.confidence_score * 100).toFixed(0)}%

📋 Analysis:
${signal.narrative}

⏰ Signal expires in ${this.getExpiryTime(signal.expires_at)}

⚠️ This is not financial advice. DYOR!`;
  }

  getExpiryTime(expiresAt) {
    if (!expiresAt) return '24 hours';

    const now = new Date();
    const expiry = new Date(expiresAt);
    const diffMs = expiry.getTime() - now.getTime();

    if (diffMs < 0) return 'EXPIRED';

    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  }

  async sendMilestoneNotification(signalId, milestone, performanceData) {
    try {
      const signal = await TradingSignal.findById(signalId);
      if (!signal) {
        throw new Error('Signal not found');
      }

      const user = await User.findById(signal.user_id);
      if (!user || !user.telegram_user_id) {
        throw new Error('User not found or no Telegram ID');
      }

      const message = this.formatMilestoneMessage(signal, milestone, performanceData);

      await this.queueNotification({
        type: 'milestone',
        user_id: user.user_id,
        telegram_user_id: user.telegram_user_id,
        signal_id: signalId,
        milestone: milestone,
        message: message,
        priority: 'high',
        created_at: new Date()
      });

      console.log(`Queued milestone notification ${milestone} for user ${user.user_id}`);
      return true;

    } catch (error) {
      console.error('Error sending milestone notification:', error);
      throw error;
    }
  }

  formatMilestoneMessage(signal, milestone, performanceData) {
    const milestoneEmojis = {
      '2x': '🎯',
      '3x': '🔥',
      '4x': '💎',
      '5x': '👑'
    };

    const emoji = milestoneEmojis[milestone] || '🎉';

    return `${emoji} ${milestone} MILESTONE REACHED! ${emoji}

🚀 Your ${signal.signal_type.toUpperCase()} signal has hit ${milestone}!

📈 Performance:
💰 Entry: $${parseFloat(signal.entry_price).toFixed(8)}
🎯 Current: $${parseFloat(performanceData.current_price).toFixed(8)}
📊 P&L: +${performanceData.pnl_percentage.toFixed(2)}%

⏰ Time to milestone: ${this.calculateTimeToMilestone(signal.created_at)}

🎉 Congratulations on this achievement!

Original Signal: ${signal.narrative.substring(0, 150)}...`;
  }

  calculateTimeToMilestone(signalCreatedAt) {
    const now = new Date();
    const created = new Date(signalCreatedAt);
    const diffMs = now.getTime() - created.getTime();

    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) {
      return `${days}d ${hours}h`;
    }
    return `${hours}h`;
  }

  async sendSystemNotification(userId, message, priority = 'normal') {
    try {
      const user = await User.findById(userId);
      if (!user || !user.telegram_user_id) {
        throw new Error('User not found or no Telegram ID');
      }

      await this.queueNotification({
        type: 'system',
        user_id: userId,
        telegram_user_id: user.telegram_user_id,
        message: message,
        priority: priority,
        created_at: new Date()
      });

      console.log(`Queued system notification for user ${userId}`);
      return true;

    } catch (error) {
      console.error('Error sending system notification:', error);
      throw error;
    }
  }

  async broadcastNotification(message, userFilter = {}) {
    try {
      const users = await User.findAll({
        status: 'active',
        ...userFilter
      });

      const notifications = users
        .filter(user => user.telegram_user_id)
        .map(user => ({
          type: 'broadcast',
          user_id: user.user_id,
          telegram_user_id: user.telegram_user_id,
          message: message,
          priority: 'normal',
          created_at: new Date()
        }));

      for (const notification of notifications) {
        await this.queueNotification(notification);
      }

      console.log(`Queued broadcast notification for ${notifications.length} users`);
      return notifications.length;

    } catch (error) {
      console.error('Error broadcasting notification:', error);
      throw error;
    }
  }

  async queueNotification(notification) {
    notification.id = this.generateNotificationId();
    notification.attempts = 0;
    notification.status = 'queued';

    this.notificationQueue.push(notification);

    if (notification.priority === 'high') {
      this.notificationQueue.sort((a, b) => {
        const priorityOrder = { high: 0, normal: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
    }
  }

  generateNotificationId() {
    return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  async processNotificationQueue() {
    if (this.isProcessing || this.notificationQueue.length === 0) {
      return;
    }

    this.isProcessing = true;

    try {
      const batchSize = 10;
      const batch = this.notificationQueue.splice(0, batchSize);

      for (const notification of batch) {
        try {
          await this.sendNotification(notification);
          notification.status = 'sent';
        } catch (error) {
          await this.handleNotificationError(notification, error);
        }
      }

    } catch (error) {
      console.error('Error processing notification queue:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  async sendNotification(notification) {
    try {
      notification.attempts++;

      switch (notification.type) {
        case 'trading_signal':
          await this.sendTelegramMessage(notification.telegram_user_id, notification.message);
          await this.updateSignalDeliveryStatus(notification.signal_id, 'delivered');
          break;

        case 'milestone':
          await this.sendTelegramMessage(notification.telegram_user_id, notification.message);
          break;

        case 'system':
        case 'broadcast':
          await this.sendTelegramMessage(notification.telegram_user_id, notification.message);
          break;

        default:
          throw new Error(`Unknown notification type: ${notification.type}`);
      }

      console.log(`Sent ${notification.type} notification to user ${notification.user_id}`);

    } catch (error) {
      console.error(`Error sending notification ${notification.id}:`, error);
      throw error;
    }
  }

  async sendTelegramMessage(telegramUserId, message) {
    try {
      await TelegramService.sendMessage(telegramUserId, message, {
        parse_mode: 'HTML',
        disable_web_page_preview: true
      });
    } catch (error) {
      if (error.message.includes('bot was blocked')) {
        console.log(`User ${telegramUserId} has blocked the bot`);
        throw new Error('USER_BLOCKED_BOT');
      }
      throw error;
    }
  }

  async updateSignalDeliveryStatus(signalId, status) {
    try {
      const signal = await TradingSignal.findById(signalId);
      if (signal) {
        await signal.updateDeliveryStatus(status);
      }
    } catch (error) {
      console.error('Error updating signal delivery status:', error);
    }
  }

  async handleNotificationError(notification, error) {
    if (error.message === 'USER_BLOCKED_BOT') {
      notification.status = 'failed';
      console.log(`User ${notification.user_id} has blocked the bot, marking as failed`);
      return;
    }

    if (notification.attempts >= this.maxRetries) {
      notification.status = 'failed';

      if (notification.signal_id) {
        await this.updateSignalDeliveryStatus(notification.signal_id, 'failed');
      }

      console.log(`Notification ${notification.id} failed after ${this.maxRetries} attempts`);
    } else {
      notification.status = 'retry';
      setTimeout(() => {
        this.notificationQueue.unshift(notification);
      }, this.retryDelay);

      console.log(`Retrying notification ${notification.id} (attempt ${notification.attempts})`);
    }
  }

  async getNotificationStats(days = 7) {
    try {
      const processedNotifications = this.notificationQueue.filter(n =>
        ['sent', 'failed'].includes(n.status)
      );

      const stats = {
        total_processed: processedNotifications.length,
        sent: processedNotifications.filter(n => n.status === 'sent').length,
        failed: processedNotifications.filter(n => n.status === 'failed').length,
        queued: this.notificationQueue.filter(n => n.status === 'queued').length,
        retry: this.notificationQueue.filter(n => n.status === 'retry').length,
        by_type: {},
        by_priority: {}
      };

      processedNotifications.forEach(notification => {
        stats.by_type[notification.type] = (stats.by_type[notification.type] || 0) + 1;
        stats.by_priority[notification.priority] = (stats.by_priority[notification.priority] || 0) + 1;
      });

      stats.success_rate = stats.total_processed > 0 ?
        ((stats.sent / stats.total_processed) * 100).toFixed(2) : 0;

      return stats;

    } catch (error) {
      console.error('Error getting notification stats:', error);
      throw error;
    }
  }

  async clearFailedNotifications() {
    const beforeCount = this.notificationQueue.length;
    this.notificationQueue = this.notificationQueue.filter(n => n.status !== 'failed');
    const clearedCount = beforeCount - this.notificationQueue.length;

    console.log(`Cleared ${clearedCount} failed notifications`);
    return clearedCount;
  }

  async retryFailedNotifications() {
    const failedNotifications = this.notificationQueue.filter(n => n.status === 'failed');

    failedNotifications.forEach(notification => {
      notification.status = 'queued';
      notification.attempts = 0;
    });

    console.log(`Retrying ${failedNotifications.length} failed notifications`);
    return failedNotifications.length;
  }

  getQueueStatus() {
    return {
      total_queued: this.notificationQueue.length,
      by_status: {
        queued: this.notificationQueue.filter(n => n.status === 'queued').length,
        retry: this.notificationQueue.filter(n => n.status === 'retry').length,
        failed: this.notificationQueue.filter(n => n.status === 'failed').length
      },
      by_priority: {
        high: this.notificationQueue.filter(n => n.priority === 'high').length,
        normal: this.notificationQueue.filter(n => n.priority === 'normal').length,
        low: this.notificationQueue.filter(n => n.priority === 'low').length
      },
      is_processing: this.isProcessing
    };
  }
}

module.exports = new NotificationService();
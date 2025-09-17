const request = require('supertest');

// This integration test will fail initially as the multi-user signal system is not implemented yet
describe('Multi-User Signal Distribution - Integration Test', () => {
  let app;
  let testDatabase;

  beforeAll(async () => {
    // App and database will be set up once implemented
    // app = require('../../src/app');
    // testDatabase = await setupTestDatabase();
  });

  afterAll(async () => {
    // Clean up test database
    // if (testDatabase) {
    //   await testDatabase.close();
    // }
  });

  beforeEach(async () => {
    // Clear database and set up test data
    // await clearTestData();
    // await seedTestData();
  });

  describe('Personalized signal distribution', () => {
    it('should distribute signals based on user preferences', async () => {
      // Set up users with different preferences
      const users = [
        {
          user_id: 1,
          telegram_user_id: 111111111,
          subscription_tier: 'premium',
          preferences: {
            minimum_confidence_score: 0.8,
            signal_types: ['buy'],
            max_signals_per_day: 10,
            notification_enabled: true,
            telegram_notifications: true
          }
        },
        {
          user_id: 2,
          telegram_user_id: 222222222,
          subscription_tier: 'free',
          preferences: {
            minimum_confidence_score: 0.6,
            signal_types: ['buy', 'sell'],
            max_signals_per_day: 3,
            notification_enabled: true,
            telegram_notifications: true
          }
        },
        {
          user_id: 3,
          telegram_user_id: 333333333,
          subscription_tier: 'enterprise',
          preferences: {
            minimum_confidence_score: 0.9,
            signal_types: ['buy', 'sell', 'hold'],
            max_signals_per_day: 50,
            notification_enabled: true,
            telegram_notifications: true
          }
        }
      ];

      // Set up user preferences
      for (const user of users) {
        await request(app)
          .post(`/api/v1/users/${user.user_id}/preferences`)
          .send(user.preferences)
          .expect(200);
      }

      // Trigger smart money transaction that generates signal
      const smartMoneyWebhook = {
        update_id: 123456810,
        channel_post: {
          message_id: 3001,
          date: Math.floor(Date.now() / 1000),
          chat: {
            id: -1001234567890,
            title: 'Smart Money Tracker',
            type: 'channel'
          },
          text: `🚨 SMART MONEY BUY ALERT 🚨

Wallet: 0x742d35cc6B41C2c8f8b94D74E95bdc7a4d90d13f
Token: MULTI (0x4444444444444444444444444444444444444444)
Action: BUY
Amount: $75,000
Token Amount: 5,000,000 MULTI
Price: $0.015
Tx: 0xabcdef1234567890abcdef1234567890abcdef12
PnL: +$25,000 (50%)
Confidence: 85%`
        }
      };

      // Send webhook to trigger signal generation
      await request(app)
        .post('/api/v1/telegram/webhook')
        .send(smartMoneyWebhook)
        .expect(200);

      // Wait for signal processing and distribution
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Check signals for each user based on their preferences
      for (const user of users) {
        const signalsResponse = await request(app)
          .get('/api/v1/signals')
          .query({ user_id: user.user_id })
          .expect(200);

        if (user.preferences.minimum_confidence_score <= 0.85) {
          // Users 1 and 2 should receive signal (confidence 0.85)
          expect(signalsResponse.body.signals.length).toBeGreaterThan(0);

          const signal = signalsResponse.body.signals.find(
            s => s.token.contract_address === '0x4444444444444444444444444444444444444444'
          );

          expect(signal).toBeDefined();
          expect(signal.confidence_score).toBeGreaterThanOrEqual(user.preferences.minimum_confidence_score);
          expect(user.preferences.signal_types).toContain(signal.signal_type);

          // Check notification delivery
          const notificationsResponse = await request(app)
            .get('/api/v1/admin/notifications')
            .query({
              user_id: user.user_id,
              type: 'trading_signal',
              signal_id: signal.signal_id
            })
            .expect(200);

          expect(notificationsResponse.body.notifications).toHaveLength(1);
          expect(notificationsResponse.body.notifications[0].delivery_status).toBe('delivered');
        } else {
          // User 3 should not receive signal (requires 0.9 confidence)
          const multiSignal = signalsResponse.body.signals.find(
            s => s.token.contract_address === '0x4444444444444444444444444444444444444444'
          );
          expect(multiSignal).toBeUndefined();
        }
      }
    });

    it('should respect subscription tier limitations', async () => {
      // Set up free tier user with limitations
      const freeUser = {
        user_id: 4,
        subscription_tier: 'free',
        preferences: {
          minimum_confidence_score: 0.7,
          signal_types: ['buy'],
          max_signals_per_day: 2 // Limited for free tier
        }
      };

      await request(app)
        .post(`/api/v1/users/${freeUser.user_id}/preferences`)
        .send(freeUser.preferences)
        .expect(200);

      // Generate multiple signals throughout the day
      for (let i = 0; i < 5; i++) {
        const smartMoneyWebhook = {
          update_id: 123456811 + i,
          channel_post: {
            message_id: 3002 + i,
            date: Math.floor(Date.now() / 1000) + (i * 3600), // 1 hour apart
            chat: {
              id: -1001234567890,
              type: 'channel'
            },
            text: `🚨 SMART MONEY BUY ALERT ${i + 1} 🚨

Wallet: 0x742d35cc6B41C2c8f8b94D74E95bdc7a4d90d13f
Token: TOKEN${i} (0x${(5555 + i).toString()}444444444444444444444444444444444444)
Action: BUY
Amount: $${30000 + i * 10000}
Confidence: ${80 + i}%`
          }
        };

        await request(app)
          .post('/api/v1/telegram/webhook')
          .send(smartMoneyWebhook)
          .expect(200);

        // Small delay between signals
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Wait for all processing
      await new Promise(resolve => setTimeout(resolve, 5000));

      // Check that free user only received limited number of signals
      const signalsResponse = await request(app)
        .get('/api/v1/signals')
        .query({ user_id: freeUser.user_id })
        .expect(200);

      expect(signalsResponse.body.signals.length).toBeLessThanOrEqual(freeUser.preferences.max_signals_per_day);

      // Check that only highest confidence signals were sent
      if (signalsResponse.body.signals.length > 0) {
        const avgConfidence = signalsResponse.body.signals.reduce(
          (sum, signal) => sum + signal.confidence_score, 0
        ) / signalsResponse.body.signals.length;

        expect(avgConfidence).toBeGreaterThan(0.8); // Should prioritize high confidence
      }
    });

    it('should handle timezone-based delivery preferences', async () => {
      // Set up users in different timezones
      const timezonedUsers = [
        {
          user_id: 5,
          timezone: 'America/New_York',
          preferences: {
            minimum_confidence_score: 0.7,
            quiet_hours: { start: '22:00', end: '08:00' }
          }
        },
        {
          user_id: 6,
          timezone: 'Asia/Tokyo',
          preferences: {
            minimum_confidence_score: 0.7,
            quiet_hours: { start: '23:00', end: '07:00' }
          }
        },
        {
          user_id: 7,
          timezone: 'Europe/London',
          preferences: {
            minimum_confidence_score: 0.7,
            quiet_hours: null // No quiet hours
          }
        }
      ];

      for (const user of timezonedUsers) {
        await request(app)
          .post(`/api/v1/users/${user.user_id}/preferences`)
          .send(user.preferences)
          .expect(200);
      }

      // Generate signal during different hours
      const smartMoneyWebhook = {
        update_id: 123456820,
        channel_post: {
          message_id: 3010,
          date: Math.floor(Date.now() / 1000),
          text: 'Smart money activity for timezone testing'
        }
      };

      await request(app)
        .post('/api/v1/telegram/webhook')
        .send(smartMoneyWebhook)
        .expect(200);

      await new Promise(resolve => setTimeout(resolve, 2000));

      // Check delivery timing based on timezones
      for (const user of timezonedUsers) {
        const notificationsResponse = await request(app)
          .get('/api/v1/admin/notifications')
          .query({ user_id: user.user_id })
          .expect(200);

        if (notificationsResponse.body.notifications.length > 0) {
          const notification = notificationsResponse.body.notifications[0];

          if (user.preferences.quiet_hours) {
            // Should respect quiet hours or schedule for later
            expect(['delivered', 'scheduled']).toContain(notification.delivery_status);
          } else {
            // Should deliver immediately
            expect(notification.delivery_status).toBe('delivered');
          }
        }
      }
    });
  });

  describe('Signal customization and filtering', () => {
    it('should customize signal content based on user profile', async () => {
      // Set up users with different experience levels
      const users = [
        {
          user_id: 8,
          experience_level: 'beginner',
          preferences: {
            detailed_explanations: true,
            risk_warnings: true,
            educational_content: true
          }
        },
        {
          user_id: 9,
          experience_level: 'expert',
          preferences: {
            detailed_explanations: false,
            technical_analysis: true,
            concise_format: true
          }
        }
      ];

      for (const user of users) {
        await request(app)
          .post(`/api/v1/users/${user.user_id}/preferences`)
          .send(user.preferences)
          .expect(200);
      }

      // Generate signal
      const signalRequest = {
        smart_money_transaction_id: 1,
        user_id: 8 // Start with beginner
      };

      const beginnerSignal = await request(app)
        .post('/api/v1/signals')
        .send(signalRequest)
        .expect(201);

      // Generate same signal for expert
      const expertSignalRequest = {
        smart_money_transaction_id: 1,
        user_id: 9
      };

      const expertSignal = await request(app)
        .post('/api/v1/signals')
        .send(expertSignalRequest)
        .expect(201);

      // Compare signal narratives
      expect(beginnerSignal.body.narrative.length).toBeGreaterThan(expertSignal.body.narrative.length);
      expect(beginnerSignal.body.narrative).toMatch(/risk|caution|consider/i);
      expect(expertSignal.body.narrative).toMatch(/technical|analysis|resistance|support/i);

      // Check notification content
      const beginnerNotifications = await request(app)
        .get('/api/v1/admin/notifications')
        .query({ user_id: 8, signal_id: beginnerSignal.body.signal_id })
        .expect(200);

      const expertNotifications = await request(app)
        .get('/api/v1/admin/notifications')
        .query({ user_id: 9, signal_id: expertSignal.body.signal_id })
        .expect(200);

      const beginnerMessage = beginnerNotifications.body.notifications[0].message_content;
      const expertMessage = expertNotifications.body.notifications[0].message_content;

      expect(beginnerMessage).toContain('📚'); // Educational emoji
      expect(expertMessage).toContain('📊'); // Technical analysis emoji
    });

    it('should filter signals based on token categories', async () => {
      const user = {
        user_id: 10,
        preferences: {
          token_categories: ['defi', 'gaming'],
          excluded_categories: ['meme', 'adult']
        }
      };

      await request(app)
        .post(`/api/v1/users/${user.user_id}/preferences`)
        .send(user.preferences)
        .expect(200);

      // Generate signals for different token categories
      const tokenCategories = ['defi', 'gaming', 'meme', 'nft'];

      for (let i = 0; i < tokenCategories.length; i++) {
        const signalRequest = {
          smart_money_transaction_id: 20 + i, // Different transactions for different categories
          user_id: user.user_id
        };

        await request(app)
          .post('/api/v1/signals')
          .send(signalRequest);
      }

      await new Promise(resolve => setTimeout(resolve, 2000));

      // Check that only preferred categories were delivered
      const signalsResponse = await request(app)
        .get('/api/v1/signals')
        .query({ user_id: user.user_id })
        .expect(200);

      // Should only have defi and gaming signals
      expect(signalsResponse.body.signals.length).toBeLessThanOrEqual(2);

      signalsResponse.body.signals.forEach(signal => {
        expect(signal.research_data.token_category).toMatch(/defi|gaming/);
      });
    });
  });

  describe('Notification delivery optimization', () => {
    it('should batch notifications to avoid spam', async () => {
      const user = {
        user_id: 11,
        preferences: {
          batch_notifications: true,
          batch_interval_minutes: 15
        }
      };

      await request(app)
        .post(`/api/v1/users/${user.user_id}/preferences`)
        .send(user.preferences)
        .expect(200);

      // Generate multiple signals in quick succession
      for (let i = 0; i < 5; i++) {
        const signalRequest = {
          smart_money_transaction_id: 30 + i,
          user_id: user.user_id
        };

        await request(app)
          .post('/api/v1/signals')
          .send(signalRequest)
          .expect(201);
      }

      await new Promise(resolve => setTimeout(resolve, 1000));

      // Should have batched notifications instead of individual ones
      const notificationsResponse = await request(app)
        .get('/api/v1/admin/notifications')
        .query({
          user_id: user.user_id,
          type: 'batched_signals'
        })
        .expect(200);

      expect(notificationsResponse.body.notifications.length).toBeGreaterThan(0);

      const batchedNotification = notificationsResponse.body.notifications[0];
      expect(batchedNotification.content).toMatch(/5.*signals?/i);
      expect(batchedNotification.batch_size).toBe(5);
    });

    it('should handle notification delivery failures with appropriate fallbacks', async () => {
      const users = [
        {
          user_id: 12,
          telegram_user_id: 'INVALID', // Will cause Telegram delivery to fail
          email: 'test@example.com',
          preferences: {
            telegram_notifications: true,
            email_notifications: true,
            fallback_email: true
          }
        }
      ];

      await request(app)
        .post(`/api/v1/users/${users[0].user_id}/preferences`)
        .send(users[0].preferences)
        .expect(200);

      // Generate signal
      const signalRequest = {
        smart_money_transaction_id: 1,
        user_id: users[0].user_id
      };

      await request(app)
        .post('/api/v1/signals')
        .send(signalRequest)
        .expect(201);

      // Wait for delivery attempts and fallback
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Check that email fallback was used
      const notificationsResponse = await request(app)
        .get('/api/v1/admin/notifications')
        .query({ user_id: users[0].user_id })
        .expect(200);

      const telegramNotification = notificationsResponse.body.notifications.find(
        n => n.delivery_method === 'telegram'
      );
      const emailNotification = notificationsResponse.body.notifications.find(
        n => n.delivery_method === 'email'
      );

      expect(telegramNotification.delivery_status).toBe('failed');
      expect(emailNotification.delivery_status).toBe('delivered');
    });

    it('should prioritize high-value signals for delivery', async () => {
      const user = {
        user_id: 13,
        subscription_tier: 'free',
        preferences: {
          max_signals_per_day: 1, // Severely limited
          priority_high_value: true
        }
      };

      await request(app)
        .post(`/api/v1/users/${user.user_id}/preferences`)
        .send(user.preferences)
        .expect(200);

      // Generate signals with different values
      const signalValues = [
        { transaction_id: 40, amount: '$10,000', confidence: '70%' },
        { transaction_id: 41, amount: '$100,000', confidence: '90%' },
        { transaction_id: 42, amount: '$25,000', confidence: '80%' }
      ];

      for (const signal of signalValues) {
        const webhook = {
          update_id: 123456830 + signal.transaction_id,
          channel_post: {
            message_id: 4000 + signal.transaction_id,
            date: Math.floor(Date.now() / 1000),
            text: `Smart money: ${signal.amount}, Confidence: ${signal.confidence}`
          }
        };

        await request(app)
          .post('/api/v1/telegram/webhook')
          .send(webhook)
          .expect(200);

        await new Promise(resolve => setTimeout(resolve, 200));
      }

      await new Promise(resolve => setTimeout(resolve, 3000));

      // Should only receive the highest value signal
      const signalsResponse = await request(app)
        .get('/api/v1/signals')
        .query({ user_id: user.user_id })
        .expect(200);

      expect(signalsResponse.body.signals).toHaveLength(1);

      // Should be the $100,000 signal with 90% confidence
      const receivedSignal = signalsResponse.body.signals[0];
      expect(receivedSignal.confidence_score).toBe(0.9);
    });
  });

  describe('Performance and scalability', () => {
    it('should handle concurrent signal generation for many users', async () => {
      // Set up many users
      const userCount = 50;
      const userIds = Array.from({ length: userCount }, (_, i) => i + 100);

      // Set up user preferences (in batches to avoid overwhelming)
      for (let i = 0; i < userIds.length; i += 10) {
        const batch = userIds.slice(i, i + 10);
        const promises = batch.map(userId =>
          request(app)
            .post(`/api/v1/users/${userId}/preferences`)
            .send({
              minimum_confidence_score: 0.7,
              signal_types: ['buy'],
              max_signals_per_day: 10
            })
        );

        await Promise.all(promises);
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Generate single smart money event
      const smartMoneyWebhook = {
        update_id: 123456850,
        channel_post: {
          message_id: 5000,
          date: Math.floor(Date.now() / 1000),
          text: `🚨 LARGE SMART MONEY BUY 🚨

Wallet: 0x742d35cc6B41C2c8f8b94D74E95bdc7a4d90d13f
Token: SCALE (0x9999999999999999999999999999999999999999)
Amount: $500,000
Confidence: 95%`
        }
      };

      const startTime = Date.now();

      await request(app)
        .post('/api/v1/telegram/webhook')
        .send(smartMoneyWebhook)
        .expect(200);

      // Wait for all signal processing
      await new Promise(resolve => setTimeout(resolve, 10000));

      const endTime = Date.now();
      const processingTime = endTime - startTime;

      // Should process all users within reasonable time
      expect(processingTime).toBeLessThan(15000); // 15 seconds max

      // Verify signals were generated for all users
      let totalSignals = 0;
      for (const userId of userIds.slice(0, 10)) { // Check first 10 users
        const signalsResponse = await request(app)
          .get('/api/v1/signals')
          .query({ user_id: userId })
          .expect(200);

        totalSignals += signalsResponse.body.signals.length;
      }

      expect(totalSignals).toBeGreaterThan(5); // Should have generated signals
    });

    it('should maintain performance under high notification volume', async () => {
      // Set up scenario with many simultaneous notifications
      const userCount = 20;
      const signalsPerUser = 5;

      // Generate many signals for many users
      for (let userId = 200; userId < 200 + userCount; userId++) {
        await request(app)
          .post(`/api/v1/users/${userId}/preferences`)
          .send({
            minimum_confidence_score: 0.6,
            signal_types: ['buy'],
            max_signals_per_day: 20
          })
          .expect(200);

        for (let signalIndex = 0; signalIndex < signalsPerUser; signalIndex++) {
          const signalRequest = {
            smart_money_transaction_id: (userId * 10) + signalIndex,
            user_id: userId
          };

          await request(app)
            .post('/api/v1/signals')
            .send(signalRequest)
            .expect(201);
        }
      }

      // Check that notification system handled the load
      const totalNotifications = userCount * signalsPerUser;

      const notificationStatsResponse = await request(app)
        .get('/api/v1/admin/notification-stats')
        .expect(200);

      expect(notificationStatsResponse.body.total_sent).toBeGreaterThanOrEqual(totalNotifications * 0.8);
      expect(notificationStatsResponse.body.delivery_rate).toBeGreaterThan(0.9);
      expect(notificationStatsResponse.body.average_delivery_time).toBeLessThan(5000); // 5 seconds
    });

    it('should handle database deadlocks and conflicts gracefully', async () => {
      // Simulate concurrent operations that might cause deadlocks
      const concurrentOperations = [];

      for (let i = 0; i < 10; i++) {
        concurrentOperations.push(
          request(app)
            .post('/api/v1/signals')
            .send({
              smart_money_transaction_id: 1, // Same transaction for all
              user_id: 300 + i
            })
        );
      }

      const results = await Promise.allSettled(concurrentOperations);

      // Some should succeed, system should handle conflicts gracefully
      const successful = results.filter(r => r.status === 'fulfilled' && r.value.status === 201);
      const failed = results.filter(r => r.status === 'rejected' || r.value.status !== 201);

      expect(successful.length).toBeGreaterThan(0);

      // Failed requests should have appropriate error codes, not crashes
      failed.forEach(result => {
        if (result.status === 'fulfilled') {
          expect([400, 409, 429, 500]).toContain(result.value.status);
        }
      });
    });
  });
});
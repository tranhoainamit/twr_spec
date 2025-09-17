# Quickstart Guide: Crypto Trading Intelligence System

**Feature**: `001-h-th-ng` | **Last Updated**: 2025-09-17

## Prerequisites

### System Requirements
- **Node.js**: Latest LTS version (v18+)
- **MySQL**: 8.0+ or MariaDB 10.5+
- **Git**: For repository management
- **Text Editor**: VS Code recommended

### External Services Required
- **Telegram Bot Token**: From @BotFather
- **Perplexity API Key**: For research automation
- **DexScreener API Access**: For market data (optional API key)

## Quick Setup (5 minutes)

### 1. Database Setup
```bash
# Start MySQL service
mysql -u root -p

# Create database and tables
mysql -u root -p < backend/database/schema.sql

# Verify tables created
mysql -u root -p -e "USE crypto_trading_intelligence; SHOW TABLES;"
```

### 2. Backend Setup
```bash
# Install dependencies
cd backend
npm install

# Configure environment
cp .env.example .env
# Edit .env with your API keys and database credentials

# Run tests to verify setup
npm test

# Start development server
npm run dev
```

### 3. Frontend Setup
```bash
# Install dependencies
cd frontend
npm install

# Configure environment
cp .env.example .env
# Edit .env with backend API URL

# Start development server
npm run dev
```

### 4. Telegram Bot Setup
```bash
# Get bot token from @BotFather
# 1. Message @BotFather on Telegram
# 2. Use /newbot command
# 3. Follow instructions to get token
# 4. Add token to backend/.env as TELEGRAM_BOT_TOKEN

# Set webhook URL (replace with your domain)
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{"url": "https://your-domain.com/api/v1/telegram/webhook"}'
```

## Configuration Guide

### Environment Variables

**Backend (.env)**:
```env
# Database
DB_HOST=localhost
DB_PORT=3306
DB_NAME=crypto_trading_intelligence
DB_USER=root
DB_PASSWORD=your_mysql_password

# Server
PORT=3000
NODE_ENV=development

# Telegram
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_WEBHOOK_URL=https://your-domain.com/api/v1/telegram/webhook

# External APIs
PERPLEXITY_API_KEY=your_perplexity_api_key
DEXSCREENER_API_KEY=optional_dexscreener_api_key

# Security
JWT_SECRET=your_jwt_secret_key_here
API_KEY=your_api_key_here

# Performance
MARKET_CAP_THRESHOLD_PERCENTAGE=120
MINIMUM_CONFIDENCE_SCORE=0.7
```

**Frontend (.env)**:
```env
# API Configuration
VITE_API_BASE_URL=http://localhost:3000/api/v1
VITE_API_KEY=your_frontend_api_key

# Feature Flags
VITE_ENABLE_MEME_OPPORTUNITIES=true
VITE_ENABLE_PERFORMANCE_TRACKING=true
VITE_ENABLE_REAL_TIME_UPDATES=true

# UI Configuration
VITE_DEFAULT_TIMEZONE=UTC
VITE_PAGINATION_SIZE=20
VITE_SIGNAL_REFRESH_INTERVAL=30000
```

## Testing the System

### 1. Verify Database Schema
```bash
# Check all tables exist
mysql -u root -p crypto_trading_intelligence -e "
SELECT TABLE_NAME, TABLE_ROWS
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'crypto_trading_intelligence';"

# Verify configuration settings
mysql -u root -p crypto_trading_intelligence -e "
SELECT config_key, config_value
FROM configuration_settings
WHERE config_type = 'system_threshold';"
```

### 2. Test API Endpoints
```bash
# Health check
curl http://localhost:3000/api/v1/health

# Test signal generation (requires test data)
curl -X POST http://localhost:3000/api/v1/signals \
  -H "Content-Type: application/json" \
  -d '{
    "smart_money_transaction_id": 1,
    "user_id": 1
  }'

# Test token analysis
curl "http://localhost:3000/api/v1/tokens/0x6982508145454Ce325dDbe47a25d4ec3d2311933/analysis?chain_id=1"
```

### 3. Test Telegram Webhook
```bash
# Simulate webhook payload
curl -X POST http://localhost:3000/api/v1/telegram/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "update_id": 123456789,
    "channel_post": {
      "message_id": 1001,
      "date": 1640995200,
      "chat": {
        "id": -1001234567890,
        "title": "Test Channel",
        "type": "channel"
      },
      "text": "🚨 SMART MONEY ALERT 🚨\n\nWallet: 0x742d35cc6B41C2c8f8b94D74E95bdc7a4d90d13f\nToken: TEST (0x1234567890123456789012345678901234567890)\nAction: BUY\nAmount: $50,000\nConfidence: 85%"
    }
  }'
```

### 4. Run Test Suite
```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test

# Run specific test suites
cd backend
npm test -- tests/contract/
npm test -- tests/integration/
```

## Development Workflow

### 1. Adding New Features
```bash
# Create feature branch
git checkout -b feature/new-feature-name

# Follow TDD approach
# 1. Write failing tests first
# 2. Implement feature to make tests pass
# 3. Refactor and optimize

# Run tests before committing
npm test
npm run lint

# Commit with descriptive message
git commit -m "feat: add new trading signal feature"
```

### 2. Database Migrations
```bash
# For schema changes, update schema.sql
# Then apply changes to development database
mysql -u root -p crypto_trading_intelligence < backend/database/schema.sql

# For production, create migration scripts
# Example: backend/database/migrations/001_add_new_column.sql
```

### 3. API Development
```bash
# 1. Update OpenAPI spec in specs/001-h-th-ng/contracts/api-spec.yaml
# 2. Add contract test in backend/tests/contract/
# 3. Run test to ensure it fails
# 4. Implement endpoint in backend/src/routes/
# 5. Verify test passes
```

## Production Deployment

### 1. Environment Setup
```bash
# Set production environment variables
export NODE_ENV=production
export DB_HOST=your_production_db_host
export TELEGRAM_WEBHOOK_URL=https://your-production-domain.com/api/v1/telegram/webhook

# Build frontend
cd frontend
npm run build

# The dist/ folder contains production-ready files
```

### 2. Database Setup
```bash
# Create production database
mysql -u root -p -e "CREATE DATABASE crypto_trading_intelligence_prod;"

# Apply schema
mysql -u root -p crypto_trading_intelligence_prod < backend/database/schema.sql

# Verify setup
mysql -u root -p crypto_trading_intelligence_prod -e "SHOW TABLES;"
```

### 3. Process Management
```bash
# Use PM2 for production process management
npm install -g pm2

# Start backend
cd backend
pm2 start npm --name "crypto-trading-api" -- run start

# Monitor processes
pm2 status
pm2 logs crypto-trading-api

# Setup auto-restart
pm2 startup
pm2 save
```

### 4. Monitoring Setup
```bash
# Health checks
curl https://your-domain.com/api/v1/health

# Monitor key metrics
# - Signal generation rate
# - API response times
# - Database performance
# - Telegram webhook processing
```

## Troubleshooting

### Common Issues

**1. Database Connection Failed**
```bash
# Check MySQL service
systemctl status mysql  # Linux
brew services list mysql  # macOS

# Verify credentials
mysql -u root -p -e "SELECT 1;"

# Check database exists
mysql -u root -p -e "SHOW DATABASES LIKE 'crypto_trading_intelligence';"
```

**2. Telegram Webhook Not Working**
```bash
# Verify webhook is set
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"

# Check webhook URL is accessible
curl -X POST https://your-domain.com/api/v1/telegram/webhook \
  -H "Content-Type: application/json" \
  -d '{"update_id": 1, "message": {"message_id": 1, "date": 1640995200, "text": "test"}}'

# Check bot token is valid
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getMe"
```

**3. API Rate Limits**
```bash
# Check current rate limit status
curl http://localhost:3000/api/v1/admin/rate-limit-status

# Adjust rate limits in configuration_settings table
mysql -u root -p crypto_trading_intelligence -e "
UPDATE configuration_settings
SET config_value = '10'
WHERE config_key = 'dexscreener_requests_per_second';"
```

**4. Performance Issues**
```bash
# Check database performance
mysql -u root -p -e "SHOW PROCESSLIST;"

# Monitor API response times
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:3000/api/v1/signals

# Check memory usage
node --expose-gc backend/src/app.js
```

### Log Analysis
```bash
# Backend logs
tail -f backend/logs/app.log

# Database logs
tail -f /var/log/mysql/error.log

# PM2 logs (production)
pm2 logs crypto-trading-api --lines 100
```

## Next Steps

1. **Set up monitoring channels**: Configure Telegram channels for smart money and news feeds
2. **Add test users**: Create user accounts with different subscription tiers
3. **Configure external APIs**: Set up Perplexity and DexScreener API integrations
4. **Customize thresholds**: Adjust market cap thresholds and confidence scores based on performance
5. **Enable notifications**: Test signal delivery and milestone notifications

## Support

- **Documentation**: Check `specs/001-h-th-ng/` for detailed specifications
- **API Reference**: See `specs/001-h-th-ng/contracts/api-spec.yaml`
- **Database Schema**: Review `backend/database/schema.sql`
- **Test Examples**: Examine `backend/tests/` for usage patterns

For issues, create tickets with:
- Environment details (development/production)
- Error messages and logs
- Steps to reproduce
- Expected vs actual behavior
# Crypto Trading Intelligence System - Development Guidelines

Auto-generated from all feature plans. Last updated: 2025-09-17

## Active Technologies
- **Backend**: Node.js (Latest LTS), Express.js, MySQL, Telegraf.js, Puppeteer, Axios
- **Frontend**: React 18+, Vite, Tailwind CSS
- **External APIs**: Perplexity API, DexScreener API, Telegram Bot API
- **Database**: MySQL with DECIMAL(26,18) precision for crypto prices
- **Testing**: Jest (backend), React Testing Library (frontend)

## Project Structure
```
backend/
├── src/
│   ├── models/          # Database entities (User, Token, TradingSignal, etc.)
│   ├── services/        # Business logic (TelegramService, SignalGenerationService)
│   ├── routes/          # API endpoints (/signals, /tokens, /meme-opportunities)
│   ├── middleware/      # Validation, auth, rate limiting
│   └── utils/           # Database, logger utilities
├── tests/
│   ├── contract/        # API contract tests (must fail before implementation)
│   ├── integration/     # End-to-end workflow tests
│   └── unit/           # Service unit tests
└── database/
    └── schema.sql       # Complete database schema

frontend/
├── src/
│   ├── components/      # React components (SignalCard, PerformanceChart)
│   ├── pages/          # Page components (Dashboard, Signals, Settings)
│   ├── hooks/          # Custom hooks (useSignals, useRealTimeUpdates)
│   └── services/       # API communication
└── tests/
```

## Key Implementation Notes

### Crypto Trading Specifics
- Use DECIMAL(26,18) for all price and amount fields to maintain precision
- Market cap threshold: Only generate signals when market cap < 120% of smart money amount
- Performance tracking: Hourly updates with milestone notifications (2x, 3x, 4x, 5x)
- Signal expiration: Default 24 hours, configurable per user

### Telegram Integration
- Webhook-based message processing (not polling)
- Parse smart money transactions: wallet address, token contract, buy/sell, amount, confidence
- Rate limiting: 30 messages/second for notifications
- Message format: Contract Address + Narrative for signal delivery

### Real-time Processing
- Process ~150 messages/day (100 off-chain + 50 smart money)
- Generate signals within 5 minutes of smart money detection
- Background jobs for hourly performance tracking
- Redis queues for notification delivery with retry logic

## Commands
```bash
# Backend
cd backend && npm install
npm run dev          # Start development server
npm test            # Run all tests (contract + integration + unit)
npm run lint        # ESLint validation

# Frontend
cd frontend && npm install
npm run dev         # Start Vite development server
npm test           # Run React component tests
npm run build      # Production build

# Database
mysql -u root -p < backend/database/schema.sql
```

## Code Style
- **Backend**: ESLint + Prettier, single quotes, 2-space indentation
- **Frontend**: React ESLint rules, JSX single quotes
- **Testing**: TDD approach - write failing tests before implementation
- **API**: Follow OpenAPI specification exactly (see contracts/api-spec.yaml)

## Recent Changes
- 001-h-th-ng: Implemented crypto trading intelligence system with Telegram monitoring
- Phase 3.1: Project setup with backend/frontend structure and database schema
- Phase 3.2: Complete test suite (7 contract tests + 5 integration tests)

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->

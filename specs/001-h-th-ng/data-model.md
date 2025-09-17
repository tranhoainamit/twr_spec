# Data Model: Automated Crypto Trading Intelligence System

## Overview
This document defines the data entities, relationships, and validation rules for the crypto trading intelligence system based on functional requirements from the feature specification.

## Core Entities

### User
Represents individuals receiving trading signals with personalized preferences and tracking.

**Attributes:**
- `user_id` (Primary Key): Unique identifier for each user
- `username`: Unique username for the platform
- `email`: User's email address for notifications
- `telegram_user_id`: Telegram user ID for signal delivery
- `subscription_tier`: Enum [free, premium, enterprise]
- `preferences`: JSON object containing notification preferences
- `timezone`: User's timezone for personalized timestamps
- `created_at`: Account creation timestamp
- `last_active`: Last activity timestamp
- `status`: Enum [active, inactive, suspended]

**Validation Rules:**
- Email must be valid format and unique
- Username must be 3-50 characters, alphanumeric
- Telegram user ID must be valid and unique
- Subscription tier determines feature access levels

**Relationships:**
- One-to-many with TradingSignal
- One-to-many with UserPortfolio
- One-to-many with UserConfiguration

### TelegramChannel
Represents monitored Telegram channels for message processing.

**Attributes:**
- `channel_id` (Primary Key): Unique identifier for each channel
- `channel_name`: Human-readable channel name
- `telegram_channel_id`: Actual Telegram channel identifier
- `channel_type`: Enum [off_chain_news, smart_money_activity]
- `expected_daily_volume`: Expected messages per day
- `last_message_id`: Last processed message ID
- `status`: Enum [active, inactive, error]
- `created_at`: Channel monitoring start date
- `updated_at`: Last message processing timestamp

**Validation Rules:**
- Channel type determines message processing pipeline
- Expected daily volume used for anomaly detection
- Status must be updated based on processing success

**Relationships:**
- One-to-many with TelegramMessage
- One-to-many with SmartMoneyTransaction

### SmartMoneyTransaction
Represents parsed trading data from smart money activity channels.

**Attributes:**
- `transaction_id` (Primary Key): Unique identifier for each transaction
- `channel_id` (Foreign Key): Source channel
- `wallet_address`: Smart money wallet address
- `token_contract`: Token contract address
- `transaction_type`: Enum [buy, sell]
- `amount_usd`: Transaction amount in USD
- `token_amount`: Amount of tokens transacted
- `transaction_hash`: Blockchain transaction hash
- `pnl_usd`: Profit/loss for this wallet on this token
- `timestamp`: Transaction timestamp
- `confidence_score`: Parsing confidence (0.0-1.0)
- `raw_message`: Original Telegram message text
- `processed_at`: When transaction was parsed

**Validation Rules:**
- Wallet address must be valid blockchain address format
- Token contract must be valid contract address
- Amount values must be positive numbers
- Confidence score between 0.0 and 1.0
- Transaction hash must be unique if provided

**Relationships:**
- Many-to-one with TelegramChannel
- One-to-many with TradingSignal (triggers)
- Many-to-one with Token

### TradingSignal
Represents generated buy/sell recommendations with supporting analysis.

**Attributes:**
- `signal_id` (Primary Key): Unique identifier for each signal
- `user_id` (Foreign Key): Target user for this signal
- `token_id` (Foreign Key): Token being signaled
- `smart_money_transaction_id` (Foreign Key): Triggering transaction
- `signal_type`: Enum [buy, sell, hold]
- `entry_price`: Recommended entry price
- `target_price`: Price target for profits
- `stop_loss`: Stop loss price recommendation
- `confidence_score`: Signal confidence (0.0-1.0)
- `narrative`: Human-readable explanation of signal
- `market_cap_at_signal`: Market cap when signal generated
- `research_data`: JSON object with supporting research
- `created_at`: Signal generation timestamp
- `expires_at`: Signal expiration timestamp
- `status`: Enum [pending, sent, triggered, expired, cancelled]
- `delivery_status`: Enum [pending, delivered, failed, retry]

**Validation Rules:**
- Signal type determines required price fields
- Confidence score between 0.0 and 1.0
- Entry price must be positive
- Target price should be higher than entry for buy signals
- Stop loss should be lower than entry for buy signals
- Narrative must be 50-500 characters

**Relationships:**
- Many-to-one with User
- Many-to-one with Token
- Many-to-one with SmartMoneyTransaction
- One-to-many with SignalPerformance

### Token
Represents cryptocurrency assets with contract addresses and market data.

**Attributes:**
- `token_id` (Primary Key): Unique identifier for each token
- `contract_address`: Blockchain contract address
- `symbol`: Token symbol (e.g., BTC, ETH)
- `name`: Full token name
- `chain_id`: Blockchain network identifier
- `decimals`: Token decimal places
- `total_supply`: Total token supply
- `current_price_usd`: Current price in USD
- `market_cap_usd`: Current market capitalization
- `volume_24h_usd`: 24-hour trading volume
- `price_change_24h`: 24-hour price change percentage
- `liquidity_usd`: Available liquidity
- `created_at`: Token discovery timestamp
- `last_updated`: Last price data update
- `status`: Enum [active, delisted, scam, unknown]

**Validation Rules:**
- Contract address must be valid and unique per chain
- Symbol must be 1-20 characters
- Chain ID must be valid blockchain identifier
- Price and volume fields must be non-negative
- Market cap calculated from price and supply when possible

**Relationships:**
- One-to-many with SmartMoneyTransaction
- One-to-many with TradingSignal
- One-to-many with PriceHistory
- One-to-many with TokenAnalysis

### NewsEvent
Represents off-chain information that may influence trading decisions.

**Attributes:**
- `news_id` (Primary Key): Unique identifier for each news event
- `channel_id` (Foreign Key): Source channel
- `title`: News headline or summary
- `content`: Full news content
- `sentiment_score`: Sentiment analysis score (-1.0 to 1.0)
- `trending_keywords`: JSON array of extracted keywords
- `social_media_links`: JSON array of related social media links
- `extracted_tickers`: JSON array of mentioned token symbols
- `impact_score`: Predicted market impact (0.0-1.0)
- `timestamp`: News publication timestamp
- `processed_at`: When news was analyzed
- `status`: Enum [pending, processed, archived]

**Validation Rules:**
- Title must be 10-200 characters
- Sentiment score between -1.0 and 1.0
- Impact score between 0.0 and 1.0
- Keywords must be valid JSON array
- Social media links must be valid URLs

**Relationships:**
- Many-to-one with TelegramChannel
- One-to-many with MemeOpportunity
- Many-to-many with Token (through mentions)

### MemeOpportunity
Represents potential new token launches based on trending topics.

**Attributes:**
- `opportunity_id` (Primary Key): Unique identifier
- `news_event_id` (Foreign Key): Triggering news event
- `trending_topic`: Main trending topic or theme
- `suggested_ticker`: Recommended token symbol
- `opportunity_type`: Enum [political, celebrity, event, viral]
- `virality_score`: Trend virality rating (0.0-1.0)
- `ticker_availability`: Boolean for ticker uniqueness
- `launch_recommendation`: Enum [strong_buy, buy, hold, avoid]
- `risk_assessment`: Text description of risks
- `market_timing`: Recommended launch timeframe
- `created_at`: Opportunity identification timestamp
- `expires_at`: Opportunity expiration timestamp
- `status`: Enum [identified, validated, launched, expired]

**Validation Rules:**
- Suggested ticker must be 1-10 characters, uppercase
- Virality score between 0.0 and 1.0
- Market timing must be realistic timeframe
- Risk assessment must be 20-200 characters

**Relationships:**
- Many-to-one with NewsEvent
- One-to-many with TickerValidation

### PerformanceTracking
Represents historical performance data for signals and tokens.

**Attributes:**
- `performance_id` (Primary Key): Unique identifier
- `signal_id` (Foreign Key): Associated trading signal
- `token_id` (Foreign Key): Token being tracked
- `tracking_timestamp`: When performance was recorded
- `price_at_tracking`: Token price at tracking time
- `price_change_since_signal`: Price change since signal creation
- `milestone_reached`: Enum [none, 2x, 3x, 4x, 5x]
- `user_notified`: Boolean for milestone notification status
- `volume_24h`: 24-hour volume at tracking time
- `market_cap_change`: Market cap change since signal
- `signal_accuracy`: Boolean for signal accuracy assessment
- `notes`: Additional tracking notes

**Validation Rules:**
- Tracking timestamp must be after signal creation
- Price change calculated from signal entry price
- Milestone reached must match actual price performance
- User notified status must be tracked for each milestone

**Relationships:**
- Many-to-one with TradingSignal
- Many-to-one with Token

### ConfigurationSettings
Represents user-defined and system-wide parameters for the system.

**Attributes:**
- `config_id` (Primary Key): Unique identifier
- `user_id` (Foreign Key, nullable): User-specific config
- `config_type`: Enum [user_preference, system_threshold, api_limit]
- `config_key`: Configuration parameter name
- `config_value`: Parameter value (JSON)
- `default_value`: Default value for this parameter
- `validation_rule`: JSON schema for value validation
- `description`: Human-readable parameter description
- `created_at`: Configuration creation timestamp
- `updated_at`: Last modification timestamp
- `is_active`: Boolean for configuration status

**Validation Rules:**
- Config key must be unique per user (if user-specific)
- Config value must match validation rule schema
- System configs (user_id null) affect all users
- Validation rule must be valid JSON schema

**Relationships:**
- Many-to-one with User (nullable)

## Entity Relationships Summary

```
User (1) ----< TradingSignal (M)
User (1) ----< ConfigurationSettings (M)

TelegramChannel (1) ----< SmartMoneyTransaction (M)
TelegramChannel (1) ----< NewsEvent (M)

Token (1) ----< SmartMoneyTransaction (M)
Token (1) ----< TradingSignal (M)
Token (1) ----< PerformanceTracking (M)

SmartMoneyTransaction (1) ----< TradingSignal (M)

TradingSignal (1) ----< PerformanceTracking (M)

NewsEvent (1) ----< MemeOpportunity (M)
```

## Data Validation Rules

### Business Logic Constraints
1. **Signal Generation**: Only generate buy signals when market cap < 120% of smart money amount
2. **User Tiers**: Subscription tier determines signal volume and features
3. **Expiration**: Signals expire after configurable timeframe (default 24 hours)
4. **Performance Tracking**: Track performance hourly for active signals
5. **Milestone Notifications**: Notify users when tokens reach 2x, 3x, 4x milestones

### Data Integrity Rules
1. **Price Precision**: Use DECIMAL(26,18) for cryptocurrency prices
2. **Timestamp Consistency**: All timestamps in UTC
3. **Unique Constraints**: Prevent duplicate signals for same user/token/timeframe
4. **Foreign Key Integrity**: Cascade rules for related data cleanup
5. **Audit Trail**: Track creation and modification timestamps

### Performance Optimization
1. **Indexing**: Composite indexes on frequently queried columns
2. **Partitioning**: Time-based partitioning for large tables
3. **Denormalization**: Store calculated values for performance
4. **Archiving**: Move old data to archive tables after 1 year
5. **Caching**: Cache frequently accessed reference data

## State Transitions

### Trading Signal Lifecycle
```
pending → sent → [triggered | expired | cancelled]
```

### Token Status Evolution
```
unknown → active → [delisted | scam]
```

### User Account States
```
active ←→ inactive → suspended
```

### Performance Tracking Flow
```
signal_created → tracking_started → milestone_reached → notification_sent
```
-- Crypto Trading Intelligence System Database Schema
-- Based on data-model.md specifications

-- Set SQL mode to be more permissive for development
SET sql_mode = 'ONLY_FULL_GROUP_BY,STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION';

CREATE DATABASE IF NOT EXISTS crypto_trading_intelligence;
USE crypto_trading_intelligence;

-- Users table
CREATE TABLE users (
    user_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    telegram_user_id BIGINT UNIQUE NOT NULL,
    subscription_tier ENUM('free', 'premium', 'enterprise') DEFAULT 'free',
    preferences JSON,
    timezone VARCHAR(50) DEFAULT 'UTC',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_active TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    status ENUM('active', 'inactive', 'suspended') DEFAULT 'active',

    INDEX idx_telegram_user_id (telegram_user_id),
    INDEX idx_subscription_tier (subscription_tier),
    INDEX idx_status (status)
);

-- Telegram channels table
CREATE TABLE telegram_channels (
    channel_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    channel_name VARCHAR(255) NOT NULL,
    telegram_channel_id BIGINT UNIQUE NOT NULL,
    channel_type ENUM('off_chain_news', 'smart_money_activity') NOT NULL,
    expected_daily_volume INT DEFAULT 0,
    last_message_id BIGINT,
    status ENUM('active', 'inactive', 'error') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_channel_type (channel_type),
    INDEX idx_status (status),
    INDEX idx_telegram_channel_id (telegram_channel_id)
);

-- Tokens table
CREATE TABLE tokens (
    token_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    contract_address VARCHAR(42) NOT NULL,
    symbol VARCHAR(20) NOT NULL,
    name VARCHAR(100),
    chain_id INT NOT NULL,
    decimals TINYINT DEFAULT 18,
    total_supply DECIMAL(26,18),
    current_price_usd DECIMAL(26,18),
    market_cap_usd DECIMAL(26,18),
    volume_24h_usd DECIMAL(26,18),
    price_change_24h DECIMAL(10,4),
    liquidity_usd DECIMAL(26,18),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    status ENUM('active', 'delisted', 'scam', 'unknown') DEFAULT 'unknown',

    UNIQUE KEY unique_contract_chain (contract_address, chain_id),
    INDEX idx_symbol (symbol),
    INDEX idx_market_cap (market_cap_usd),
    INDEX idx_status (status),
    INDEX idx_last_updated (last_updated)
);

-- Smart money transactions table
CREATE TABLE smart_money_transactions (
    transaction_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    channel_id BIGINT NOT NULL,
    wallet_address VARCHAR(42) NOT NULL,
    token_contract VARCHAR(42) NOT NULL,
    transaction_type ENUM('buy', 'sell') NOT NULL,
    amount_usd DECIMAL(26,18) NOT NULL,
    token_amount DECIMAL(26,18),
    transaction_hash VARCHAR(66) UNIQUE,
    pnl_usd DECIMAL(26,18),
    timestamp TIMESTAMP NOT NULL,
    confidence_score DECIMAL(3,2) NOT NULL CHECK (confidence_score >= 0.0 AND confidence_score <= 1.0),
    raw_message TEXT,
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (channel_id) REFERENCES telegram_channels(channel_id) ON DELETE CASCADE,
    INDEX idx_wallet_address (wallet_address),
    INDEX idx_token_contract (token_contract),
    INDEX idx_transaction_type (transaction_type),
    INDEX idx_timestamp (timestamp),
    INDEX idx_confidence_score (confidence_score)
);

-- Trading signals table
CREATE TABLE trading_signals (
    signal_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    token_id BIGINT NOT NULL,
    smart_money_transaction_id BIGINT,
    signal_type ENUM('buy', 'sell', 'hold') NOT NULL,
    entry_price DECIMAL(26,18) NOT NULL,
    target_price DECIMAL(26,18),
    stop_loss DECIMAL(26,18),
    confidence_score DECIMAL(3,2) NOT NULL CHECK (confidence_score >= 0.0 AND confidence_score <= 1.0),
    narrative VARCHAR(500) NOT NULL,
    market_cap_at_signal DECIMAL(26,18),
    research_data JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NULL,
    status ENUM('pending', 'sent', 'triggered', 'expired', 'cancelled') DEFAULT 'pending',
    delivery_status ENUM('pending', 'delivered', 'failed', 'retry') DEFAULT 'pending',

    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (token_id) REFERENCES tokens(token_id) ON DELETE CASCADE,
    FOREIGN KEY (smart_money_transaction_id) REFERENCES smart_money_transactions(transaction_id) ON DELETE SET NULL,

    INDEX idx_user_signal_type (user_id, signal_type),
    INDEX idx_status (status),
    INDEX idx_delivery_status (delivery_status),
    INDEX idx_created_at (created_at),
    INDEX idx_expires_at (expires_at)
);

-- News events table
CREATE TABLE news_events (
    news_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    channel_id BIGINT NOT NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT,
    sentiment_score DECIMAL(3,2) CHECK (sentiment_score >= -1.0 AND sentiment_score <= 1.0),
    trending_keywords JSON,
    social_media_links JSON,
    extracted_tickers JSON,
    impact_score DECIMAL(3,2) CHECK (impact_score >= 0.0 AND impact_score <= 1.0),
    timestamp TIMESTAMP NOT NULL,
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('pending', 'processed', 'archived') DEFAULT 'pending',

    FOREIGN KEY (channel_id) REFERENCES telegram_channels(channel_id) ON DELETE CASCADE,
    INDEX idx_sentiment_score (sentiment_score),
    INDEX idx_impact_score (impact_score),
    INDEX idx_timestamp (timestamp),
    INDEX idx_status (status)
);

-- Meme opportunities table
CREATE TABLE meme_opportunities (
    opportunity_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    news_event_id BIGINT,
    trending_topic VARCHAR(100) NOT NULL,
    suggested_ticker VARCHAR(10) NOT NULL,
    opportunity_type ENUM('political', 'celebrity', 'event', 'viral') NOT NULL,
    virality_score DECIMAL(3,2) CHECK (virality_score >= 0.0 AND virality_score <= 1.0),
    ticker_availability BOOLEAN DEFAULT FALSE,
    launch_recommendation ENUM('strong_buy', 'buy', 'hold', 'avoid') NOT NULL,
    risk_assessment VARCHAR(200),
    market_timing VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NULL,
    status ENUM('identified', 'validated', 'launched', 'expired') DEFAULT 'identified',

    FOREIGN KEY (news_event_id) REFERENCES news_events(news_id) ON DELETE SET NULL,
    INDEX idx_opportunity_type (opportunity_type),
    INDEX idx_virality_score (virality_score),
    INDEX idx_launch_recommendation (launch_recommendation),
    INDEX idx_status (status)
);

-- Performance tracking table
CREATE TABLE performance_tracking (
    performance_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    signal_id BIGINT NOT NULL,
    token_id BIGINT NOT NULL,
    tracking_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    price_at_tracking DECIMAL(26,18) NOT NULL,
    price_change_since_signal DECIMAL(10,4),
    milestone_reached ENUM('none', '2x', '3x', '4x', '5x') DEFAULT 'none',
    user_notified BOOLEAN DEFAULT FALSE,
    volume_24h DECIMAL(26,18),
    market_cap_change DECIMAL(10,4),
    signal_accuracy BOOLEAN,
    notes TEXT,

    FOREIGN KEY (signal_id) REFERENCES trading_signals(signal_id) ON DELETE CASCADE,
    FOREIGN KEY (token_id) REFERENCES tokens(token_id) ON DELETE CASCADE,

    INDEX idx_signal_milestone (signal_id, milestone_reached),
    INDEX idx_tracking_timestamp (tracking_timestamp),
    INDEX idx_user_notified (user_notified)
);

-- Configuration settings table
CREATE TABLE configuration_settings (
    config_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    config_type ENUM('user_preference', 'system_threshold', 'api_limit') NOT NULL,
    config_key VARCHAR(100) NOT NULL,
    config_value JSON NOT NULL,
    default_value JSON,
    validation_rule JSON,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,

    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_config (user_id, config_key),
    INDEX idx_config_type (config_type),
    INDEX idx_is_active (is_active)
);

-- Create partitioned tables for time-series data (performance_tracking)
-- Note: This would typically be done with a more sophisticated partitioning strategy
-- For now, we'll use indexes for performance

-- Insert default system configuration
INSERT INTO configuration_settings (config_type, config_key, config_value, default_value, description) VALUES
('system_threshold', 'market_cap_threshold_percentage', '120', '120', 'Market cap threshold percentage for signal generation'),
('system_threshold', 'signal_confidence_minimum', '0.7', '0.7', 'Minimum confidence score for signals'),
('system_threshold', 'performance_tracking_interval_hours', '1', '1', 'Hours between performance tracking updates'),
('api_limit', 'dexscreener_requests_per_second', '5', '5', 'DexScreener API rate limit'),
('api_limit', 'telegram_messages_per_second', '30', '30', 'Telegram Bot API rate limit'),
('api_limit', 'perplexity_requests_per_hour', '100', '100', 'Perplexity API hourly limit');
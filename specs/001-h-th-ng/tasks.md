# Tasks: Automated Crypto Trading Intelligence System

**Input**: Design documents from `/specs/001-h-th-ng/`
**Prerequisites**: plan.md (required), research.md, data-model.md, contracts/

## Technology Stack
- **Backend**: Node.js, Express.js, MySQL, Telegraf.js, Puppeteer, Perplexity API
- **Frontend**: React 18+, Vite, Axios, Tailwind CSS
- **Structure**: Web application (frontend + backend architecture)
- **Testing**: Jest for backend, React Testing Library for frontend

## Phase 3.1: Setup

- [ ] T001 Create project structure with backend/ and frontend/ directories
- [ ] T002 Initialize backend Node.js project with Express.js dependencies (express, mysql2, cors, telegraf, puppeteer, axios, jest)
- [ ] T003 Initialize frontend React project with Vite (npm create vite@latest frontend -- --template react)
- [ ] T004 [P] Configure ESLint and Prettier for backend in backend/.eslintrc.js
- [ ] T005 [P] Configure ESLint and Prettier for frontend in frontend/.eslintrc.js
- [ ] T006 [P] Setup MySQL database schema from data-model.md in backend/database/schema.sql
- [ ] T007 [P] Configure environment variables in backend/.env.example and frontend/.env.example

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3

**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**

### Contract Tests
- [ ] T008 [P] Contract test POST /api/v1/signals in backend/tests/contract/signals.post.test.js
- [ ] T009 [P] Contract test GET /api/v1/signals in backend/tests/contract/signals.get.test.js
- [ ] T010 [P] Contract test GET /api/v1/signals/{signal_id}/performance in backend/tests/contract/signals.performance.test.js
- [ ] T011 [P] Contract test POST /api/v1/users/{user_id}/preferences in backend/tests/contract/users.preferences.test.js
- [ ] T012 [P] Contract test GET /api/v1/tokens/{contract_address}/analysis in backend/tests/contract/tokens.analysis.test.js
- [ ] T013 [P] Contract test POST /api/v1/meme-opportunities in backend/tests/contract/meme-opportunities.post.test.js
- [ ] T014 [P] Contract test POST /api/v1/telegram/webhook in backend/tests/contract/telegram.webhook.test.js

### Integration Tests
- [ ] T015 [P] Integration test smart money transaction processing in backend/tests/integration/smart-money-flow.test.js
- [ ] T016 [P] Integration test signal generation workflow in backend/tests/integration/signal-generation.test.js
- [ ] T017 [P] Integration test meme opportunity identification in backend/tests/integration/meme-opportunity-flow.test.js
- [ ] T018 [P] Integration test performance tracking and notifications in backend/tests/integration/performance-tracking.test.js
- [ ] T019 [P] Integration test multi-user signal delivery in backend/tests/integration/multi-user-signals.test.js

## Phase 3.3: Backend Core Implementation (ONLY after tests are failing)

### Data Models
- [ ] T020 [P] User model in backend/src/models/User.js
- [ ] T021 [P] TelegramChannel model in backend/src/models/TelegramChannel.js
- [ ] T022 [P] SmartMoneyTransaction model in backend/src/models/SmartMoneyTransaction.js
- [ ] T023 [P] TradingSignal model in backend/src/models/TradingSignal.js
- [ ] T024 [P] Token model in backend/src/models/Token.js
- [ ] T025 [P] NewsEvent model in backend/src/models/NewsEvent.js
- [ ] T026 [P] MemeOpportunity model in backend/src/models/MemeOpportunity.js
- [ ] T027 [P] PerformanceTracking model in backend/src/models/PerformanceTracking.js
- [ ] T028 [P] ConfigurationSettings model in backend/src/models/ConfigurationSettings.js

### Services
- [ ] T029 [P] TelegramService for channel monitoring in backend/src/services/TelegramService.js
- [ ] T030 [P] SmartMoneyService for transaction parsing in backend/src/services/SmartMoneyService.js
- [ ] T031 [P] TokenAnalysisService for market data in backend/src/services/TokenAnalysisService.js
- [ ] T032 [P] ResearchService for Perplexity API integration in backend/src/services/ResearchService.js
- [ ] T033 [P] SocialMediaService for Puppeteer content extraction in backend/src/services/SocialMediaService.js
- [ ] T034 [P] SignalGenerationService for trading decisions in backend/src/services/SignalGenerationService.js
- [ ] T035 [P] NotificationService for user alerts in backend/src/services/NotificationService.js
- [ ] T036 [P] PerformanceService for milestone tracking in backend/src/services/PerformanceService.js

### API Endpoints
- [ ] T037 POST /api/v1/signals endpoint in backend/src/routes/signals.js
- [ ] T038 GET /api/v1/signals endpoint in backend/src/routes/signals.js
- [ ] T039 GET /api/v1/signals/{signal_id}/performance endpoint in backend/src/routes/signals.js
- [ ] T040 POST /api/v1/users/{user_id}/preferences endpoint in backend/src/routes/users.js
- [ ] T041 GET /api/v1/users/{user_id}/preferences endpoint in backend/src/routes/users.js
- [ ] T042 GET /api/v1/tokens/{contract_address}/analysis endpoint in backend/src/routes/tokens.js
- [ ] T043 POST /api/v1/meme-opportunities endpoint in backend/src/routes/meme-opportunities.js
- [ ] T044 GET /api/v1/meme-opportunities endpoint in backend/src/routes/meme-opportunities.js
- [ ] T045 POST /api/v1/telegram/webhook endpoint in backend/src/routes/telegram.js

### Middleware and Utilities
- [ ] T046 Request validation middleware in backend/src/middleware/validation.js
- [ ] T047 Error handling middleware in backend/src/middleware/errorHandler.js
- [ ] T048 Authentication middleware in backend/src/middleware/auth.js
- [ ] T049 Rate limiting middleware in backend/src/middleware/rateLimit.js
- [ ] T050 Database connection utility in backend/src/utils/database.js
- [ ] T051 Logger utility with structured logging in backend/src/utils/logger.js

## Phase 3.4: Frontend Implementation

### Core Components
- [ ] T052 [P] SignalCard component for displaying trading signals in frontend/src/components/SignalCard.jsx
- [ ] T053 [P] SignalList component for signal listing in frontend/src/components/SignalList.jsx
- [ ] T054 [P] PerformanceChart component for signal performance in frontend/src/components/PerformanceChart.jsx
- [ ] T055 [P] UserPreferences component for settings in frontend/src/components/UserPreferences.jsx
- [ ] T056 [P] TokenAnalysis component for token details in frontend/src/components/TokenAnalysis.jsx
- [ ] T057 [P] MemeOpportunityCard component in frontend/src/components/MemeOpportunityCard.jsx

### Pages and Layout
- [ ] T058 Dashboard page in frontend/src/pages/Dashboard.jsx
- [ ] T059 Signals page with filtering in frontend/src/pages/Signals.jsx
- [ ] T060 Performance tracking page in frontend/src/pages/Performance.jsx
- [ ] T061 User settings page in frontend/src/pages/Settings.jsx
- [ ] T062 Layout component with navigation in frontend/src/components/Layout.jsx

### State Management and Services
- [ ] T063 API service for backend communication in frontend/src/services/api.js
- [ ] T064 Signal management hooks in frontend/src/hooks/useSignals.js
- [ ] T065 User preferences hooks in frontend/src/hooks/useUserPreferences.js
- [ ] T066 Real-time updates with WebSocket/polling in frontend/src/hooks/useRealTimeUpdates.js

## Phase 3.5: Integration and Background Services

- [ ] T067 Connect all models to MySQL database with proper migrations
- [ ] T068 Implement Telegram webhook setup and message processing pipeline
- [ ] T069 Setup DexScreener API integration with rate limiting and batch processing
- [ ] T070 Configure Perplexity API integration with research workflow
- [ ] T071 Implement Puppeteer automation for social media content extraction
- [ ] T072 Setup Redis queue system for notification delivery
- [ ] T073 Implement hourly performance tracking background job
- [ ] T074 Configure CORS and security headers for production
- [ ] T075 Setup monitoring and health check endpoints

## Phase 3.6: Polish and Testing

- [ ] T076 [P] Unit tests for TelegramService in backend/tests/unit/TelegramService.test.js
- [ ] T077 [P] Unit tests for SignalGenerationService in backend/tests/unit/SignalGenerationService.test.js
- [ ] T078 [P] Unit tests for TokenAnalysisService in backend/tests/unit/TokenAnalysisService.test.js
- [ ] T079 [P] React component tests for SignalCard in frontend/src/components/__tests__/SignalCard.test.jsx
- [ ] T080 [P] React component tests for SignalList in frontend/src/components/__tests__/SignalList.test.jsx
- [ ] T081 Performance tests - signal generation under 5 minutes
- [ ] T082 Performance tests - API response times under 200ms
- [ ] T083 Load testing for 150 messages/day processing
- [ ] T084 [P] Update backend API documentation
- [ ] T085 [P] Update frontend component documentation
- [ ] T086 Code cleanup and remove duplication
- [ ] T087 Security audit and vulnerability assessment

## Dependencies

### Phase Dependencies
- Setup (T001-T007) before all other phases
- Tests (T008-T019) before implementation (T020-T075)
- Backend models (T020-T028) before services (T029-T036)
- Services (T029-T036) before API endpoints (T037-T045)
- Backend API (T037-T051) before frontend implementation (T052-T066)
- Core implementation before integration (T067-T075)
- Integration before polish (T076-T087)

### Specific Dependencies
- T020-T028 block T029-T036, T067
- T029-T036 block T037-T045, T068-T073
- T050 blocks T067
- T037-T045 block T052-T066
- T067-T075 block T076-T087

## Parallel Execution Examples

### Phase 3.2 Contract Tests (can run together):
```
Task: "Contract test POST /api/v1/signals in backend/tests/contract/signals.post.test.js"
Task: "Contract test GET /api/v1/signals in backend/tests/contract/signals.get.test.js"
Task: "Contract test GET /api/v1/signals/{signal_id}/performance in backend/tests/contract/signals.performance.test.js"
Task: "Contract test POST /api/v1/users/{user_id}/preferences in backend/tests/contract/users.preferences.test.js"
```

### Phase 3.3 Data Models (can run together):
```
Task: "User model in backend/src/models/User.js"
Task: "TelegramChannel model in backend/src/models/TelegramChannel.js"
Task: "SmartMoneyTransaction model in backend/src/models/SmartMoneyTransaction.js"
Task: "TradingSignal model in backend/src/models/TradingSignal.js"
```

### Phase 3.4 Frontend Components (can run together):
```
Task: "SignalCard component for displaying trading signals in frontend/src/components/SignalCard.jsx"
Task: "SignalList component for signal listing in frontend/src/components/SignalList.jsx"
Task: "PerformanceChart component for signal performance in frontend/src/components/PerformanceChart.jsx"
Task: "UserPreferences component for settings in frontend/src/components/UserPreferences.jsx"
```

## Notes
- [P] tasks = different files, no dependencies - can run in parallel
- Verify all tests fail before implementing
- Use TDD approach: write failing tests first
- Commit after each completed task
- Follow API contract specifications exactly
- Implement proper error handling and logging
- Use environment variables for API keys and database connections
- Follow crypto precision requirements (DECIMAL(26,18) for prices)
- Implement rate limiting for all external API calls

## Validation Checklist

- [x] All API contracts have corresponding tests (T008-T014)
- [x] All data model entities have model tasks (T020-T028)
- [x] All tests come before implementation (T008-T019 before T020+)
- [x] Parallel tasks are truly independent ([P] marked appropriately)
- [x] Each task specifies exact file path
- [x] No task modifies same file as another [P] task
- [x] Dependencies clearly documented
- [x] Technology stack matches plan.md requirements
# Implementation Plan: Automated Crypto Trading Intelligence System

**Branch**: `001-h-th-ng` | **Date**: 2025-09-16 | **Spec**: [link](spec.md)
**Input**: Feature specification from `D:\CODE\twr_speckit\specs\001-h-th-ng\spec.md`

## Execution Flow (/plan command scope)
```
1. Load feature spec from Input path
   → If not found: ERROR "No feature spec at {path}"
2. Fill Technical Context (scan for NEEDS CLARIFICATION)
   → Detect Project Type from context (web=frontend+backend, mobile=app+api)
   → Set Structure Decision based on project type
3. Fill the Constitution Check section based on the content of the constitution document.
4. Evaluate Constitution Check section below
   → If violations exist: Document in Complexity Tracking
   → If no justification possible: ERROR "Simplify approach first"
   → Update Progress Tracking: Initial Constitution Check
5. Execute Phase 0 → research.md
   → If NEEDS CLARIFICATION remain: ERROR "Resolve unknowns"
6. Execute Phase 1 → contracts, data-model.md, quickstart.md, agent-specific template file (e.g., `CLAUDE.md` for Claude Code, `.github/copilot-instructions.md` for GitHub Copilot, or `GEMINI.md` for Gemini CLI).
7. Re-evaluate Constitution Check section
   → If new violations: Refactor design, return to Phase 1
   → Update Progress Tracking: Post-Design Constitution Check
8. Plan Phase 2 → Describe task generation approach (DO NOT create tasks.md)
9. STOP - Ready for /tasks command
```

**IMPORTANT**: The /plan command STOPS at step 7. Phases 2-4 are executed by other commands:
- Phase 2: /tasks command creates tasks.md
- Phase 3-4: Implementation execution (manual or via tools)

## Summary
Automated crypto trading intelligence system that monitors Telegram channels for smart money transactions and off-chain news, performs real-time token analysis using external APIs, and generates buy/sell signals with narrative explanations for multiple users via Telegram channels and web interface.

## Technical Context
**Language/Version**: Node.js (Latest LTS), React 18+  
**Primary Dependencies**: Express.js, MySQL, Axios, Tailwind CSS, Puppeteer, Perplexity API, Telegram Bot API  
**Storage**: MySQL database with optimized foreign key relationships for multi-user and big data  
**Testing**: Jest for backend, React Testing Library for frontend  
**Target Platform**: Web application (frontend + backend architecture)  
**Project Type**: web - determines source structure  
**Performance Goals**: Process ~150 messages/day, respond to signals within 5 minutes, support multiple concurrent users  
**Constraints**: Real-time processing requirements, external API rate limits, Telegram rate limiting  
**Scale/Scope**: Multi-user system, big data processing, 24/7 monitoring, hourly performance tracking

## Constitution Check
*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

Based on the constitution template, this implementation must follow core principles:
- **Library-First**: Core trading logic, Telegram monitoring, and signal generation should be standalone libraries
- **CLI Interface**: Each library should expose CLI functionality for testing and debugging
- **Test-First**: TDD mandatory for all components, especially critical trading logic
- **Integration Testing**: Required for Telegram API, external market data, signal delivery, and multi-service communication
- **Observability**: Structured logging for trading decisions, performance tracking, and error monitoring

## Post-Design Constitution Check ✅ PASS

**Library-First Compliance**:
- ✅ TelegramService: Standalone library for channel monitoring and message parsing
- ✅ SignalGenerationService: Independent trading logic with clear interfaces
- ✅ TokenAnalysisService: Self-contained market data analysis
- ✅ ResearchService: Standalone Perplexity API integration
- ✅ SocialMediaService: Independent Puppeteer automation library
- ✅ NotificationService: Standalone notification delivery system
- ✅ PerformanceService: Independent milestone tracking and analytics

**CLI Interface Compliance**:
- ✅ Each service exposes CLI commands for testing and debugging
- ✅ Text-based input/output protocols implemented
- ✅ JSON and human-readable format support
- ✅ Error handling via stderr, results via stdout

**Test-First Compliance**:
- ✅ 7 contract tests written (T008-T014) - all MUST FAIL before implementation
- ✅ 5 integration tests written (T015-T019) - comprehensive workflow coverage
- ✅ Red-Green-Refactor cycle enforced through tasks.md structure
- ✅ TDD mandatory for all trading logic components

**Integration Testing Compliance**:
- ✅ Contract tests for all API endpoints (signals, tokens, meme-opportunities, telegram webhook)
- ✅ End-to-end integration tests (smart money flow, signal generation, performance tracking)
- ✅ Multi-service communication tests (Telegram → Signal → Notification pipeline)
- ✅ External API integration tests (DexScreener, Perplexity, Telegram Bot API)

**Observability Compliance**:
- ✅ Structured logging utility designed (backend/src/utils/logger.js)
- ✅ Performance tracking system with hourly monitoring
- ✅ Error monitoring and notification delivery tracking
- ✅ Trading decision audit trail through research_data JSON fields

## Project Structure

### Documentation (this feature)
```
specs/001-h-th-ng/
├── plan.md              # This file (/plan command output)
├── research.md          # Phase 0 output (/plan command)
├── data-model.md        # Phase 1 output (/plan command)
├── quickstart.md        # Phase 1 output (/plan command)
├── contracts/           # Phase 1 output (/plan command)
└── tasks.md             # Phase 2 output (/tasks command - NOT created by /plan)
```

### Source Code (repository root)
```
# Option 2: Web application (when "frontend" + "backend" detected)
backend/
├── src/
│   ├── models/
│   ├── services/
│   └── api/
└── tests/

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   └── services/
└── tests/
```

**Structure Decision**: Option 2 - Web application structure (frontend React + backend Node.js detected from Technical Context)

## Phase 0: Outline & Research
1. **Extract unknowns from Technical Context** above:
   - Telegram Bot API integration patterns for monitoring channels
   - Puppeteer automation for social media link parsing
   - Perplexity API integration for research workflows
   - DexScreener API for market cap data retrieval
   - Real-time notification delivery patterns for Telegram
   - MySQL schema optimization for big data and multi-user scenarios
   - Rate limiting strategies for external APIs
   - WebSocket or polling patterns for real-time updates

2. **Generate and dispatch research agents**:
   ```
   Task: "Research Telegram Bot API best practices for channel monitoring"
   Task: "Research Puppeteer patterns for social media content extraction"
   Task: "Research Perplexity API integration for automated research workflows"
   Task: "Research DexScreener API for crypto market data"
   Task: "Research MySQL optimization for big data crypto trading applications"
   Task: "Research real-time notification systems for trading signals"
   Task: "Research rate limiting and error handling for crypto API integrations"
   ```

3. **Consolidate findings** in `research.md` using format:
   - Decision: [what was chosen]
   - Rationale: [why chosen]
   - Alternatives considered: [what else evaluated]

**Output**: research.md with all NEEDS CLARIFICATION resolved

## Phase 1: Design & Contracts
*Prerequisites: research.md complete*

1. **Extract entities from feature spec** → `data-model.md`:
   - User, TelegramChannel, SmartMoneyTransaction, TradingSignal, Token, NewsEvent, MemeOpportunity, PerformanceTracking, ConfigurationSettings
   - Validation rules from functional requirements
   - State transitions for signal lifecycle

2. **Generate API contracts** from functional requirements:
   - POST /api/signals - Generate trading signal
   - GET /api/signals - List user signals  
   - GET /api/signals/{id}/performance - Track signal performance
   - POST /api/users/{id}/preferences - Update user preferences
   - GET /api/tokens/{contract}/analysis - Get token analysis
   - POST /api/meme-opportunities - Create meme opportunity
   - Output OpenAPI schema to `/contracts/`

3. **Generate contract tests** from contracts:
   - One test file per endpoint
   - Assert request/response schemas
   - Tests must fail (no implementation yet)

4. **Extract test scenarios** from user stories:
   - Smart money detection → signal generation workflow
   - Meme opportunity identification and validation
   - Multi-user signal delivery and tracking
   - Performance milestone notifications

5. **Update agent file incrementally** (O(1) operation):
   - Run `.specify/scripts/powershell/update-agent-context.ps1 -AgentType claude` for Claude Code
   - Add crypto trading, Telegram APIs, real-time processing context
   - Preserve manual additions between markers
   - Update recent changes (keep last 3)
   - Keep under 150 lines for token efficiency

**Output**: data-model.md, /contracts/*, failing tests, quickstart.md, CLAUDE.md

## Phase 2: Task Planning Approach
*This section describes what the /tasks command will do - DO NOT execute during /plan*

**Task Generation Strategy**:
- Load `.specify/templates/tasks-template.md` as base
- Generate tasks from Phase 1 design docs (contracts, data model, quickstart)
- Each API contract → contract test task [P]
- Each entity → model creation task [P] 
- Telegram monitoring service → integration test task
- Signal generation workflow → end-to-end test task
- Frontend components for signal display → UI test tasks

**Ordering Strategy**:
- TDD order: Tests before implementation 
- Dependency order: Models → Services → API → Frontend
- External integrations after core logic
- Mark [P] for parallel execution (independent files)

**Estimated Output**: 35-40 numbered, ordered tasks in tasks.md

**IMPORTANT**: This phase is executed by the /tasks command, NOT by /plan

## Phase 3+: Future Implementation
*These phases are beyond the scope of the /plan command*

**Phase 3**: Task execution (/tasks command creates tasks.md)  
**Phase 4**: Implementation (execute tasks.md following constitutional principles)  
**Phase 5**: Validation (run tests, execute quickstart.md, performance validation)

## Complexity Tracking
*Fill ONLY if Constitution Check has violations that must be justified*

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Real-time processing | Trading signals must be generated within 5 minutes of smart money detection | Batch processing would miss time-sensitive opportunities |
| Multiple external APIs | Requires Telegram, DexScreener, Perplexity, and Twitter integrations | Cannot provide comprehensive analysis with fewer data sources |

## Progress Tracking
*This checklist is updated during execution flow*

**Phase Status**:
- [x] Phase 0: Research complete (/plan command)
- [x] Phase 1: Design complete (/plan command)
- [x] Phase 2: Task planning complete (/plan command - describe approach only)
- [x] Phase 3: Tasks generated (/tasks command)
- [ ] Phase 4: Implementation complete
- [ ] Phase 5: Validation passed

**Gate Status**:
- [x] Initial Constitution Check: PASS
- [x] Post-Design Constitution Check: PASS
- [x] All NEEDS CLARIFICATION resolved
- [x] Complexity deviations documented

---
*Based on Constitution v2.1.1 - See `/memory/constitution.md`*
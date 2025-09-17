# Feature Specification: Automated Crypto Trading Intelligence System

**Feature Branch**: `001-h-th-ng`  
**Created**: 2025-09-16  
**Status**: Draft  
**Input**: User description: "HÇ thÑng s½ thay th¿ viÇc Công ph£i tñ tay theo dõi Telegram và research kèo. Nó ch¡y trên nÁn Backend (nodejs) DB: SQL, Frontend (React + vite)
Chéc nng cÑt lõi:
Theo dõi 2 nhóm Telegram:


Nhóm tin téc ngoài chu×i (politics, tweet KOL, token mÛi list) ~100 tin/ngày.


Nhóm ho¡t Ùng smart money on-chain ~50 tin/ngày.


Tñ Ùng xí lý tin téc d¡ng text và hình.


Parse dï liÇu giao dËch smart money (BUY/SELL, ví, sÑ tiÁn, contract, PNL).


Khi smart money BUY token ’ gÍi webhook Twitter search ’ n¿u të khóa m¡ hÓ thì dùng Perplexity API research thêm.


Ra quy¿t Ënh BUY/SELL trong vòng vài phút dña vào market cap + sentiment.
Puperteer dùng l¥y thông tin link bài post và có thÃ tìm ki¿m CA
Xí lí nhiÁu ng°Ýi dùng, Big Data


Logic ra quy¿t Ënh:
Smart money mua ’ hÇ thÑng research token.


N¿u có news tích cñc ’ l¥y market cap hiÇn t¡i të DexScreener.


N¿u market cap <120% so vÛi amount smart money ’ gíi buy signal tÛi user.


T¡o narrative (câu chuyÇn tóm t¯t news) Ã gi£i thích signal.


Meme Project Development:
Phân tích news ngoài chu×i Ã sinh ý t°ßng meme të trending topics/sñ kiÇn.


Check trùng ticker b±ng webhook.


°a ra khuy¿n nghË launch.


Giao ti¿p & Tracking:
Gíi tín hiÇu trade lên Telegram channel theo format: Contract Address + Narrative.


L°u t¥t c£ tín hiÇu vào DB.


Theo dõi performance m×i giÝ qua DexScreener.


Báo milestone 2x/3x/4x (c¥u hình °ãc).


Gíi buy signal cho user.


Yêu c§u kù thu­t và công nghÇ:
Backend: Nodejs, express, cors


DB: MySql
Frontend: React + vite, Axios, tailwind
Browser gi£i l­p puppeteer
Dùng Perplexity API Ã research.


Các tham sÑ (threshold, timeframe) ph£i c¥u hình °ãc.
DB dÅ dàng mß rÙng liên k¿t khóa ngo¡i ch·t ch½, tÑi °u hóa cho tëng user và Bigdata"

## Execution Flow (main)
```
1. Parse user description from Input
   ’ If empty: ERROR "No feature description provided"
2. Extract key concepts from description
   ’ Identify: actors, actions, data, constraints
3. For each unclear aspect:
   ’ Mark with [NEEDS CLARIFICATION: specific question]
4. Fill User Scenarios & Testing section
   ’ If no clear user flow: ERROR "Cannot determine user scenarios"
5. Generate Functional Requirements
   ’ Each requirement must be testable
   ’ Mark ambiguous requirements
6. Identify Key Entities (if data involved)
7. Run Review Checklist
   ’ If any [NEEDS CLARIFICATION]: WARN "Spec has uncertainties"
   ’ If implementation details found: ERROR "Remove tech details"
8. Return: SUCCESS (spec ready for planning)
```

---

## ¡ Quick Guidelines
-  Focus on WHAT users need and WHY
- L Avoid HOW to implement (no tech stack, APIs, code structure)
- =e Written for business stakeholders, not developers

### Section Requirements
- **Mandatory sections**: Must be completed for every feature
- **Optional sections**: Include only when relevant to the feature
- When a section doesn't apply, remove it entirely (don't leave as "N/A")

### For AI Generation
When creating this spec from a user prompt:
1. **Mark all ambiguities**: Use [NEEDS CLARIFICATION: specific question] for any assumption you'd need to make
2. **Don't guess**: If the prompt doesn't specify something (e.g., "login system" without auth method), mark it
3. **Think like a tester**: Every vague requirement should fail the "testable and unambiguous" checklist item
4. **Common underspecified areas**:
   - User types and permissions
   - Data retention/deletion policies  
   - Performance targets and scale
   - Error handling behaviors
   - Integration requirements
   - Security/compliance needs

---

## User Scenarios & Testing *(mandatory)*

### Primary User Story
As a cryptocurrency trader, I want an automated system that monitors Telegram channels for smart money transactions and news, analyzes market opportunities, and sends me buy/sell signals with supporting narratives so that I can make profitable trades without manually monitoring channels 24/7.

### Acceptance Scenarios
1. **Given** the system is monitoring two Telegram channels, **When** a smart money buy transaction is detected, **Then** the system should research the token, analyze market conditions, and send a buy signal if criteria are met within 5 minutes
2. **Given** a meme coin opportunity is identified from off-chain news, **When** the system analyzes the trending topic, **Then** it should generate launch recommendations with unique ticker validation
3. **Given** a trade signal has been sent to users, **When** the token price increases by 2x/3x/4x, **Then** the system should automatically notify users of the milestone achievement
4. **Given** multiple users are subscribed to the service, **When** signals are generated, **Then** each user should receive personalized notifications based on their configured preferences

### Edge Cases
- What happens when Telegram channels are temporarily unavailable or rate-limited?
- How does the system handle conflicting signals (multiple smart money transactions for different tokens simultaneously)?
- What occurs when market cap data from DexScreener is unavailable or delayed?
- How does the system manage false positive signals or tokens that immediately dump after smart money purchases?

## Requirements *(mandatory)*

### Functional Requirements
- **FR-001**: System MUST monitor two specified Telegram channels continuously for new messages
- **FR-002**: System MUST parse smart money transaction data including buy/sell actions, wallet addresses, amounts, contract addresses, and PnL
- **FR-003**: System MUST process both text and image content from Telegram messages
- **FR-004**: System MUST trigger research workflows when smart money buy transactions are detected
- **FR-005**: System MUST retrieve current market cap data from external price sources when evaluating tokens
- **FR-006**: System MUST generate buy signals when market cap is less than 120% of smart money investment amount
- **FR-007**: System MUST create narrative explanations for each trading signal generated
- **FR-008**: System MUST send trading signals to users via Telegram in specified format (Contract Address + Narrative)
- **FR-009**: System MUST track performance of all generated signals hourly
- **FR-010**: System MUST notify users when tokens reach 2x, 3x, and 4x price milestones
- **FR-011**: System MUST analyze off-chain news to identify meme coin opportunities from trending topics
- **FR-012**: System MUST validate ticker uniqueness before recommending meme coin launches
- **FR-013**: System MUST store all signals, transactions, and performance data persistently
- **FR-014**: System MUST support multiple concurrent users with personalized signal delivery
- **FR-015**: System MUST allow configuration of key parameters including thresholds and timeframes [NEEDS CLARIFICATION: specific parameters and their ranges]
- **FR-016**: System MUST integrate with external research services for additional token analysis [NEEDS CLARIFICATION: specific research criteria and data sources beyond DexScreener]
- **FR-017**: System MUST extract contract addresses and relevant information from social media links [NEEDS CLARIFICATION: which social platforms and link types]
- **FR-018**: System MUST process approximately 100 off-chain news messages and 50 smart money messages daily [NEEDS CLARIFICATION: peak load handling and scaling requirements]
- **FR-019**: System MUST provide user interface for viewing signals, performance, and configuration [NEEDS CLARIFICATION: specific UI requirements and user roles]
- **FR-020**: System MUST authenticate and authorize users [NEEDS CLARIFICATION: authentication method and user permission levels]

### Key Entities *(include if feature involves data)*
- **User**: Individuals receiving trading signals with personalized preferences, notification settings, and performance tracking
- **Telegram Channel**: Monitored sources including off-chain news channel (~100 messages/day) and smart money activity channel (~50 messages/day)
- **Smart Money Transaction**: Parsed trading data containing wallet address, token contract, buy/sell action, amount, timestamp, and PnL information
- **Trading Signal**: Generated recommendations including contract address, signal type (buy/sell), market cap analysis, narrative explanation, and timestamp
- **Token**: Cryptocurrency assets with contract addresses, current market cap, price history, and performance milestones
- **News Event**: Off-chain information from politics, KOL tweets, and token listings that may influence meme coin opportunities
- **Meme Coin Opportunity**: Potential new token launches based on trending topics with ticker validation and launch recommendations
- **Performance Tracking**: Historical data of signal accuracy, user profits/losses, and milestone achievements
- **Configuration Settings**: User-defined and system-wide parameters for thresholds, timeframes, notification preferences, and analysis criteria

---

## Review & Acceptance Checklist
*GATE: Automated checks run during main() execution*

### Content Quality
- [ ] No implementation details (languages, frameworks, APIs)
- [ ] Focused on user value and business needs
- [ ] Written for non-technical stakeholders
- [ ] All mandatory sections completed

### Requirement Completeness
- [ ] No [NEEDS CLARIFICATION] markers remain
- [ ] Requirements are testable and unambiguous  
- [ ] Success criteria are measurable
- [ ] Scope is clearly bounded
- [ ] Dependencies and assumptions identified

---

## Execution Status
*Updated by main() during processing*

- [x] User description parsed
- [x] Key concepts extracted
- [x] Ambiguities marked
- [x] User scenarios defined
- [x] Requirements generated
- [x] Entities identified
- [ ] Review checklist passed

---
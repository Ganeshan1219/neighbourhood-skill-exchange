# Product & Technical Documentation

## Product vision
Make local skills visible and make it easier for neighbours to request and offer timely, non-monetary guidance.

## Phase 1 personas
1. Resident requesting guidance or help.
2. Skilled resident offering support.
3. Community administrator moderating membership and reports.

## Core workflows
### Join community
A resident registers with name, email, password and neighbourhood. Their account is scoped to that neighbourhood. They complete their profession, skills and availability in Profile.

### Discover a skill
A signed-in resident searches people in the same neighbourhood by name, profession or skill and filters by category and availability. Exact street addresses are not shown.

### Request help
A resident submits title, required skill, category, description and urgency. The backend creates the request and notifies available matching members in the same neighbourhood. A matching member accepts. The helper can move the request to In Progress and Completed. The requester may then rate the help.

### Moderate community
An administrator reviews platform KPIs, verifies member profiles and reviews reported requests. Public registration creates regular users only. The first admin must be created with the one-time environment-configured bootstrap command before any member registers.

## Request lifecycle
`Open -> Accepted -> In Progress -> Completed`

Alternative terminal states: `Open -> Cancelled`; the data model also supports `Declined` for future per-recipient decline handling. Phase 1's matching notification is neighbourhood-wide; a recipient's unavailable status prevents acceptance.

## Data model
- User: identity, neighbourhood, profession, skills, availability, verification state, rating aggregates and role.
- HelpRequest: requester/helper references, skill/category, description, urgency, status, timestamps, response seconds, feedback and reports.
- Notification: recipient, message, request reference and read state.

## Security and privacy decisions
- Passwords are bcrypt-hashed and excluded from normal user queries.
- Protected endpoints require JWT authentication.
- Skill discovery and request operations are scoped to the current user's neighbourhood.
- Profile search does not expose phone number or address hint.
- Rate limiting, Helmet and request body limits are enabled.
- Production deployment must use HTTPS, secret management and a restricted database network policy.

## KPI definitions
- Average response time: mean seconds from request creation to first acceptance, among requests with an acceptance.
- Successful help requests: count of requests marked Completed.
- Active skilled users per neighbourhood: active users with at least one skill or a profession; can be added as a dedicated aggregation in an analytics iteration.
- Satisfaction: average submitted feedback rating.
- Resolution rate: completed requests divided by all non-cancelled requests (define reporting window before operational use).

## Scope exclusions
No payments, native apps, AI matching, skill credits, authority/RWA integrations or external emergency dispatch in Phase 1.

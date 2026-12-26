# Twiggy Genie design

```mermaid
flowchart TD
  B[Browser] -->|HTTP only cookie| H[Next route handlers]
  B -->|NDJSON| G[Chat orchestrator]
  G -->|tool schemas and history| M[Gemini via AI SDK]
  G -->|SDK client with JWT| S[Stateless POST /mcp]
  X[External client] -->|Bearer JWT| S
  S --> C[Commerce transactions]
  H --> C
  C --> D[(Neon PostgreSQL)]
  G -->|turns and traces| D
  D -->|status on read| T[Authenticated SSE]
  T --> B
```

All Node handlers ship together. No worker, queue or sticky session is required. A small pg pool supports interactive Drizzle transactions through a Neon pooled URL. The pool holds connections only. Each Streamable HTTP request creates its own SDK server and transport, including initialization and notifications.

## Data

The user is the aggregate root. Unique email, nullable bcrypt hash for evaluation identities, validated JSONB profile, active restrictions and integer cart revision live together. A city determines a fixed coordinate pair. Cart rows reference users and dishes with a unique pair and quantity constraint. Dishes reference indexed restaurants. Both preserve validated original data as JSONB alongside lookup keys. A city join reads at most 500 dishes in this dataset. A larger installation should move filtering and ranking to indexed SQL.

Quotes reference their owner and contain a revision, stage, issue time and serialized checkout. Orders reference users and embed immutable line snapshots with original identifiers, quantities, prices and destination. Each conversation references its owner and stores ordered turns, traces and the most recent approval reference in JSONB. Appending uses a conditional update on array length to prevent concurrent replies to the same turn. Large histories will eventually need pagination and separate message rows.

## Identity and trust boundaries

Browser credentials are hashed at bcrypt cost 12. Login sets a same-site HTTP-only cookie with Secure in production. jose verifies the signature and expiration and supplies the subject. External callers use a bearer header. The evaluation endpoint issues an independent, passwordless identity without accessing existing accounts. Signing out clears the cookie. Independently copied tokens remain valid until expiry.

The SDK registers typed inputs and a common structured output. Handlers bind the verified subject and revalidate arguments inside commerce. Direct web mutations share those transactions. No client can provide a price, user identifier or cart snapshot. All order and history reads use owner-scoped queries. Resource misses hide other users' records.

## Chat and consent

The orchestrator saves the user's turn before connecting to the same public MCP endpoint. It sends recent turns and available tool schemas to Gemini, excluding placement and large-order approval. Tool activity and text stream as separate JSON lines. System instructions never include restaurant descriptions. The search projection excludes descriptions altogether, including embedded attacks. Only the model's visible text and tool data are persisted. Conversation data sent to the model can include delivery details in prior results.

The exact preview comes from backend output. Only a subsequent allowlisted reply immediately following that saved preview can trigger submission. The stored reference selects the stage. Parallel chat turns compete on the expected history length. An unrelated turn removes eligibility. A stale browser must reload. Explicit UI actions can hit the same tools without a model round trip.

Every commerce mutation obtains a PostgreSQL row lock on the owner. Checkout also locks catalog rows for shared reads. The server recalculates availability, diet, allergens, one-restaurant membership, prices, delivery and total from the database. A five-minute random UUID references the exact serialized cart and revision. Updates invalidate older revisions even if items are restored. Quote deletion, order insertion, cart clearing and revision change commit together. Errors roll back. Above ₹2,000 the first exchange only returns another quote. External clients are responsible for actual human consent.

## Safety and progress

Stored and additional restrictions intersect. New limits follow the shared cart across conversations. Explicit profile changes reset supplemental limits and invalidate quotes. Menu metadata is advisory for cross-contact. Free text extraction is deliberately limited and the model must also pass exclusions. For important allergies use the profile.

Every order read computes its current stage from persisted creation time, preserving cancellation and monotonic progress. The stream re-reads at five-second intervals for up to nine events. EventSource reconnects and errors trigger a separate status request. Cancellation uses the same user lock and clock. This avoids dependence on a long-lived instance. Each stream still consumes function duration and database capacity.

## Operational trade-offs

Shared database rate limiting on guest creation is approximate. Set platform abuse protections and Gemini quotas before public traffic. Old anonymous accounts, quotes and histories have no automatic retention job. Monitor growth. A dropped stream may have already changed the cart. Refresh before retrying. For deployment and test status see README.md.


# Twiggy Genie

A Next.js food ordering application for six Indian cities. The browser and an authenticated Streamable HTTP MCP server share a transactional commerce service. Genie uses the same MCP endpoint through the official SDK. Deliveries are simulated. There is no payment integration.

**Verification on 23 December 2026** — local production build, Neon migration, two complete seeds, local SDK initialization and menu calls, cart and concurrency tests, and a fresh Edge browser session succeeded. No public deployment has been verified. Gemini was unconfigured at that check. The model-driven features and official score are unverified.

## What does Twiggy Genie do?

Imagine you have ₹300 and want dinner. You open Genie, save where to deliver, and tell it what you can eat. You can ask for suggestions or browse the nearby menu. You choose a dish, review the bill and decide whether to order. A simulated timeline shows what would happen after checkout.

**Why is there no admin password?** This is a customer ordering app. Sign up creates a customer account. Restaurants and menus come from an imported catalogue. There is no dashboard for restaurant owners or administrators. The evaluation token creates a separate test customer with no administrator privileges.

[Architecture](ARCHITECTURE.md) · [Local setup](#run-locally)

## Try the complete flow

```mermaid
flowchart TD
  A[Sign up or sign in] --> B[Set profile and spending limit]
  B --> C{Choose a starting point}
  C -->|Chat| D[Describe a meal]
  D --> E{Enough detail?}
  E -->|No| F[Answer a clarifying question]
  F --> D
  E -->|Yes| G[Search open restaurants]
  C -->|Browse nearby| G
  G --> H{Eligible dishes?}
  H -->|No| I[Check hours, city and filters]
  I --> C
  H -->|Yes| J[Add a dish and check total]
  J --> K[Preview order]
  K -->|Edit| J
  K -->|Decline| L[Keep cart]
  K -->|Approve| M{Above ₹2,000?}
  M -->|Yes| N[Review again and approve]
  M -->|No| O[Place simulated order]
  N --> O
  O --> P[Track status]
  P --> Q[Cancel before preparation or wait for delivery]
```

### 1. Start as a customer

Use a test address and an email you control. Sign up once, then use the same email and password on return visits. Credentials are masked in these local Edge captures.

| New customer | Returning customer |
| --- | --- |
| ![Registration form](docs/screens/signup.png) | ![Sign-in form](docs/screens/login.png) |

### 2. Set your preferences

Open **Profile** to review the city, delivery address, diet, allergens and budget. Use the profile for important limits. A new chat shares your account's cart and restrictions. Saving the profile resets extra chat restrictions and invalidates old checkout previews.

![Profile settings](docs/screens/profile.png)

### 3. Start a conversation

The left column lists conversations. Its title repeats the first message. The middle contains replies. On wide screens the right column shows the current cart. On a phone, use the cart button.

![Empty conversation with shortcuts and cart](docs/screens/home.png)

Try **“Show vegetarian lunch under ₹300.”** For a vague message like “something under ₹300”, expect a question about preferences. Look for the active budget before adding anything. A saved budget alone does not mean the model answered or an order was placed.

**Local check on 26 December 2026.** The message “hey i want book somethign undr 300” set the active budget to ₹300. The reply was interrupted. A separate direct Gemini request returned HTTP 503 due to high demand. Check Cart and Orders before retrying. The next screenshots use Browse nearby, which bypasses model generation.

![Budget request in the local app](docs/screens/budget.png)

### 4. Find a dish and check the bill

Choose **Browse nearby** to query the catalogue directly. Expand a tool result to inspect what the server returned. Pick a dish and press **Add to cart**. Check the restaurant, quantity and total. With a ₹300 ceiling, two ₹180 portions would be rejected even though one portion fits.

| Matching dishes | Updated cart |
| --- | --- |
| ![Nearby menu results](docs/screens/browse.png) | ![Cart after adding one dish](docs/screens/cart.png) |

<details>
<summary>Phone layout at 390 pixels</summary>

<img src="docs/screens/mobile.png" width="320" alt="Mobile chat and cart access">

</details>

### 5. Approve the exact order

Press **Preview order**. Read the items, delivery fee, total, ETA and address. Change a quantity and preview again to see the new bill. The five-minute approval reference belongs to the previewed cart. Above ₹2,000 there is a second approval. No money is collected.

![Checkout summary and confirmation controls](docs/screens/preview.png)

### 6. Track, cancel and revisit

After confirmation, open the timeline. To demonstrate cancellation, press **Cancel order** within the first minute. For a delivery demonstration, let a separate simulated order run for two minutes. Open **Orders** to see past purchases.

| Before preparation | After cancellation |
| --- | --- |
| ![Active order timeline](docs/screens/tracking.png) | ![Cancelled order](docs/screens/cancelled.png) |

![Customer order history](docs/screens/orders.png)

## What happens behind the screen?

```mermaid
sequenceDiagram
  actor Customer
  participant UI as Browser
  participant API as Chat route
  participant Model as Gemini
  participant MCP as MCP server
  participant DB as Commerce service and Neon
  Customer->>UI: Ask for dinner under ₹300
  UI->>API: Send message with signed session
  API->>DB: Save turn and apply recognized limits
  alt Free text
    API->>Model: Send context and allowed tools
    Model-->>API: Ask a question or request a tool
  else Browse nearby
    API->>API: Select search directly
  end
  opt Search requested
    API->>MCP: Call search with customer token
    MCP->>DB: Check city, hours, diet and budget
    DB-->>MCP: Matching dishes
    MCP-->>API: Structured results
  end
  API-->>UI: Stream text and tool events
  Customer->>UI: Review preview and approve
  UI->>API: Submit approval
  API->>MCP: Use stored confirmation reference
  MCP->>DB: Recheck owner, cart and expiry in transaction
  DB-->>UI: Order visible through application APIs
```

**MCP** means Model Context Protocol. Here it gives the chat route a defined list of actions with validated inputs. **Neon** hosts PostgreSQL, which remembers the user, chats, cart and orders. **Drizzle** connects the TypeScript code to those tables. **SSE** lets the tracking page receive status updates over an open connection.

| To understand | Open |
| --- | --- |
| Page layout, chat history and cart refresh | [Home](src/app/page.tsx) |
| Menu cards, results and approval controls | [Chat](src/components/Chat.tsx) |
| Customer identity and login | [Authentication](src/lib/auth.ts) |
| How “under 300” becomes a limit | [Constraints](src/lib/constraints.ts) |
| Model instructions, shortcuts and streamed replies | [Chat API](src/app/api/chat/route.ts) |
| Available operations and accepted fields | [Tool definitions](src/lib/tools.ts) |
| Prices, ownership, checkout and cancellation | [Commerce](src/lib/commerce.ts) |
| Stored data and relationships | [Database schema](src/lib/schema.ts) |
| Duplicate approval test | [Checkout tests](tests/checkout.test.ts) |



## Run locally

Use Node 22.13+ and npm. On this Windows workspace only, the portable toolchain can be enabled in PowerShell with `$env:Path="$PWD\.tools\node-v22.22.0-win-x64;$env:Path"`. Use npm.cmd if PowerShell blocks npm.ps1.

1. Run `npm ci`. Copy .env.example to .env.local only if the latter does not exist.
2. Set the environment below. Choose a fresh Neon branch. Prefer a pooled connection with TLS and sslmode=verify-full. Keep secrets server-side.
3. Run `powershell -File scripts/download.ps1`. On other platforms download the [official archive](https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip) and extract under dataset/ so dataset/twiggy_genie_v1 contains both JSON catalogs and intents.json. Raw data is excluded from version control.
4. Run `npm run migrate`, then `npm run seed`. Run `npm run generate` only after schema changes. Seed validates the full input before upserting by original IDs in a single transaction. The dataset README says spice 1–5. The first import rejected 430 zero-spice dishes. After confirming the actual range, validation now accepts 0–5. Both subsequent imports reported 120 restaurants, 3,000 dishes and zero rejected.
5. Run `npm run dev` and open [signup](http://localhost:3000/signup). Choose a unique email, password of at least eight characters, address, diet and budget. Sign out from Profile and use /login to return. No shared account is required.

| Environment | Purpose |
| --- | --- |
| DATABASE_URL | Neon PostgreSQL connection used by pg and Drizzle |
| JWT_SECRET | Random signing secret of at least 32 characters. Generate locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` |
| GOOGLE_GENERATIVE_AI_API_KEY | Server-side Google key for model requests |
| GEMINI_MODEL | Account-enabled Gemini Flash model ID supporting tool calls |
| NEXT_PUBLIC_APP_URL | Trusted absolute application origin, including port. Used by the server to call /mcp |
| TEST_DATABASE_URL | Optional dedicated, migrated and seeded test branch |
| INPUT_PER_MILLION, OUTPUT_PER_MILLION | Optional evaluation prices in the same currency per million tokens |

Next.js reads .env.local. Standalone commands load it via Node. Shell environment variables take precedence. Signup requires a strong JWT secret. Natural-language chat requires both Google values. Browse nearby, Suggest my usual, View cart, Preview order and the approval controls use MCP directly and can work without a model. Never put a key in NEXT_PUBLIC_APP_URL.

## API and MCP

All commerce actions are POST /api/{tool_name} with JSON input. Browser clients use the HTTP-only session cookie from POST /api/auth/signup or /api/auth/login. Signup fields are name, email, password, address, city, diet, allergens and budget. Login takes email and password. POST /api/auth/logout takes {}. GET /api/profile reads preferences. POST /api/profile replaces name, address, city, diet, allergens and budget. GET /api/conversations lists threads, adding ?id=UUID reads one, and POST {} starts one. POST /api/chat accepts id, text and version (current number of saved turns) and streams NDJSON. GET /api/track/{order_id} streams authenticated SSE.

**POST /api/eval/token** requires no login. It creates a fresh passwordless identity each time. Example in a POSIX shell with curl and jq

```sh
BASE=http://localhost:3000
TOKEN=$(curl -fsS "$BASE/api/eval/token" -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanuts"],"city":"Bangalore","budget":500}' | jq -r .token)
curl -fsS "$BASE/api/view_cart" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{}'
curl -fsS "$BASE/mcp" -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}'
```

Response to token creation is `{"token":"..."}`. JWTs expire after 24 hours. There is a best-effort global limit of 120 guest creations per minute. Diet is veg, jain, eggetarian or nonveg. Budget defaults to ₹2,000 if omitted. City is Bengaluru (Bangalore accepted), Mumbai, Delhi, Hyderabad, Chennai or Pune. The address defaults to city centre. Canonical allergens are peanut, tree_nut, dairy, gluten, egg, soy and shellfish. Unknown entries fail validation. Nuts expands to both nut categories.

For an MCP client select Streamable HTTP, enter the absolute URL ending in **/mcp**, and supply `Authorization: Bearer TOKEN` for each request. Initialize, send notifications/initialized, then tools/list and tools/call. The stateless endpoint uses POST and JSON responses. The tested TypeScript client is in src/lib/client.ts. Run `npm run smoke` with NEXT_PUBLIC_APP_URL set to a running local or deployed origin. It issues a guest token, discovers the tools and checks R007 and cart isolation from an initially empty account. This passed locally. No desktop client or remote compatibility is claimed.

| Tool | JSON input fields | Result |
| --- | --- | --- |
| search_restaurants | optional filters below | restaurants containing matching dishes |
| get_menu | restaurant_id plus optional filters | filtered menu with availability |
| add_to_cart | dish_id, optional quantity (default 1), budget, allergens, diet | cart |
| update_cart_item | dish_id, quantity | cart |
| remove_from_cart | dish_id | cart |
| view_cart, clear_cart | {} | cart |
| preview_order | {} | cart, confirmation_id, expires_at, requires_extra_confirmation |
| confirm_large_order | confirmation_id | next preview with new ID |
| place_order | confirmation_id | order |
| track_order, cancel_order | order_id | order |
| list_orders | {} | latest 30 orders |

Filters are query and cuisine (case-insensitive substrings), city, diet, allergens (array of strings), max_price, budget, min_rating (0–5), min_spice and max_spice (0–5), max_eta (minutes), sort (rating, price, eta or usual), and limit (1–50 matching dishes). Search defaults to ten dishes and menu to 25. Dish IDs look like D0001, restaurant IDs like R001. Quantity is an integer from 1 to 50. Order and confirmation IDs are UUIDs. Results include structuredContent and text. Commerce failures carry code and error. SDK protocol and schema failures may instead be MCP errors. See src/lib/tools.ts for executable schemas.

## Ordering rules

- All money is integer INR. Delivery is free. Search checks whether a single portion fits. Add and checkout enforce the entire cart total. One restaurant per cart. The default profile budget is a ceiling. Supplemental restrictions passed in search/menu/add or recognized in chat can only tighten it. They follow the shared cart across threads. To raise the limit or clear supplemental restrictions deliberately save Profile. This also invalidates previews.
- Jain requires veg and the Jain flag. Eggetarian includes veg and egg. Nonveg permits every category subject to exclusions. Missing allergen metadata fails import. Metadata cannot establish medical safety or rule out cross-contact.
- Open means dataset is_open and local time inside the IST interval, including overnight hours. The catalog has no individual stock flag. Before 10 am and after the overnight closing there may be no matches. Travel uses Haversine distance at 20 km/h, rounded up to minutes, plus the longest preparation time. City centres in src/lib/rules.ts stand in for address geocoding.
- Show the five-minute preview and ask for approval. If requires_extra_confirmation is true, call confirm_large_order after approval and ask again before place_order with the new ID. Otherwise call place_order after approval. External clients must obtain consent themselves. Possession of an ID does not prove human consent.
- At 0, 30, 60, 90 and 120 seconds status advances through PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY and DELIVERED. Cancellation is allowed before PREPARING. CANCELLED is terminal. Demo timing is separate from the estimated delivery time.

## Tests and evaluations

Run `npm run lint`, `npm run check`, `npm test`, `npm run build`. Then run `npm run integration`. Use an isolated Neon branch, set DATABASE_URL to that branch for migrate and seed, then set TEST_DATABASE_URL to the same branch. If omitted, the integration suite uses DATABASE_URL. It starts a loopback production server with an ephemeral JWT secret and creates fresh randomized users only. It leaves those records for inspection. Never target production. The transactional test fixes only the opening clock to 20:00 IST. The HTTP approval case skips when the real catalog is closed.

With a configured, running Gemini-backed app use `npm run eval` during opening hours. This reads all 40 official expectations, creates isolated profiles and runs the real chat route with an extra turn on intent 8. It records streamed traces and final persisted cart/order reads in results.json and results.md, ignored by Git. The SDK allows one transient retry. The harness spaces cases by 12 seconds and never retries failed semantics. Check provider quota first.

**Local test results on 23 December 2026** — all 10 cases in five files passed with no skips in 22.27 seconds after 10 am IST. This included the real HTTP approval path, a negative reply, an unrelated turn, two approvals above ₹2,000, concurrent checkout, tracking and cancellation. A separate private Edge context completed signup, a 375-pixel drawer check, a streamed cart read, browsing, adding, previewing, submitting, cancelling and logout. Tests used randomly generated accounts on the configured Neon database and an ephemeral signing key. These direct flows exercised no model.

**Official evaluation on 26 December 2026** — Gemini 3.1 Flash Lite passed 21 of 40 cases (52.5%) on a local production build. The harness recorded 12 timeouts and seven other failures. It detected zero diet, allergen, budget or approval violations in the structured results. Mean chat latency was 19.74 seconds with 1.55 tool calls per case. Recorded usage was 141,380 input and 2,632 output tokens. Interrupted calls can lack usage data. Cost is unknown.

In case 2 the model offered Jain dishes but did not prepare the requested preview. In case 10 it suggested trying another cuisine, which the refusal keyword check missed. Both remain failures in the report. The full run predates the 12-second Gemini response-header timeout that now gives the SDK a chance to retry a stalled model call within the 39-second turn deadline. The evaluator stops after saving a confirmed daily quota error.

The harness checks structured dishes, totals, order absence and successful previews. Question marks approximate clarification. Refusal language, large-order budget questions and absence of injected descriptions are proxies requiring manual transcript review. An interrupted or zero-usage turn cannot pass. Cost uses caller-supplied token rates and excludes caching or tier changes. Semantic quality and claims made only in free text require review.

## Release

Use one Vercel Next.js project and the committed npm lockfile. Set Node 22 and the production environment variables above, including the final HTTPS origin. Migrate and seed the intended Neon database separately before traffic. Ensure the plan supports 60-second chat and SSE functions and the origin is publicly reachable without deployment protection. Verify signup in a private browser, checkout, tracking, guest issuance and remote SDK discovery. Check the application can reach its own /mcp URL.

No Vercel deployment or availability through January 31, 2027 is established. Keep the project, database and model billing active and monitor function duration, quotas, connection limits and account growth. The production dependency audit reported zero vulnerabilities. The development audit reported four moderate findings in Drizzle Kit's esbuild dependency chain.

The frontend includes streaming chat, live cart, menu cards, history, profile and simulated tracking. Preference ranking uses the previous 30 non-cancelled purchases. Free-form allergy and budget parsing is limited. Store important limits in Profile. Full Hinglish and voice evaluation, group ordering, weather and time-based bonuses are outside the verified scope.


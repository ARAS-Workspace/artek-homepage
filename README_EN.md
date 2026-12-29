# Artek AI Worker

**ARTEK AI Worker** is the AI assistant behind the AI page (`/ai`) of our corporate website. It runs on *Cloudflare Workers* and answers visitors' questions with *Claude*, from the site's own text.

The model is called through *Cloudflare AI Gateway*. The whole text of the site goes with every message as context and is kept in the prompt cache. The answer arrives piece by piece over SSE (Server-Sent Events). Every finished turn is written to *Cloudflare D1* with an integrity chain bound to the conversation.

> 🔒 **Security:** A session is opened by a *Cloudflare Turnstile* check. The conversation key and the chain show that the history a visitor sends back is the one the worker produced. The Anthropic key is not in the worker: it is stored in the gateway.

> 📏 **Limits:** Each session may send 8 chat requests in 60 seconds. The gateway has a rate limit for the whole site and spending caps. A visitor's message may be at most 4 KB, a conversation at most 256 KB.

> 🗓️ **Records:** Conversation records are kept in D1 for 90 days. Older ones are deleted by a scheduled task that runs every day.

> 🌍 **Bilingual:** Turkish and English. The site's text is read in the language of the conversation, and refusals come in that language.

**ARTEK AI Worker** is part of the `ARTEK Homepage` project. Its code lives on the `workers/ai-worker` branch of the `artek-homepage` repository. The chat window on the page is the `ai-chat` component of the site's shared framework.


## Architecture

```mermaid
flowchart TD
    Page([Visitor: /ai]) --> Challenge[Turnstile Challenge]
    Challenge --> Session[POST /api/v1/session]
    Session --> Verify{siteverify<br/>+ Hostname}
    Verify -->|Failed| E403[403 TURNSTILE_FAILED]
    Verify -->|Passed| Token[Session Token<br/>900 s]
    Token --> Key[POST /api/v1/conversation]
    Key --> ConvKey[Conversation Key]
    ConvKey --> Chat[POST /api/v1/chat]

    Chat --> Gate{Session Token}
    Gate -->|Invalid| E401[401 SESSION_INVALID]
    Gate -->|Valid| Counter{Session Counter<br/>8 / 60 s}
    Counter -->|Over| E429[429 RATE_LIMITED]
    Counter -->|Within| Body{Body Size<br/>+ Validation}
    Body -->|Too Large| Full[409 CONVERSATION_FULL]
    Body -->|Invalid| E400[400 VALIDATION_ERROR]
    Body -->|Valid| Chain{Conversation Key<br/>+ History in D1}
    Chain -->|No Anchor| Forged[409 INTEGRITY_VIOLATION]
    Chain -->|Anchors| Config{Gateway<br/>Configured}
    Config -->|No| E503[503 AGENT_UNAVAILABLE]
    Config -->|Yes| Context[llms-full<br/>www.artek.tc]
    Context -->|Unreadable| Unread[503 API_ERROR]
    Context -->|Read| Gateway[AI Gateway<br/>artektc-site]

    Gateway --> Claude[Claude Sonnet 5.6]
    Gateway -->|429 / 401 / 403| Refused[error event]
    Claude -.->|delta| Visitor[SSE to Visitor]
    Claude --> Stop{Stop Reason}
    Stop -->|end_turn| Record[D1 Insert] --> Done[done]
    Stop -->|Other| Incomplete[incomplete]

    Cron([Daily 03:00 UTC]) --> Expire[Delete Turns<br/>Older Than 90 Days]
    Expire -.-> D1[(D1 artek-ai-logs)]
    Record -.-> D1
```

---

## API

### Endpoints

```
POST /api/v1/session         Turnstile check → session token
POST /api/v1/conversation    session → conversation key
POST /api/v1/chat            session and conversation key → streamed answer (SSE)
```

Any other path gets 404, and a method other than `POST` gets 405. An `OPTIONS` request is answered with CORS headers according to the origin allowlist.

### Session

```json
{
  "turnstileToken": "0.abc123...",
  "locale": "en"
}
```

**Success response** (`200 OK`):

```json
{
  "token": "eyJpYXQiOjE3NjY2...",
  "expiresAt": 1766621700000
}
```

The token is valid for 900 seconds. `expiresAt` is in milliseconds. The worker asks Turnstile through `siteverify` and passes on the visitor's IP address. The check passes with `success` and a hostname on the list. If Turnstile does not answer within 5 seconds, no session is opened. `locale` only sets the language of refusals. The language goes on the address too (`?locale=en`), because refusals given before the body is read, and faults inside the worker, take it from there.

### Conversation Key

```
POST /api/v1/conversation?locale=en
Authorization: Bearer <session token>
```

**Success response** (`200 OK`):

```json
{
  "key": "eyJjaWQiOiI0YzJm..."
}
```

The key is the start of a conversation's chain. The client asks for it before the conversation's first message, keeps it beside the conversation and sends it with every message of the conversation. The key has no expiry: it holds in every session opened along the conversation. The worker does not store the key; its signature shows that the worker issued it.

### Chat

```
POST /api/v1/chat?locale=en
Authorization: Bearer <session token>
Content-Type: application/json
```

```json
{
  "conversation": "eyJjaWQiOiI0YzJm...",
  "messages": [
    { "role": "user", "content": "What does your project consultancy cover?" },
    { "role": "assistant", "content": "..." },
    { "role": "user", "content": "How does the application process go?" }
  ],
  "locale": "en"
}
```

#### Rules

- `conversation` is a conversation key this worker issued.
- `messages` is a list that is not empty. The first and the last message must be `user`. Roles may only be `user` and `assistant`, and the content is text that is not empty.
- A visitor's message is at most 4,096 bytes (UTF-8). The assistant's messages are not held to this limit.
- The client sends the whole conversation on every turn. The body may be at most 262,144 bytes (256 KiB). A conversation that reaches the limit ends with `CONVERSATION_FULL`, and the visitor starts a new one.
- `locale` may be `tr` or `en`; any other value, or none, counts as `tr`. The language goes on the query string too, because refusals given before the body is read take it from there.
- Unknown fields are ignored.

#### Answer

The answer comes as `text/event-stream`:

```
event: delta
data: {"text":"Our project consultancy "}

event: delta
data: {"text":"covers..."}

event: done
data: {"id":"msg_01...","model":"claude-sonnet-5-6","usage":{"input_tokens":263540,"output_tokens":412},"duration_ms":6120}
```

| Event | When | Body |
|---|---|---|
| `delta` | Every piece of the answer | `{ text }` |
| `done` | After the turn is written to D1 | `{ id, model, usage, duration_ms }` |
| `incomplete` | The model stopped before the answer was whole: its length limit (`length`), a refusal (`refusal`) or another reason (`other`) | `{ reason, message }` |
| `error` | A refusal or a fault after the stream has opened | `{ error: { type, message }, status }` |

A stream that ends without `done` is not a finished turn. A turn that ends in `incomplete` is not written to the chain or to D1. The client may show what streamed, but does not send it back with the next message; if it did, the history would not verify.

`usage.input_tokens` includes the tokens read from and written to the cache.

### Error Responses

A refusal given before the stream opens comes in a JSON envelope:

```json
{
  "error": {
    "type": "VALIDATION_ERROR",
    "message": "Request validation failed. See the details field.",
    "details": [{ "field": "messages[0].content", "message": "Message content cannot be empty." }]
  },
  "status": 400
}
```

A refusal after the stream has opened comes in an `error` event with the same `error` and `status` fields.

| Type | Status | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | The body is not JSON or breaks the rules. `details` gives the reason field by field, at most 20 of them |
| `SESSION_INVALID` | 401 | No session token, a signature that does not match, or an expired token |
| `TURNSTILE_FAILED` | 403 | The Turnstile check did not pass |
| `NOT_FOUND` | 404 | Unknown path |
| `METHOD_NOT_ALLOWED` | 405 | Not `POST` |
| `CONVERSATION_FULL` | 409 | The conversation reached 256 KiB |
| `INTEGRITY_VIOLATION` | 409 | This worker did not issue the key, or the history does not anchor in a turn in D1 |
| `PAYLOAD_TOO_LARGE` | 413 | The body of a session request is larger than 256 KiB |
| `RATE_LIMITED` | 429 | The session went over 8 requests in 60 seconds (response), or a rate limit of the gateway or of Anthropic was reached (`error` event) |
| `AGENT_UNAVAILABLE` | 503 | No gateway is configured (response), a spending cap of the gateway or of Anthropic is used up, the Anthropic account has a billing problem, or the credential was refused (`error` event) |
| `API_ERROR` | 500, 502, 503 | The site's text could not be read (503), the model gave an empty answer (502), or another fault (500) |

The site's chat component closes the composer on `INTEGRITY_VIOLATION`, `CONVERSATION_FULL` and `AGENT_UNAVAILABLE`. On `SESSION_INVALID` it takes the visitor back to the Turnstile check. On the other types it shows the message and the composer stays open. `RATE_LIMITED` carries no retry time.

### CORS

Responses are open to the listed origins only: `https://www.artek.tc`, `https://artek.tc`, `https://artek.pages.dev`, `https://preview.artek.pages.dev`. With `ENVIRONMENT=development` three local origins are added: `https://localhost:5173`, `http://localhost:5173`, `http://localhost:8789`. The allowed methods are `POST` and `OPTIONS`, the allowed headers `Content-Type` and `Authorization`. A preflight answer may be kept for 86,400 seconds. Every response, error responses included, carries `Vary: Origin`.

---

## Model and Context

### Model

- *Claude Sonnet 5.6* (`claude-sonnet-5-6`), effort `medium`, at most 8,192 tokens.
- No thinking setting is sent. The model always thinks; its thinking is not shown and counts toward the 8,192 tokens.
- The system prompt is the file `src/claude/prompts/system-prompt.md`.
- The site's text is the second system block: `https://www.artek.tc/tr/llms-full.txt` or `/en/llms-full.txt`, in the language of the conversation. It is read again on every message (`no-store`, 5 seconds a try, one retry). When the site is deployed, the next answer sees the new text.
- Today's date in Türkiye is given in a system message after the conversation ("Today's date is 25 December 2026 (2026-12-25).").

### Prompt Cache

- The site block stays in the cache for an hour, and every read renews it. The first turn after an hour of quiet writes the block to the cache, and the turns within that hour read it. The site is not warmed in advance.
- The request's top-level breakpoint keeps the conversation so far for 5 minutes.
- Every request tells the gateway its price in the `cf-aig-custom-cost` header. The one-hour write is priced at 4 USD per million tokens, and the gateway's spending caps count at that price.

### AI Gateway

- The endpoint is `https://gateway.ai.cloudflare.com/v1/<account>/artektc-site/anthropic` (`ANTHROPIC_BASE_URL`).
- The worker carries no Anthropic key. The key is stored in the gateway under the name `default` (BYOK, bring your own key) and is attached as the request goes out.
- The worker sends these headers on every request:
  - `cf-aig-authorization`: the gateway token (`CF_AIG_TOKEN`)
  - `cf-aig-byok-alias`: the name of the stored key (`CF_AIG_KEY_ALIAS`)
  - `cf-aig-no-wholesale: true`: if the stored key is not found, the request is refused rather than paid for from Cloudflare credits
  - `cf-aig-collect-log-payload: false`: the gateway's log does not keep the bodies of the request and the answer
  - `cf-aig-custom-cost`: the price of the request
- The SDK does not retry (`maxRetries: 0`).
- A refused call to the model is logged with its reason (`reason`):

  | Refusal                                                                                                                                              | `reason`          | The visitor is told                          |
  |------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------|----------------------------------------------|
  | 401, 403, or a 400 with the code 2044: the gateway's token, the stored Anthropic key or a policy of the gateway                                      | `credential`      | `AGENT_UNAVAILABLE`, the conversation closes |
  | A 429 whose body says "Spending limit exceeded": the gateway's spending cap                                                                          | `gateway_budget`  | `AGENT_UNAVAILABLE`                          |
  | A 429 with the `error_code` `enforced_spend_limit_reached`, or a 400 that begins with "You have reached your specified": a spending cap at Anthropic | `provider_budget` | `AGENT_UNAVAILABLE`                          |
  | 402, or a 400 that begins with "Your credit balance is too low": the billing of the Anthropic account                                                | `billing`         | `AGENT_UNAVAILABLE`                          |
  | Any other 429                                                                                                                                        | `rate`            | `RATE_LIMITED`, to try again in a moment     |

  The refusals Anthropic gives for money are read from its documentation. The sentence for a credit that is used up is not in it, and is read as Anthropic's users report it. None of them has been seen live.
- The gateway's own settings (authentication, the stored key, the rate limit, the spending caps, the logs) are in the Cloudflare dashboard.

### Limits

- **Session counter:** the Rate Limiting binding `SESSION_RATE_LIMITER`. Each session token may send 8 chat requests in 60 seconds. The counter's key is the SHA-256 digest of the token; the token itself is not handed to the counter. The token passes only as the worker wrote it, and another spelling of the same token gets 401. Two sessions opened in the same second carry the same token and share the count. The counter is asked right after the session check: a ninth request gets 429 before its body is read. Cloudflare keeps the count in each of its locations.
- **Gateway:** a rate limit for the whole site, and daily and monthly spending caps. Their values are in the gateway's dashboard (Policies and Settings). The daily cap starts anew every day and the monthly one on the first of the month, at 00:00 UTC (03:00 in Türkiye). The gateway counts a request once it is over, so requests that run at the same time can go a little past the cap.
- **Size:** a visitor's message 4,096 bytes, a conversation 256 KiB.

### Records and the Integrity Chain

- Every finished turn is written as a row of the `conversation_logs` table: the question, the answer, the language, the model, the token counts, the duration, the time, the chain values and where the turn came from (the IP address, Cloudflare's request id, the data centre, the network and location). The row is written before the `done` event.
- The first message of a conversation opens a new chain. On every later message the worker computes the digest of the history before the last visitor message, starting from the conversation key's id, and looks for the turn in D1 that carries it. If there is none, the request gets `INTEGRITY_VIOLATION`. The conversation key is not stored.
- Every day at 03:00 UTC the turns older than 90 days are deleted, each by its own age. A conversation whose first turns are deleted goes on from its last turn on record. A conversation whose last turn is deleted as well cannot be continued, and the visitor starts a new one. The deletion can be turned off with `CONFIG.records.isEnabled`: while it is off, the task deletes nothing and writes that to the log.
- The schema is the file `migrations/0001_initial_schema.sql`.

### Deleting a Record on Request

The site's privacy notice says that a conversation is deleted on request within 30 days at the latest. Nobody is asked who they are. The deletion is done by hand, and nothing the person wrote is pasted into a command: pasted text can run as a command.

1. **List the records of those hours.** Only the date and the hours change in the command, written in Türkiye's time. Where the request gives another place's time, turn it into Türkiye's first. Where it does not say which place's time it is, ask.

   ```bash
   npx wrangler d1 execute artek-ai-logs --remote --json --command "SELECT chain_id, datetime(created_at / 1000, 'unixepoch', '+3 hours') AS time_tr, ip, user_message FROM conversation_logs WHERE created_at >= unixepoch('2026-12-28 14:00', '-3 hours') * 1000 AND created_at < unixepoch('2026-12-28 16:00', '-3 hours') * 1000 ORDER BY id"
   ```

2. **Compare by eye.** The question or the IP address has to be the one in the list. Several people can use one IP address: where one address has more than one conversation in those hours, ask which one it is. Where nothing matches, nothing is deleted.
3. **Delete the whole conversation.** The `chain_id` is copied from the list. The command writes the ids of the rows it deleted.

   ```bash
   npx wrangler d1 execute artek-ai-logs --remote --command "DELETE FROM conversation_logs WHERE chain_id = '<chain_id>' RETURNING id"
   ```

4. **Write the result.** The address the request came from is told that the record was deleted, or that none matched.

A deleted conversation cannot be continued. Cloudflare's backups (Time Travel) keep the deleted rows for up to 30 days more. Restoring the database from them brings back what was deleted on request after that point, and it has to be deleted again. For that, note the `chain_id` and the day of each deletion. The daily run deletes such rows only once their 90 days are over.

### Logs

The logs are structured JSON and go to Workers Logs. The worker's own log lines carry neither message contents nor IP addresses. Cloudflare's request log keeps the request headers, the IP address among them, for 7 days. The main events:

- `session_issued`, `conversation_issued`
- `chat_completed`: the first 12 characters of the chain, the turn, the token count, `first_token_ms`
- `chat_incomplete`: why it stopped, `first_token_ms`
- `chat_aborted`: the visitor left before the answer finished
- `upstream_refused`: a refused call to the model, its reason (`reason`), status and type, the gateway's code, the request id and the gateway's own sentence. Anthropic's sentence is left out, for it can quote the conversation. `rate` and `gateway_budget` are warnings, the others errors
- `chat_failed`: any other failure, its status, its type and its request id. The text of an error that can quote the conversation is left out
- `gateway_not_configured`, `llms_context_unavailable`, `unhandled_error`
- `session_rate_limited`
- `turnstile_rejected`, `turnstile_hostname_mismatch`, `turnstile_siteverify_unreachable`, `session_turnstile_rejected`
- `turnstile_secret_refused`: Turnstile does not take the worker's secret. No visitor can open a session until it is mended
- `records_expired`, `records_expiry_failed`, `records_retention_disabled`

`first_token_ms` is the time from the call to the model to the answer's first piece of text (milliseconds).

---

## Configuration

### Variables and Secrets

| Name | Kind | What |
|---|---|---|
| `ANTHROPIC_BASE_URL` | var (`wrangler.jsonc`) | The gateway's Anthropic endpoint |
| `CF_AIG_KEY_ALIAS` | var (`wrangler.jsonc`) | The name of the key stored in the gateway, `default` when blank |
| `CF_AIG_TOKEN` | secret | The gateway token ("AI Gateway Run" permission) |
| `TURNSTILE_SECRET_KEY` | secret | The secret key of the Turnstile widget |
| `SESSION_SIGNING_KEY` | secret | The key that signs session tokens |
| `CONVERSATION_SIGNING_KEY` | secret | The key that signs conversation keys |
| `LLMS_FULL_BASE_URL` | var, optional | Reads the site's text from another address (`<value>/tr/llms-full.txt`, `<value>/en/llms-full.txt`), a preview deployment for example. It is not in `wrangler.jsonc`: the live worker reads the text from the site itself. The chat of the preview reads the live site's text too: it does not know a page that is on the preview alone |
| `ENVIRONMENT` | var, optional | `development` lets the local origins in and skips Turnstile's hostname check |

If `ANTHROPIC_BASE_URL` or `CF_AIG_TOKEN` is blank, the worker refuses the turn with `AGENT_UNAVAILABLE` and does not go to Anthropic directly.

### Bindings and Schedule

| Binding | Resource |
|---|---|
| `AI_LOGS_DB` | D1 `artek-ai-logs` |
| `SESSION_RATE_LIMITER` | Rate Limiting, namespace `1001`, 8 in 60 seconds |

The scheduled task's cron expression is `0 3 * * *`. It is written both in `wrangler.jsonc` and in `CONFIG.records.retentionCron`, and the tests hold the two against each other.

### Production Secrets

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put CF_AIG_TOKEN
openssl rand -base64 48 | npx wrangler secret put SESSION_SIGNING_KEY
openssl rand -base64 48 | npx wrangler secret put CONVERSATION_SIGNING_KEY
```

### Changing a Key

The new one is put in place and tried with a question in the chat first. The old one is ended after that.

- **`TURNSTILE_SECRET_KEY`:** changed in the widget's settings in the Turnstile dashboard (Rotate Secret Key). The old one holds for two more hours, and the new one is put in with `wrangler secret put` in that time. If it is missed, no visitor can open a session, and the log shows `turnstile_secret_refused`
- **`CF_AIG_TOKEN`:** create a new token with the "AI Gateway Run" permission, put it in with `wrangler secret put`, try it, delete the old one
- **The Anthropic key:** create a new one at Anthropic, edit the entry of the stored key in the gateway's dashboard and write it there, try it, delete the old one at Anthropic. The new key holds at once. The worker does not change
- **`SESSION_SIGNING_KEY`:** changing it ends the open sessions, and visitors solve Turnstile again
- **`CONVERSATION_SIGNING_KEY`:** changing it ends every conversation, and visitors start new ones

### D1

```bash
npx wrangler d1 create artek-ai-logs
npx wrangler d1 migrations apply artek-ai-logs --remote
```

The id `d1 create` gives goes in place of `database_id` in `wrangler.jsonc`.

### Static Configuration

**File:** `src/config.ts`

```typescript
export const CONFIG = {
  claude: { model, effort, maxTokens, timeZone },          // the model and the date
  cache: { siteTtl, customCost },                         // the prompt cache and the price
  records: { isEnabled, keepDays, retentionCron },        // on, 90 days, 03:00 UTC
  endpoints: { session, chat, conversation },
  cors: { allowedOrigins, devOrigins, maxAgeSeconds },    // origin allowlist
  validation: { maxMessageLength, maxRequestBodySize, maxDetails }, // 4,096 bytes, 256 KiB, 20 fields at most
  session: { ttlSeconds, expectedHostnames },             // 900 seconds, Turnstile hostnames
  llms: { site },                                         // the site the text is read from
  localization: { defaultLocale, supportedLocales },
} as const;
```

The session counter's limit and the cron expression are in `wrangler.jsonc`.

---

## Development

```bash
npm install
cp .dev.vars.example .dev.vars
npx wrangler d1 migrations apply artek-ai-logs --local
npm run dev        # wrangler dev, http://localhost:8789
npm run typecheck  # tsc, the source and the tests
npm test           # vitest
```

`.dev.vars.example` carries Turnstile's test key that always passes. Locally too the model is called through the gateway, so `.dev.vars` takes the gateway's address (`ANTHROPIC_BASE_URL`) and token (`CF_AIG_TOKEN`). Every turn is billed.

---

## Tests

The tests run inside the worker's own runtime, with Cloudflare's Vitest plugin (`@cloudflare/vitest-plugin`). No server is started and nothing goes to the network: the gateway, the site's text and Turnstile are answered by fakes in `test/harness.mts`, and a call to any other address fails the test. Each area has a file of its own (`test/*.mts`). `contract.mts` holds the contract of the request pipeline.

The `Test ai-worker` workflow (`.github/workflows/test-ai-worker.yml`) runs the typecheck, the bundle (`wrangler deploy --dry-run`), the D1 migration and the tests on every push.

---

## Deploy

A deploy is asked for by hand only, and only from this branch:

```bash
.github/scripts/deploy.sh
```

The script triggers the `Deploy ai-worker` workflow (`.github/workflows/deploy-ai-worker.yml`) on the `workers/ai-worker` branch. The workflow refuses a request from any other branch, runs `Test ai-worker` and, when it passes, publishes with `wrangler deploy` on the `deploy-ec2` runner.

- **Repository secrets:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (Wrangler's credentials only, deleted at the end of the job)
- **Order:** the site is deployed before the worker. Going back is the reverse, the worker first and then the site. The workflow asks for the site's text in both languages before the deploy. A 404, or a page in place of the text, ends it with an error. Any other answer is written as a warning and the deploy goes on, so the warnings are to be read
- **Going back:** `npx wrangler versions list` shows the versions and `npx wrangler rollback <version>` puts one back. The change is then reverted on the branch, or the next deploy brings it back
- **Runtime secrets:** they live in Cloudflare, are set with `wrangler secret put` and never enter CI
- **Domain:** `ai.artek.tc` is bound to the worker in the Cloudflare dashboard; `wrangler.jsonc` carries no route and the deploy does not touch the binding
- **Before the first deploy:** the gateway (`artektc-site`) is set up, D1 is created and the migration applied remotely, the Turnstile widget is opened and the four secrets are set

---

## Project Structure

```
workers/ai-worker (branch root)
├── .github/
│   ├── scripts/
│   │   └── deploy.sh
│   └── workflows/
│       ├── deploy-ai-worker.yml
│       └── test-ai-worker.yml
├── migrations/
│   └── 0001_initial_schema.sql
├── src/
│   ├── index.ts
│   ├── config.ts
│   ├── cors.ts
│   ├── types.ts
│   ├── translations.ts
│   ├── markdown.d.ts
│   ├── claude/
│   │   ├── date.ts
│   │   ├── manager.ts
│   │   └── prompts/
│   │       └── system-prompt.md
│   ├── integrity/
│   │   ├── chain.ts
│   │   └── normalize.ts
│   ├── llms/
│   │   └── context.ts
│   ├── records/
│   │   └── retention.ts
│   ├── session/
│   │   ├── conversation.ts
│   │   ├── rate.ts
│   │   ├── token.ts
│   │   └── turnstile.ts
│   ├── utils/
│   │   ├── body.ts
│   │   ├── errors.ts
│   │   ├── logging.ts
│   │   └── sse.ts
│   ├── validation/
│   │   └── request.ts
│   └── visitor/
│       └── origin.ts
├── test/
│   ├── harness.mts
│   ├── contract.mts
│   ├── ...           (one file per area)
│   ├── env.d.ts
│   └── tsconfig.json
├── .dev.vars.example
├── wrangler.jsonc
├── vitest.config.mts
├── tsconfig.json
├── package.json
├── LICENSE
├── README.md
└── README_EN.md
```

---

## Contact

**ARTEK İnovasyon Arge Sanayi ve Tic. Ltd. Şti.**

- 🌐 [www.artek.tc](https://www.artek.tc)
- 📧 info@artek.tc

**Developer:** Rıza Emre ARAS - r.emrearas@proton.me

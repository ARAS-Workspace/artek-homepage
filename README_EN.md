# Artek Mail Worker

**ARTEK Mail Worker** is a serverless contact form email service developed for our corporate website, running on the *Cloudflare Workers* platform.

Integrated with *Resend*, the system ensures secure form submissions through *Cloudflare Turnstile* bot protection. It sends user messages via professional HTML email templates to both the ARTEK team and the user (auto-reply). Supports bilingual (TR/EN) functionality.

> 🔒 **Security:** Provides protection against spam and bot attacks with Turnstile bot protection, an origin allowlist (CORS), and field and body limits.

> 🌍 **Multilingual:** Both validation messages and email templates are automatically adjusted according to the user's language with Turkish and English language support.

> 📧 **Two-Way Email:** Sends notifications to the ARTEK team (with reply-to feature) and sends an auto-reply email to the user.

**ARTEK Mail Worker** is part of the `ARTEK Homepage` project. Its code lives on the `workers/mail-worker` branch of the `artek-homepage` repository.


## Architecture

```mermaid
flowchart TD
    Start([User: Contact Form]) --> Submit[Form Submit]
    Submit --> Worker[Mail Worker]

    Worker --> Request{Method, Content-Type<br/>Body Size}
    Request -->|Rejected| Error4xx[ 400 / 405 / 413]
    Request -->|Accepted| Validate{Validation}
    Validate -->|Invalid| Error400[ 400 Bad Request]
    Validate -->|Valid| Turnstile{Turnstile<br/>Verification + Hostname}

    Turnstile -->|Failed| Error403[ 403 Forbidden]
    Turnstile -->|Passed| LoadTemplate[Load HTML Templates<br/>TR/EN]

    LoadTemplate --> SendTeam[Send to ARTEK Team]
    SendTeam --> TeamSuccess{Success?}
    TeamSuccess -->|Failed| Error500[ 500 Server Error]
    TeamSuccess -->|Success| Queue[Auto-Reply into the Queue]
    Queue --> Success200[ 200 Success]
    Queue -.->|Tried until It Is Out| SendUser[Send Auto-Reply to User]

    SendTeam -.->|Email| TeamInbox[ ARTEK Team<br/>Multiple Recipients]
    SendUser -.->|Email| UserInbox[ User Email<br/>Auto-Reply]

    Success200 --> End([Response to User])
    Error4xx --> End
    Error400 --> End
    Error403 --> End
    Error500 --> End
```

---

## API

### Endpoint

```
POST /send
```

The worker does not look at the request path: it has a single endpoint. It answers `OPTIONS` with CORS headers according to the origin allowlist.

### Request Body

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "+1 555 123 4567",
  "company": "Example Inc.",
  "subject": "Product Information Request",
  "message": "Hello, I would like to get detailed information about your products...",
  "turnstileToken": "0.abc123...",
  "locale": "en"
}
```

#### Required Fields
- `name` (string, 2-100 characters)
- `email` (string, the address alone, at most 254 characters. A value with a bracket, a quote, a comma, a colon or a semicolon is refused)
- `subject` (string, 3-200 characters, line breaks become spaces)
- `message` (string, 10-5000 characters)
- `turnstileToken` (string)

#### Optional Fields
- `phone` (string, at most 40 characters)
- `company` (string, at most 200 characters)
- `locale` (string: "tr" | "en", any other value or none counts as "tr")

Lengths are counted on the value with leading and trailing whitespace removed. At most 32 KiB of the body is kept, and a larger one gets 413.

### Success Response

```json
{
  "success": true,
  "message": "Your message has been sent successfully. We will get back to you soon."
}
```

**HTTP Status:** `200 OK`

### Error Responses

#### Validation Error
```json
{
  "error": "Name must be at least 2 characters"
}
```
**HTTP Status:** `400 Bad Request`

#### Security Verification Error
```json
{
  "error": "Security verification failed."
}
```
**HTTP Status:** `403 Forbidden`

#### Server Error
```json
{
  "error": "Failed to send email. Please try again later."
}
```
**HTTP Status:** `500 Internal Server Error`

### Error Codes

- **400** - Invalid request / Validation error / `Content-Type` is not `application/json` / invalid JSON
- **403** - Turnstile security verification failed, or the verification comes from a hostname not on the list
- **405** - Method not allowed (only POST and OPTIONS are supported)
- **413** - Request body larger than 32 KiB
- **500** - Email sending error / Server error

Error messages after the body is read follow the form's language. The earlier ones (400, 405, 413) are in English; the site's form never sends them.

### CORS

Responses are opened only to the listed origins: `https://www.artek.tc`, `https://artek.tc`, `https://artek.pages.dev`, `https://preview.artek.pages.dev`. With `ENVIRONMENT=development` the local development origins are added. Every response, error responses included, carries `Vary: Origin`.

---

## Email Templates

The system uses two different email templates, both supporting Turkish/English languages:

### 1. Contact Notification (To ARTEK Team)
- **File:** `src/templates/{locale}/contact-notification.html`
- **Recipient:** ARTEK team members (multiple recipients support)
- **Reply-To:** User's email address (for direct reply)
- **Subject:** `[ARTEK Contact] {user's subject}`

### 2. Auto-Reply (To User)
- **File:** `src/templates/{locale}/auto-reply.html`
- **Recipient:** The email address in the form
- **When:** It is put into a queue once the notification is out, and sent from there. If Resend cannot take it at that moment, it is tried five more times. One that cannot be sent is logged, and the form counts as sent
- **Content:** The automatic reply carries nothing the visitor wrote: that the address in the form belongs to the person who filled it in is not known
- **Subject:** `Mesajınız Alındı - ARTEK` (TR) / `Your Message Received - ARTEK` (EN)

**Template Structure:**
```
src/templates/
├── tr/
│   ├── contact-notification.html
│   └── auto-reply.html
└── en/
    ├── contact-notification.html
    └── auto-reply.html
```

---

## Configuration

### Environment Variables

#### Development (.dev.vars)

```bash
ENVIRONMENT=development
RESEND_API_KEY=re_123456789_YourTestApiKeyHere
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
RECIPIENT_EMAILS=delivered+recipient1@resend.dev,delivered+recipient2@resend.dev
```

#### Production (Wrangler Secrets)

```bash
# Set production secrets via CLI
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put RECIPIENT_EMAILS
```

**Note:** In production, `RECIPIENT_EMAILS` must contain real email addresses (comma-separated):
```
info@artek.tc,support@artek.tc,sales@artek.tc
```

### Changing a Key

The new one is put in place and tried by sending the form once. The old one is ended after that.

- **`RESEND_API_KEY`:** create a new one in the Resend dashboard, put it in with `wrangler secret put`, try it, delete the old one. If the old one is deleted first, the form is answered with a 500 and the log shows `notification_failed`
- **`TURNSTILE_SECRET_KEY`:** changed in the settings of the form's widget in the Turnstile dashboard (Rotate Secret Key). The old one holds for two more hours, and the new one is put in in that time. If it is missed, no form can be sent, and the log shows `turnstile_secret_refused`

### The Queue of the Automatic Reply

The automatic reply is sent from the queue `artek-auto-replies` on Cloudflare Queues. The queue is made once, before the worker is deployed:

```bash
npx wrangler queues create artek-auto-replies --message-retention-period-secs 3600
```

- **What it holds:** the visitor's email address, the language of the form and the id of the reply. The rest of the form does not go into the queue
- **How long:** a message stays for at most one hour. The privacy notice of the site states this time: if one changes, so does the other. The time is a setting of the queue. The workflow writes it anew before every deploy, and ends where there is no queue. `wrangler deploy` on its own makes a queue that is not there, and that one keeps a message for four days
- **Tries:** when Resend is busy, down or slow, the reply is tried five more times. The waits between are 30 seconds, then 2, 5, 10 and 20 minutes. An address Resend refuses is not tried again
- **One email:** every try carries the same id (`Idempotency-Key`), and Resend sends no second email for the same id
- **Token:** the deploy token needs the permission to edit Queues at Cloudflare

### Static Configuration

**File:** `src/config.ts`

```typescript
export const CONFIG = {
  email: {
    fromAddress: 'contactform@notifications.artek.tc',
    fromNameContactForm: 'ARTEK Contact Form',
    fromNameAutoReply: 'ARTEK',
    subjectPrefix: '[ARTEK Contact]',
    devAutoReplyEmail: 'delivered+auto-reply@resend.dev',
    notificationTimeoutMs,                              // how long Resend may take over the notification, 10 seconds
    queueTimeoutMs,                                     // over putting the automatic reply into the queue, 5 seconds
    autoReplyTimeoutMs,                                 // over each try of the automatic reply, 20 seconds
    autoReplyWaits,                                     // between the tries, from 30 seconds to 20 minutes
  },
  cors: { allowedOrigins, devOrigins, maxAgeSeconds },  // origin allowlist
  turnstile: { expectedHostnames, timeoutMs },          // hostnames of the check
  validation: { maxRequestBodySize, name, email, ... }, // limits
  localization: { supportedLocales, defaultLocale },
} as const;
```

### Development Mode Features

For safe testing in development environment:

1. **Auto-Reply Redirect:** No emails are sent to real users, redirected to Resend test address. `wrangler dev` sets the queue up locally
2. **Local Origins:** `cors.devOrigins` are added to the origin allowlist
3. **Hostname Check:** Skipped, since Turnstile's test keys report no real hostname
4. **Test Emails:** Testing with `delivered@resend.dev` domain

```typescript
const to = isDevelopment
  ? CONFIG.email.devAutoReplyEmail  // Test address
  : data.email;                      // Real user email
```

Logs are structured JSON in both environments. A mail that could not be sent is logged as `notification_failed` or `auto_reply_failed`, with the name and the status Resend gives. One that ran out of time has the name `timeout`. An automatic reply that could not be put into the queue is logged as `auto_reply_not_queued`, one whose tries all failed as `auto_reply_given_up`. The worker's own log lines carry neither what the visitor wrote, nor their address, nor their IP. Cloudflare's request log keeps the request headers, the IP address among them, for 7 days.

---

## Development

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev        # wrangler dev, http://localhost:8788
npm run typecheck  # tsc, the source and the tests
npm test           # vitest
```

---

## Tests

The tests run inside the worker's own runtime, with Cloudflare's Vitest plugin (`@cloudflare/vitest-plugin`). No server is started, nothing goes to the network and no email is sent: Turnstile, Resend and the queue are answered by fakes in `test/harness.mts`, and a call to any other address fails the test. Each area has a file of its own (`test/*.mts`). `contract.mts` holds the contract of the form.

The `Test mail-worker` workflow (`.github/workflows/test-mail-worker.yml`) runs the typecheck, the bundle (`wrangler deploy --dry-run`) and the tests on every push.

---

## Deploy

A deploy is only asked for by hand, and only from this branch:

```bash
.github/scripts/deploy.sh
```

The script triggers the `Deploy mail-worker` workflow (`.github/workflows/deploy-mail-worker.yml`) on the `workers/mail-worker` branch. The workflow refuses a request from any other branch and runs `Test mail-worker`. When it passes, it writes the time of the queue on the `deploy-ec2` runner and publishes with `wrangler deploy`.

- **Repository secrets:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (Wrangler's credentials only, removed when the job ends)
- **Order:** the English automatic reply links to the English page of the site (`https://www.artek.tc/en`). The worker is not deployed before the site is in production with that page. The workflow asks for the page before the deploy. A 404, or a page that is not in English, ends it with an error. Any other answer is written as a warning and the deploy goes on, so the warnings are to be read
- **Going back:** `npx wrangler versions list` shows the versions and `npx wrangler rollback <version>` puts one back. The change is then reverted on the branch, or the next deploy brings it back
- **Runtime secrets:** live in Cloudflare, set with `wrangler secret put`, never in CI
- **Hostname:** the worker's hostname is attached in the Cloudflare dashboard; `wrangler.jsonc` carries no routes and a deploy leaves that binding alone

---

## Project Structure

```
workers/mail-worker (branch root)
├── .github/
│   ├── scripts/
│   │   └── deploy.sh
│   └── workflows/
│       ├── deploy-mail-worker.yml
│       └── test-mail-worker.yml
├── src/
│   ├── index.ts
│   ├── config.ts
│   ├── cors.ts
│   ├── mail.ts
│   ├── turnstile.ts
│   ├── types.ts
│   ├── templates.ts
│   ├── translations.ts
│   ├── html.d.ts
│   ├── templates/
│   │   ├── tr/
│   │   │   ├── contact-notification.html
│   │   │   └── auto-reply.html
│   │   └── en/
│   │       ├── contact-notification.html
│   │       └── auto-reply.html
│   ├── utils/
│   │   ├── body.ts
│   │   ├── logging.ts
│   │   └── response.ts
│   └── validation/
│       └── request.ts
├── test/
│   ├── harness.mts
│   ├── contract.mts
│   ├── ...           (a file for each area)
│   ├── env.d.ts
│   └── tsconfig.json
├── .dev.vars.example
├── .env.example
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

# Dewstream

A live streaming platform in the style of Twitch. Streamers broadcast from OBS, viewers watch and chat in real time, follow channels, pay for sponsorship plans and get notified on the site and in Telegram.

[![CI](https://github.com/newways-dev/dewstream/actions/workflows/ci.yml/badge.svg)](https://github.com/newways-dev/dewstream/actions/workflows/ci.yml)

**[Live demo](https://dewstream.katelagutin.com)** · [Use cases](#use-cases) · [Architecture](#architecture) · [Security](#security) · [My contribution](#origin-and-my-contribution) · [Run locally](#run-it-locally) · [Limitations](#known-limitations)

<p align="center">
  <img src="docs/screenshots/home.png" alt="Dewstream home page with recommended channels and categories" width="100%" />
</p>

> **Before you open the demo.** The API runs on a free plan and goes to sleep after 15 minutes without traffic, so the first page can take about a minute. To try the account features, sign up with a real address: the confirmation link arrives by email and is valid for 5 minutes. Payments run in Stripe test mode (card `4242 4242 4242 4242`, any future date and CVC). Never enter a real card.

## At a glance

| | |
| --- | --- |
| **What it is** | A full-stack web application: Next.js frontend, NestJS GraphQL API, PostgreSQL and Redis |
| **Real time** | Live video through LiveKit (RTMP or WHIP in, WebRTC out) and chat over GraphQL subscriptions |
| **Integrations** | LiveKit, Stripe, S3-compatible storage, SMTP email, a Telegram bot |
| **Accounts** | Cookie sessions in Redis, email confirmation, two-factor authentication, session management |
| **Quality** | 63 backend unit tests, type checks and production builds in GitHub Actions |
| **Delivery** | Deployed on a custom domain: Vercel, Render, Neon, Upstash, Resend, Cloudflare R2 |

### Where to look in the code

| If you want to see | Start here |
| --- | --- |
| How access to private data is enforced | [`owner-only.middleware.ts`](dewstream-backend/src/shared/middlewares/owner-only.middleware.ts) |
| Sign-in with a second factor | [`session.service.ts`](dewstream-backend/src/modules/auth/session/session.service.ts) and its [tests](dewstream-backend/src/modules/auth/session/session.service.spec.ts) |
| Signed events from external services | [`webhook.service.ts`](dewstream-backend/src/modules/webhook/webhook.service.ts) |
| Server-side authorization of chat messages | [`chat.service.ts`](dewstream-backend/src/modules/chat/chat.service.ts) and its [tests](dewstream-backend/src/modules/chat/chat.service.spec.ts) |
| Background jobs that survive delivery failures | [`cron.service.ts`](dewstream-backend/src/modules/cron/cron.service.ts) |
| The data model | [`schema.prisma`](dewstream-backend/prisma/schema.prisma) |
| The public API contract | [`schema.gql`](dewstream-backend/src/core/graphql/schema.gql) |

## Origin and my contribution

I built Dewstream while following the *Full-Stack Twitch* course by TeaCoder. **The product idea, the feature set and the base architecture come from that course.** The course is in Russian; this version has an English and German interface.

My own work started where the course ended: making the project current, correct and deployable.

**Modernisation.** Moved the stack from NestJS 10, Prisma 5 and React 18 to NestJS 12, Prisma 7, Apollo Server 5, Express 5, React 19 and Next.js 16. This meant rebuilding the Prisma layer around the driver adapter, replacing the upload library and adapting forms and generated GraphQL types.

**Defects found by testing and code review, then fixed:**

| Area | Problem | Fix |
| --- | --- | --- |
| Data exposure | Any visitor could query a user's email and password hash, and the schema also exposed two-factor secrets and stream keys | Secrets removed from the schema, private fields readable by their owner only |
| Two-factor authentication | It could be enabled, but sign-in never asked for the code | The code is verified before a session is created |
| Authorization | Users could edit other users' social links and delete their sponsorship plans | Ownership is part of every such query |
| Chat | Followers-only, sponsors-only and disabled chat were enforced by the interface only | The API enforces all three |
| Deactivation | A deactivated account could still sign in | Sign-in is refused |
| Account cleanup | The job could delete a freshly deactivated account instead of waiting seven days | Correct cutoff, daily schedule |
| Live updates | The client spoke a different WebSocket protocol than the server | Moved to `graphql-ws` |
| Sponsorships | The end date was computed from the day of the week | Thirty days after payment |
| Delivery failures | One failed email blocked sign-up retries or stopped a scheduled job | Failures are contained and tested |

**Also:** English translation and a German interface, a new visual identity, demo media with documented sources, unit tests, CI, reproducible local setup with Docker Compose, and the production deployment.

## Use cases

Every signed-in user owns a channel, so "streamer" is a role, not a separate account type.

| Visitor | Signed-in user | Streamer |
| --- | --- | --- |
| Browse streams and categories | Follow channels | Create stream keys |
| Search by title, channel or category | Chat during a live stream | Go live from OBS |
| Watch a channel | Sponsor a channel | Set chat rules |
| Create an account | Manage profile and security | Offer sponsorship plans |
| | Choose notifications | See followers, sponsors and payments |

### 1. Sign up and sign in

An account is unusable until the email address is confirmed. With two-factor authentication enabled, the password alone never creates a session.

```mermaid
sequenceDiagram
    actor U as User
    participant W as Web app
    participant A as API
    participant D as PostgreSQL
    participant M as Email
    participant R as Redis

    U->>W: Username, email, password
    W->>A: createUser
    A->>D: Save user with argon2 password hash
    A->>M: Confirmation link
    alt Email cannot be sent
        A->>D: Remove the new account
        A-->>W: Error, sign-up can be repeated
    end
    U->>W: Open the link
    W->>A: verifyAccount
    A->>R: Create session
    A-->>W: HttpOnly session cookie

    Note over U,R: Later sign-in
    U->>W: Login and password
    W->>A: loginUser
    alt Two-factor authentication is enabled
        A-->>W: Code required, no session yet
        U->>W: 6-digit code
        W->>A: loginUser with code
    end
    A->>R: Create session
```

- Wrong or missing codes, unconfirmed addresses and deactivated accounts do not get a session.
- Users can see their active sessions with device and approximate location, and end other sessions.

Code: [`account.service.ts`](dewstream-backend/src/modules/auth/account/account.service.ts), [`session.service.ts`](dewstream-backend/src/modules/auth/session/session.service.ts), [`totp.service.ts`](dewstream-backend/src/modules/auth/totp/totp.service.ts)

### 2. Go live

The streamer never talks to the video server through the application. The API creates the entry point, OBS sends the video to LiveKit, and **LiveKit tells the API what actually happened.** The "live" state therefore reflects the real broadcast, not a button in the interface.

```mermaid
sequenceDiagram
    actor S as Streamer
    participant A as API
    participant L as LiveKit
    participant O as OBS
    participant F as Followers
    actor V as Viewer

    S->>A: createIngress (RTMP or WHIP)
    A->>L: Replace the previous ingress
    L-->>A: Server URL and stream key
    A-->>S: Keys, visible to the owner only
    S->>O: Paste URL and key
    O->>L: Video and audio
    L->>A: Signed webhook ingress_started
    A->>A: Mark the channel as live
    A->>F: Site and Telegram notifications
    V->>A: generateStreamToken
    A-->>V: Token that cannot publish
    V->>L: Watch over WebRTC
    O->>L: Stop streaming
    L->>A: Signed webhook ingress_ended
    A->>A: Mark as offline, clear the chat
```

- RTMP input is transcoded into three quality layers; WHIP input is passed through.
- Webhooks are rejected unless their signature is valid. Events for unknown streams are ignored.

Code: [`ingress.service.ts`](dewstream-backend/src/modules/stream/ingress/ingress.service.ts), [`webhook.service.ts`](dewstream-backend/src/modules/webhook/webhook.service.ts)

### 3. Chat in real time

Messages are sent as GraphQL mutations and delivered to all viewers through a subscription. The interface disables the input when a user may not write, and **the API checks the same rules again.**

```mermaid
sequenceDiagram
    actor V as Viewer
    participant A as API
    participant D as PostgreSQL
    participant O as All viewers

    O->>A: Subscribe to chatMessageAdded
    V->>A: sendChatMessage
    A->>D: Load stream and chat rules
    alt A rule is not met
        A-->>V: Refused with a reason
    else Allowed
        A->>D: Store the message
        A-->>O: Publish over WebSocket
    end
```

| Rule | Applies to |
| --- | --- |
| The sender is signed in and the stream is live | Everyone |
| The chat is turned on | Everyone, including the owner |
| Followers-only mode: the sender follows the channel | Everyone except the owner |
| Sponsors-only mode: the sender sponsors the channel | Everyone except the owner |

Code: [`chat.resolver.ts`](dewstream-backend/src/modules/chat/chat.resolver.ts), [`chat.service.ts`](dewstream-backend/src/modules/chat/chat.service.ts)

### 4. Follow and stay informed

Following a channel drives the recommendations, the follower-only chat and the notifications.

| Event | Who is told |
| --- | --- |
| A followed channel goes live | Followers |
| New follower | Channel owner |
| New sponsor | Channel owner |
| Channel verified (10 followers) | Channel owner |
| Reminder to enable two-factor authentication | Confirmed accounts without it |

Each user switches site and Telegram notifications independently. Telegram is linked with a short-lived one-time token passed to the bot. If a Telegram message cannot be delivered, for example because the bot was blocked, the action on the site still succeeds.

Code: [`follow.service.ts`](dewstream-backend/src/modules/follow/follow.service.ts), [`notification.service.ts`](dewstream-backend/src/modules/notification/notification.service.ts), [`telegram.service.ts`](dewstream-backend/src/modules/libs/telegram/telegram.service.ts)

### 5. Sponsor a channel

Verified channels create monthly plans. The card is entered on Stripe's own checkout page, and **a payment counts only when Stripe confirms it** with a signed webhook. Returning to the success page proves nothing by itself.

```mermaid
sequenceDiagram
    actor V as Viewer
    participant A as API
    participant S as Stripe
    participant D as PostgreSQL
    actor C as Channel owner

    V->>A: makePayment(plan)
    A->>A: Not own channel, not already sponsoring
    A->>S: Create checkout session
    A->>D: Transaction PENDING
    A-->>V: Checkout URL
    V->>S: Pay on Stripe
    S->>A: Signed webhook
    alt Checkout completed
        A->>D: Sponsorship for 30 days, transaction SUCCESS
        A->>C: Site and Telegram notification
    else Expired or failed
        A->>D: Transaction EXPIRED or FAILED
    end
```

Renewals and cancellations are not processed yet, see [Known limitations](#known-limitations).

Code: [`transaction.service.ts`](dewstream-backend/src/modules/sponsorship/transaction/transaction.service.ts), [`plan.service.ts`](dewstream-backend/src/modules/sponsorship/plan/plan.service.ts)

### 6. Recover or close an account

Password recovery uses a link that is valid for 5 minutes. Closing an account needs the password and a confirmation code sent by email (and to Telegram, if linked).

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Unconfirmed: sign up
    Unconfirmed --> Active: email confirmed
    Active --> Deactivated: password and code
    Deactivated --> Deleted: after seven days
    Deleted --> [*]
```

A deactivated account cannot sign in. A daily job deletes it, together with its uploaded files, after seven days.

### Scheduled jobs

| Schedule | Job |
| --- | --- |
| Daily at 01:00 | Verify channels with at least 10 followers; delete notifications older than seven days |
| Daily at 03:00 | Delete accounts deactivated at least seven days ago |
| Every fourth day of the month | Remind confirmed accounts to enable two-factor authentication |

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/streams.png" alt="All streams" /></td>
    <td width="50%"><img src="docs/screenshots/categories.png" alt="Categories" /></td>
  </tr>
  <tr>
    <td align="center"><b>Streams</b></td>
    <td align="center"><b>Categories</b></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/login.png" alt="Sign-in page" /></td>
    <td width="50%" valign="middle">
      <b>Also in the interface:</b><br />
      streamer dashboard, channel page with player and chat,<br />
      profile and security settings, sponsorship plans,<br />
      English and German, light and dark themes, accent colours.
    </td>
  </tr>
  <tr>
    <td align="center"><b>Sign in</b></td>
    <td></td>
  </tr>
</table>

## Architecture

### System overview

```mermaid
flowchart LR
    subgraph Client
        WEB[Web app<br/>Next.js, Apollo Client]
        OBS[OBS]
    end

    subgraph API[NestJS API]
        GQL[GraphQL<br/>queries, mutations, subscriptions]
        HOOK[Webhook endpoints]
        JOBS[Scheduled jobs]
    end

    subgraph Data
        PG[(PostgreSQL)]
        REDIS[(Redis)]
        S3[(Object storage)]
    end

    subgraph External
        LK[LiveKit]
        STRIPE[Stripe]
        SMTP[Email]
        TG[Telegram]
    end

    WEB -->|HTTPS and WebSocket| GQL
    WEB <-->|WebRTC video| LK
    OBS -->|RTMP or WHIP| LK
    LK -->|signed events| HOOK
    STRIPE -->|signed events| HOOK
    GQL --> PG
    GQL -->|sessions| REDIS
    GQL -->|images| S3
    HOOK --> PG
    JOBS --> PG
    GQL --> LK
    GQL --> STRIPE
    GQL --> SMTP
    GQL <--> TG
```

### Backend modules

The API is split by domain. External services sit behind their own modules, so domain code does not depend on SDK setup.

```mermaid
flowchart TB
    ENTRY["Entry points: GraphQL resolvers, webhooks, scheduled jobs"]
    DOMAIN["Domain modules"]
    LIBS["libs: livekit, stripe, mail, storage, telegram"]
    CORE["core: configuration, prisma, redis"]
    ENTRY --> DOMAIN
    DOMAIN --> LIBS
    DOMAIN --> CORE
```

| Domain | Modules |
| --- | --- |
| Accounts and security | `auth`: account, session, totp, verification, password recovery, deactivation, profile |
| Streaming | `stream`, `ingress` |
| Community | `channel`, `category`, `follow`, `chat`, `notification` |
| Money | `sponsorship`: plan, subscription, transaction |
| Entry points besides GraphQL | `webhook`, `cron` |


### Data model

The main entities. Tokens, social links and notification settings are omitted for readability.

```mermaid
erDiagram
    USER ||--|| STREAM : owns
    CATEGORY ||--o{ STREAM : groups
    STREAM ||--o{ CHAT_MESSAGE : has
    USER ||--o{ CHAT_MESSAGE : writes
    USER ||--o{ FOLLOW : "follows and is followed"
    USER ||--o{ SPONSORSHIP_PLAN : offers
    SPONSORSHIP_PLAN ||--o{ SPONSORSHIP : "bought as"
    USER ||--o{ SPONSORSHIP : holds
    USER ||--o{ TRANSACTION : pays
    USER ||--o{ NOTIFICATION : receives
```

### Deployment

```mermaid
flowchart LR
    B[Browser] -->|dewstream.katelagutin.com| VERCEL[Vercel<br/>Next.js]
    B -->|api.dewstream.katelagutin.com| RENDER[Render<br/>NestJS API]
    VERCEL -->|server-side rendering| RENDER
    RENDER --> NEON[(Neon<br/>PostgreSQL)]
    RENDER --> UP[(Upstash<br/>Redis)]
    RENDER --> RESEND[Resend<br/>email]
    RENDER --> R2[(Cloudflare R2)]
    B -->|images| R2
    B -->|video| LIVEKIT[LiveKit Cloud]
```

Frontend and API share a parent domain, so the session cookie works for both. The backend service is described in [`render.yaml`](render.yaml); secret values are entered in the host's dashboard and are not stored in the repository.

### Design decisions

| Decision | Reason | Trade-off |
| --- | --- | --- |
| Server-side sessions in Redis instead of JWT | Sessions can be listed and revoked at once | Every authenticated request depends on Redis |
| Code-first GraphQL | One schema file is the contract; frontend types are generated from it | The generated schema file has to be committed |
| Field-level protection of private data | Covers every query that reaches a user or stream through relations | Each new sensitive field must be marked |
| Webhooks as the source of truth for video and payments | State follows what the external service actually did | Local development needs a public tunnel |
| LiveKit instead of an own media server | Ingest, transcoding and WebRTC delivery are solved problems | Plan limits, such as the number of ingresses |

## Security

| Topic | Implementation |
| --- | --- |
| Passwords | argon2 hashes |
| Sessions | `HttpOnly`, `SameSite=Lax` cookie, `Secure` in production, stored in Redis |
| Second factor | TOTP with QR code, checked before a session exists |
| Authorization | Guard for signed-in operations, ownership checks in services |
| Private data | Password hash and TOTP secret are not in the schema; email, Telegram ID and stream keys are returned to their owner only |
| Input and uploads | DTO validation; images limited by type and 10 MB, then re-encoded with `sharp` |
| Webhooks | LiveKit and Stripe signatures are verified |
| Browser access | CORS restricted to the frontend origin |
| Demo data | Random passwords outside a local database; the seed refuses to wipe a hosted database that has users |

What is still missing is listed under [Known limitations](#known-limitations).

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Apollo Client, GraphQL Codegen, `graphql-ws`, Tailwind CSS 4, shadcn/ui, Radix, React Hook Form, Zod, Zustand, next-intl, LiveKit components |
| Backend | NestJS 12, Apollo Server 5, GraphQL, Prisma 7, `argon2`, `otpauth`, `express-session`, `@nestjs/schedule`, `sharp`, React Email |
| Data | PostgreSQL, Redis, S3-compatible object storage |
| Services | LiveKit, Stripe, SMTP, Telegram (Telegraf) |
| Quality and delivery | Vitest, GitHub Actions, Docker Compose, Vercel, Render |

## Tests and CI

```bash
cd dewstream-backend && npm test
```

63 unit tests focus on behaviour that is expensive to get wrong:

| Group | What is covered |
| --- | --- |
| Access control | Private fields, ownership of links and plans, chat rules, webhook signatures |
| Accounts | Two-factor sign-in, deactivated accounts, sign-up when email fails |
| Jobs and integrations | Account cleanup, channel verification, Telegram bot and launcher, storage keys |
| Utilities | Tokens, session lifetime and boolean parsing, file validation, demo data |

GitHub Actions type-checks and builds both applications and runs the tests on every push and pull request.

## Run it locally

You need Node.js 22 or newer and Docker. Video, payments and uploads need free accounts for LiveKit Cloud, Stripe (test mode) and an S3-compatible bucket such as Cloudflare R2. Email needs no account locally: Docker Compose starts **Mailpit** with an inbox at `http://localhost:8025`. The Telegram bot is optional.

**Backend**

```bash
cd dewstream-backend
cp .env.example .env          # fill in the values
docker compose up -d          # PostgreSQL, Redis, Mailpit
npm install                   # also generates the Prisma client
npm run db:push               # create the tables
npm run db:seed               # demo users, categories and streams
npm run start:dev             # http://localhost:4000/graphql
```

**Frontend**

```bash
cd dewstream-frontend
cp .env.example .env.local    # fill in the values
npm install
npm run dev                   # http://localhost:3000
```

- With a local database every seeded user has the password `12345678`, for example `duskrunner`. With any other database the password is random unless `SEED_PASSWORD` is set.
- The seed refers to images in `media/`. Upload that folder's contents to your bucket. Photo sources are listed in [`media/CREDITS.md`](media/CREDITS.md).
- Webhooks live at `POST /webhook/livekit` and `POST /webhook/stripe`. Locally, expose them through a tunnel or the Stripe CLI.
- `npm run dev` and `npm run build` generate GraphQL types from the committed schema file, so the frontend builds without a running backend.

## Project structure

```
dewstream/
├── dewstream-backend/
│   ├── prisma/             # data model
│   └── src/
│       ├── core/           # configuration, GraphQL, Prisma, Redis
│       ├── modules/        # domain modules, webhooks, jobs, service adapters
│       └── shared/         # guards, decorators, middlewares, pipes, utilities
├── dewstream-frontend/
│   └── src/
│       ├── app/            # routes
│       ├── components/     # features and UI
│       ├── graphql/        # operations and generated hooks
│       └── libs/ store/ hooks/ schemas/
├── media/                  # demo images
└── render.yaml             # backend service definition
```

## Known limitations

**Product**
- Stripe renewals and cancellations are not processed. A sponsorship is granted at the first payment, and sponsor access is not withdrawn when its end date passes.
- A repeated delivery of the same Stripe event is not detected.
- Demo channels have no avatar images.

**Security**
- There is no rate limiting on sign-in, sign-up or recovery.
- Password recovery reveals whether an address is registered.
- The viewer's identity in a video token comes from the client. Such a token cannot publish video, but the display identity is not verified.
- GraphQL introspection is enabled in production.

**Scaling and operations**
- Chat uses an in-memory publish and subscribe, so it works with a single API instance. Several instances would need a Redis-backed one.
- The demo runs on free plans: the API sleeps when idle, scheduled jobs do not run while it sleeps, and LiveKit limits how many channels can hold stream keys at the same time.
- There are no end-to-end or interface tests.

# Dewstream

A live streaming platform in the style of Twitch: channels, live video, real-time chat, followers, sponsorship plans with payments, notifications and account security (sessions, two-factor authentication).

> **About this project.** I built Dewstream while following the *Full-Stack Twitch* course by TeaCoder, so the architecture and the feature set come from the course. What I did on top of it is listed in [What I changed](#what-i-changed-beyond-the-course). The course material is in Russian; this version is in English (the interface also comes in German).

## Features

| Area | What it does |
| --- | --- |
| **Accounts** | Sign-up with email verification, login, password recovery, account deactivation with a seven-day grace period |
| **Security** | Time-based two-factor authentication (TOTP with QR code), list of active sessions with device and location, revoking sessions |
| **Channels** | Public channel page, profile with avatar and drag-and-drop ordered social links, about section |
| **Live streaming** | Stream key and RTMP ingress created through LiveKit, stream info and thumbnail, live player, live status updated by webhooks |
| **Chat** | Real-time chat over GraphQL subscriptions, followers-only and sponsors-only modes |
| **Community** | Follow and unfollow, followers list, recommended channels, categories, search |
| **Sponsorship** | Channel owners create plans; viewers pay with Stripe; sponsors and transactions dashboards |
| **Notifications** | In the site and through a Telegram bot, configurable per user |
| **Interface** | English and German, dark and light themes with a colour switcher, responsive layout, `robots.txt`, `sitemap.xml` and web manifest |

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/home.png" alt="Home page with recommended channels and categories" /></td>
    <td><img src="docs/screenshots/streams.png" alt="All streams" /></td>
  </tr>
  <tr>
    <td align="center"><b>Home</b>: recommended channels and categories</td>
    <td align="center"><b>Streams</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/categories.png" alt="Categories" /></td>
    <td><img src="docs/screenshots/login.png" alt="Login page" /></td>
  </tr>
  <tr>
    <td align="center"><b>Categories</b></td>
    <td align="center"><b>Login</b></td>
  </tr>
</table>

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        FE[Next.js app<br/>Apollo Client + graphql-ws]
        OBS[OBS / streaming software]
    end

    subgraph Backend[NestJS backend]
        API[GraphQL API<br/>queries, mutations, subscriptions]
        WH[Webhooks<br/>LiveKit and Stripe]
        CRON[Scheduled jobs]
    end

    FE -- GraphQL / WebSocket --> API
    OBS -- RTMP --> LK[LiveKit]
    FE -- WebRTC --> LK
    LK -- ingress events --> WH
    STR[Stripe] -- payment events --> WH
    API --> PG[(PostgreSQL<br/>Prisma)]
    API --> RD[(Redis<br/>sessions)]
    API --> S3[(S3-compatible storage<br/>avatars, thumbnails)]
    API --> MAIL[SMTP]
    API --> TG[Telegram bot]
    CRON --> PG
```

## Tech stack

**Backend** (`dewstream-backend`): NestJS 12, GraphQL (Apollo Server 5, code-first schema), Prisma 7 with the PostgreSQL driver adapter, Redis sessions (`express-session` and `connect-redis`), argon2, TOTP (`otpauth`), LiveKit server SDK, Stripe, Telegraf, React Email, S3 client with `sharp`, `@nestjs/schedule`, Vitest.

**Frontend** (`dewstream-frontend`): Next.js 16 (App Router), React 19, TypeScript, Apollo Client with GraphQL Codegen, `graphql-ws`, Tailwind CSS 4 with shadcn/ui and Radix, React Hook Form with Zod, Zustand, next-intl, LiveKit components.

## What I changed beyond the course

- **Moved the whole stack to current versions** (the course uses NestJS 10, Prisma 5 and React 18): NestJS 12, Prisma 7, Apollo Server 5, GraphQL 17, Express 5, React 19, Next.js 16, Stripe SDK 22, ioredis 6. That meant rewriting the Prisma service around the driver adapter and the generated client, replacing `graphql-upload` with `graphql-upload-ts`, and fixing the typing changes in forms and generated GraphQL code.
- **Translated the product to English**: errors, emails, Telegram messages, seed data and the interface, and added a German interface.
- **Hardened the code**: the LiveKit webhook no longer crashes when it receives an event for a stream that does not exist, the session lookup handles missing session data, and an invalid Telegram token no longer crashes the whole API (the library launches the bot without handling the error).
- **Fixed a hydration warning** on every page by restoring `suppressHydrationWarning` on the `<html>` tag that `next-themes` modifies.
- **Fixed a data-loss bug in the account cleanup job.** The scheduled job meant to delete accounts seven days after deactivation ran every ten seconds and computed its cutoff with `setDate(getSeconds() - 10)`, which put the cutoff up to two weeks in the future, so a freshly deactivated account could be deleted at the next run. It now runs once a day with a real seven-day cutoff, and a test covers it.
- **Made the repository reproducible**: `.env.example` files for both apps, one package manager (npm) with consistent lockfiles, a `docker-compose.yml` that actually names the database, GraphQL types generated from the schema file instead of a running server (and without duplicated declarations), media files compressed from 36 MB to 3 MB, and a CI workflow that type-checks, builds and tests both apps.

## Run it locally

You need Node.js 22 or newer and Docker. Streaming and payments also need free accounts for **LiveKit Cloud**, **Stripe** (test mode keys) and an **S3-compatible bucket** such as Cloudflare R2. Email needs no account locally: `docker compose` starts **Mailpit**, a mail catcher whose inbox is at http://localhost:8025 (production needs a real SMTP provider). A Telegram bot token is optional.

**Backend**

```bash
cd dewstream-backend
cp .env.example .env          # fill in the values
docker compose up -d          # PostgreSQL, Redis and Mailpit (inbox: http://localhost:8025)
npm install                   # also generates the Prisma client
npm run db:push               # create the tables
npm run db:seed               # demo users, categories and streams
npm run start:dev             # http://localhost:4000/graphql
```

The seed refers to the thumbnails in the `media/` folder (stream photo sources are listed in [`media/CREDITS.md`](media/CREDITS.md)). Upload its contents to your bucket so the images resolve. With a local database every seeded user has the password `12345678`, for example `duskrunner`. With any other database the password is random unless `SEED_PASSWORD` is set, and the seed refuses to run if that database already has users.

The Telegram bot is optional: with a missing or invalid `TELEGRAM_BOT_TOKEN` the API logs a warning and runs without Telegram notifications and login. LiveKit, Stripe, SMTP and storage are only called when you use the matching feature (live video, payments, emails, uploads).

Webhooks live at `POST /webhook/livekit` and `POST /webhook/stripe`. For local development use a tunnel (or the Stripe CLI) and register those addresses in LiveKit and Stripe.

**Frontend**

```bash
cd dewstream-frontend
cp .env.example .env.local    # fill in the values
npm install
npm run dev                   # http://localhost:3000
```

`npm run dev` and `npm run build` first generate the GraphQL types from `dewstream-backend/src/core/graphql/schema.gql`, so the backend does not have to be running for a build.

## Project structure

```
dewstream/
├── dewstream-backend/
│   ├── prisma/                 # schema and migrations
│   └── src/
│       ├── core/               # config, GraphQL, Prisma, Redis
│       ├── modules/            # auth, channel, chat, follow, notification,
│       │                       # sponsorship, stream, category, webhook, cron, libs
│       └── shared/             # decorators, guards, pipes, utilities
├── dewstream-frontend/
│   └── src/
│       ├── app/                # routes
│       ├── components/         # features and UI
│       ├── graphql/            # operations and generated hooks
│       └── libs/ store/ ...
└── media/                      # seed thumbnails
```

## Tests and CI

```bash
cd dewstream-backend && npm test       # unit tests
cd dewstream-backend && npx tsc --noEmit
cd dewstream-frontend && npx next typegen && npx tsc --noEmit
cd dewstream-frontend && npm run build
```

The backend has 48 unit tests covering the utilities (session lifetime parsing, boolean parsing, file validation), token generation against a mocked database, sign-in with two-factor authentication and deactivated accounts, sign-up when the email cannot be sent, the account cleanup job, the Telegram bot and its launcher, ownership checks, channel verification, file storage keys, demo account passwords and the stream thumbnails. GitHub Actions runs the type checks, both builds and the tests on every push and pull request.

## Known limitations

- There are no end-to-end tests yet, and the UI has no automated tests.
- It is not deployed. A real deployment needs the frontend and the backend on the same parent domain, because the session cookie is shared between them.
- Set `NODE_ENV=production` when deploying: in development the GraphQL errors include stack traces.

# Postgres O'Clock

`SELECT * FROM crowd;`

**I turned Postgres into the clock for a room full of phones.**

Every phone in the room opens a link and becomes one pixel of a light show. There's no app, just a QR code. Underneath it's a distributed clock: each phone syncs to Postgres like NTP, so one database row can schedule a moment for the whole room. The light show is how you see the clock working. If the room moves as one, the phones agree on "now".

Built in 90 minutes at **Supabase Builder Day Toronto**, 10 December 2026.

Live: [postgres-oclock.vercel.app](https://postgres-oclock.vercel.app)

## The problem

To act as one screen, every phone has to change at the same instant. Two things fight that:

- Every phone's clock is off by a different amount, often by hundreds of milliseconds.
- The network delivers the same message to one phone in 20 ms and another in 300 ms.

People notice two lights out of step at about 20–30 ms, so shouting "go now" to every phone can't work.

## How it works

Each Supabase piece does a job it wasn't built for:

| Role | Supabase piece | How |
| --- | --- | --- |
| **The clock** | Postgres `now_ms()` using `clock_timestamp()` | Each phone samples it 12 times straight through PostgREST and keeps the fastest round trip: offset = server − (t0 + t1) / 2, error ≤ round trip / 2 (Cristian's algorithm, the core of NTP). It re-syncs every 20 s. |
| **The conductor** | One row in `shows`, a trigger, and Realtime Broadcast | The stage calls `play()`, which inserts one row with a start time at least 1.5 s in the future. A trigger `realtime.send()`s it on the private channel `room:stage`: one message per show, none while it plays. |
| **The players** | The phones | `render(show, seat, time)` is a pure function. Each phone computes its own colour from its zone and the shared Postgres time, so no colours are ever sent. Late joiners slot straight in. |
| **The sequencer** | `pg_cron` | `autoplay_tick()` runs every minute inside the database and plays a set (Wave → Sync proof → Ripple → Spell it → Countdown) every few minutes. It steps aside for 90 s whenever the stage plays something by hand. |
| **The lock** | Row Level Security | Phones can only listen: there's a select policy on `realtime.messages` and no insert policy. The `shows` table has no client policies at all. Only the stage key, stored as a SHA-256 hash in a private schema, can start a show. |

```mermaid
flowchart LR
  subgraph Laptop
    S["/stage"]
    P["/room projector"]
  end
  subgraph Supabase
    K["now_ms(): the clock"]
    F["play(): checks stage key"]
    T[("shows: one row per show")]
    G["trigger: realtime.send"]
    C["pg_cron: autoplay_tick()"]
    H[("pixels: check-ins + clock stats")]
  end
  subgraph Phones
    X["phone, zone 1"]
    Y["phone, zone 21"]
  end
  S -->|press a show| F --> T
  C --> T
  T --> G -->|"one broadcast, starts ≥ 1.5 s ahead"| X & Y
  X <-.->|clock sync| K
  Y <-.-> K
  X -.->|every 30 s| H -.-> P
```

**Why schedule ahead:** messages arrive at different times, so every show starts in the future. Arrival time stops mattering as long as the message is early, which is why mobile data works as well as venue Wi-Fi.

## The shows, and what each one proves

| Show | What it proves |
| --- | --- |
| **Sync proof** | The clock itself. Every phone shows Postgres time as seconds.hundredths and ticks once a second together. The projector shows BEFORE (how far apart the phones' own clocks were) and AFTER (how closely they agree now). |
| **Wave** | Position plus time: a band crosses the room smoothly only if every phone agrees. |
| **Ripple** | Rings spread out from one zone, measured in seats. |
| **Spell it** | Ordering across zones. The room spells `SUPABASE` or `SELECT * FROM crowd;`, letter by letter, mirrored so it reads from the stage, while the projector lands each letter at the same instant. |
| **Countdown** | A simultaneous start: 10 … 1, then the whole room glows on the same frame. |
| **Pulse** | One breath a second. Flash-safe: never more than one flash a second, always a fade. |

## Screens

- `/`: pick your zone (the room is 3 rows × 7 zones)
- `/t/[n]`: the phone, as pixel *n*
- `/room`: the projector, with the join QR, pixels live, a floor map lit by the same `render()` the phones run, and a live "how it works" strip
- `/stage`: the laptop console, with show buttons, lead time and the autoplay toggle (needs the stage key)
- `/host`: create your own room (see below)

## Host your own room

Open `/host`, name your room, and you get two things:

- a **room code** for the crowd. Phones join at `/r/CODE`, and the projector at `/r/CODE/room` shows it as a QR code.
- a **stage key** for you, shown once. Postgres keeps only its SHA-256 hash, and `room_play()` checks it before a show can start.

Each room gets its own private Realtime channel (`room:CODE`), its own catch-up, heartbeat counts and projector stats, and its own autoplay. One Cron job walks every room that has autoplay on. RLS still lets phones only listen.

## Numbers

From the first build of the same design, measured during rehearsal:

| | |
| --- | --- |
| Clock sync, two real devices | ±24 ms |
| Clock sync, phone on mobile data | ±37 ms |
| Show delivery from the cloud | about 50 ms (shows start 1.5 s ahead) |
| Load test, 120 and 180 phones, a full set | every phone got every show in 0.1–0.2 s |
| Messages per show / while it plays | 1 / 0 |

During the event, the live numbers are on the projector: clock agreement (median and p95 across connected phones), shows played, and the time until the next Cron set.

## Lessons baked into the code

- `now()` is frozen for the whole transaction, so the clock uses `clock_timestamp()`.
- Timing through the client library adds jitter, so sampling is a bare `fetch` to `/rest/v1/rpc/now_ms`, and local time is `performance.timeOrigin + performance.now()`, never `Date.now()`.
- Free-plan Realtime allows 100 messages/s and Presence only 20/s, so the design uses one message per show, no Presence, and counts phones with a heartbeat table.
- Phones stay open all night, so open pages notice a newer deploy and reload themselves between shows.

## Run it

```bash
npm install
cp .env.example .env.local   # Supabase URL + publishable key, NEXT_PUBLIC_SITE_URL
npx supabase link --project-ref <ref>
npx supabase db push
npx supabase db query --remote "select private.set_stage_key('<your stage key>')"
npm run dev
```

`npm run deploy` deploys to Vercel and points the public address (the one printed on the QR sheets) at the new deployment.

## Stack

Next.js 16 on Vercel · Supabase (Postgres, Realtime Broadcast, pg_cron, RLS) · no other services.

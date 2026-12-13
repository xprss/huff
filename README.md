# HexaQuot

[![HexaQuot](https://badge.uptimerobot.com/psp/81d412892708198da09e6dbba531e0b0.svg?style=logo&theme=dark)](https://stats.uptimerobot.com/j4fkFkoZ6h?utm_source=status_badge&utm_medium=referral)

Daily Italian word puzzle built with React, TypeScript, and a Java Quarkus backend.

## Hexaeco

Open `/#/hexaeco` for the daily movement puzzle. Move the circle with the arrow
buttons or arrow keys; the diamond repeats each command two turns later.
`Aspetta` (Space) holds the circle while the echo continues. Walls and edges
stop only the affected light and still consume the command. Both lights must
occupy their matching goals at the end of the same turn. Undo (Backspace or Z)
and restart are free; there is no timer or attempt limit.

The version 1 catalogue contains 32 connected boards, each with a shortest
solution of 10–14 commands. Rotations and reflections provide 256 daily layouts
before the sequence repeats. The server selects the board using the existing
`GAME_TIMEZONE`. Keep the version 1 catalogue and its ordering immutable, since
stored solutions depend on them; future catalogues need a new rules version.

Drafts are saved locally by stable account ID, puzzle date and rules version.
The authenticated `/api/me` user object now includes that ID. Only verified
completions are stored on the server; reloading an unfinished puzzle on another
device does not transfer its draft. Completion updates the daily progress,
personal/public statistics and both Hexaeco and overall leaderboards. Like the
other non-word puzzles, a completion contributes one win to aggregate statistics.

- `GET /api/hexaeco/today`: date, rules version, board and saved completion.
- `POST /api/hexaeco/today/submissions`: `requestId`, `puzzleDate`,
  `rulesVersion` and `moves` (`UP`, `RIGHT`, `DOWN`, `LEFT`, `WAIT`). The server
  replays the sequence and atomically records at most one completion per user
  and date. Stale uncompleted puzzles return 409; completed submissions replay
  the saved result, including retries after midnight.
- `GET /api/hexaeco/stats` and `GET /api/hexaeco/leaderboards` expose the
  completion count, streaks and rankings. The shared leaderboard also accepts
  `?game=hexaeco`.

Flyway migration `V19__add_hexaeco.sql` creates the completion table. Deploy the
frontend and backend together through the existing delivery workflow; no new
environment variables or push campaign are required.

Run `npm test` in `frontend` for the movement/draft tests and `mvn test` in
`backend` for rules, all 256 layouts, persistence, concurrency and API tests.
Both engines use the same golden examples in
`backend/src/test/resources/hexaeco-cases.json`. Automated checks establish
solvability; the planned five-person playtest is still needed to validate the
3–5 minute target and unaided tutorial comprehension before launch.

## Hexatrap

Hexatrap is a daily knights-and-knaves investigation: one character always
tells the truth, the other always lies, and the player interrogates them and
examines clues against a 60-minute budget before a single verdict on the liar
and the key facts. Every night `hexatrapAuthorAgent` (Mastra,
`openai/gpt-6-luna`) writes the next day's case; the backend validates it
exhaustively, has `hexatrapAuditorAgent` back-translate every sentence to check
it says exactly what its formula says, and sends specific feedback until a case
passes. Players never interact with the AI. Hexatrap is currently disabled:
it is hidden to everyone and no case is generated unless `HEXATRAP_PREVIEW=true`
(admin-only preview) or `HEXATRAP_ENABLED=true` (public). Rules, the case language, validation,
generation, API and configuration are in [docs/hexatrap.md](docs/hexatrap.md).

## Word explanations

When a Hexaword or Hexastar game ends, the page shows a short explanation of
the day's word under the solution. It is written by `wordExplanationAgent`
(Mastra, `openai/gpt-6-luna`) the first time a game of that word ends, stored in
`word_explanations` (Flyway `V24__word_explanations.sql`, keyed by word, so the
two games share it when they land on the same word) and reused for every other
player; the agent is never called twice for the same word.

- `GET /api/hexaword/today/explanation` and `GET /api/hexastar/today/explanation`
  return `{ status, explanation }` once the player's game is over (409 before).
  `status` is `READY`, `PENDING` while the agent is writing it (the client polls
  every 2 s) or `UNAVAILABLE` when the agent is not configured or failed; a
  failed word is retried at most once a minute.
- The backend calls the internal `POST /internal/words/explanation` route of
  the agents service with the existing `GAME_STATS_AGENT_URL` and
  `GAME_STATS_AGENT_TOKEN`; no new environment variables are needed.

## Local Development

Backend:

```bash
cd backend
mvn quarkus:dev
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

The frontend uses the Vite proxy to reach Quarkus on `localhost:8080`.
During local development Vite reads the base SemVer from the repository's
`VERSION` file. `VERSION` is the only versioned source and must contain exactly
`MAJOR.MINOR.PATCH` without a `v` prefix, leading zeroes, or extra text.

To build and run the complete Docker image locally with PostgreSQL:

```bash
scripts/run-docker-local.sh
```

The application is available at `http://localhost:8080`. Press Ctrl-C to stop
the application container; the local PostgreSQL container and its named volume
are retained for the next run. Use `--no-build` to reuse the existing image.

Alternatively, with Docker Compose:

```bash
docker compose -f docker-compose.local.yml --profile stats up --build
```

It reads `.env`, starts PostgreSQL (exposed on `127.0.0.1:5433`) and the app on
`http://localhost:8080`; the `stats` profile also creates the read-only role for the
statistics agent once migrations have run (omit it if `POSTGRES_MCP_PASSWORD` is not
set). `docker compose -f docker-compose.local.yml down -v` resets the database.

The `frontend` service runs the Vite dev server on `http://localhost:5173` with hot
reload on `frontend/`, proxying `/api`, `/q` and `/auth` to the app container. Use it
for frontend work; the app on port 8080 still serves the build baked into the image.
If file changes are not picked up, set `LOCAL_VITE_WATCH_POLLING=true`.

## Configuration

The Quarkus development profile runs anonymously by default for local work. Docker local,
staging, and production builds use the OIDC configuration in `.env` and require:

```bash
AUTH_ENABLED=true
GOOGLE_CLIENT_ID=...
```

`scripts/run-docker-local.sh` loads `.env` before building the image, so the
Google client ID is also embedded in the frontend build. It keeps cookies
non-secure for `http://localhost`; set `LOCAL_AUTH_ENABLED=false` only when an
anonymous local run is intentional.

Quarkus OIDC runs in `service` mode. At the first access, every `/api/*`
endpoint accepts a token issued by the configured OIDC provider:

```text
Authorization: Bearer <token>
```

Quarkus validates the token before the request reaches the API and creates an
application session backed by the database. Its opaque identifier is stored in
a persistent, `HttpOnly`, `Secure`, `SameSite=Lax` cookie, so closing and
reopening the browser does not require another login. The session is revoked
when the user selects logout (and expires after 30 days). The Google access
token remains in `sessionStorage` and is used only to establish the session.
Quarkus validates this opaque Google token through Google UserInfo. Configure
the Google client as a **Web application** and add each site origin to its Authorized JavaScript
origins. For `npm run dev`, configure the
same public value as `VITE_GOOGLE_CLIENT_ID` in `frontend/.env.local`; the
Docker deployment scripts pass `GOOGLE_CLIENT_ID` to the frontend build.

The production and staging deployment scripts refuse to start when authentication
or OIDC configuration is missing. Every `/api/*` call requires a verified Bearer
identity at the server boundary and is never downgraded to an anonymous player.

Push notifications use standard Web Push with VAPID keys. Generate a stable key pair and put it in `.env` before deploying:

```bash
node scripts/generate-vapid-keys.mjs
```

```bash
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:notifications@hexaquot.it
PUSH_NEW_GAME_CRON=0 2 0 * * ?
PUSH_DAILY_REMINDER_CRON=0 0 23 * * ?
PUSH_WEEKLY_AWARDS_REMINDER_CRON=0 10 20 ? * MON
LEADERBOARD_WEEKLY_AWARDS_CRON=0 5 0 ? * MON
GAME_STATS_DAILY_SUMMARY_CRON=0 0 0 * * ?
```

The crons run in `GAME_TIMEZONE`. `PUSH_NEW_GAME_CRON` sends one notification per subscribed browser for each new daily puzzle. `PUSH_DAILY_REMINDER_CRON` reminds subscribed browsers whose user has not submitted any guess for the current puzzle date. `PUSH_WEEKLY_AWARDS_REMINDER_CRON` sends every Monday at 20:10 a reminder that the previous week has ended; tapping it opens the user's profile to view the updated medals. `GAME_STATS_DAILY_SUMMARY_CRON` generates an AI summary of the previous day's games and new registrations at midnight. Admins can read the latest 30 summaries or generate/refresh the previous day's report on demand in the Riepilogo giornaliero section of hexAI.

No notification is hardcoded into a release: besides the recurring crons above, push and in-app notifications are sent only from the admin alerts panel (scheduled alerts).

The word list is stored in `backend/src/main/resources/words/it-words.json`; every entry must be 6 letters long.

## CI/CD and deployment

Increment the base version with `scripts/bump-version.sh`: `MAJOR` for
incompatible changes, `MINOR` for backwards-compatible features, and `PATCH`
for backwards-compatible fixes. With no arguments it increments `PATCH` by
one; `--minor` and `--major` select the other components, and an optional
positive integer sets the increment. Each invocation commits only `VERSION`
with a message such as `bump patch 3.2.2`. Pull requests and non-`master` pushes only run
tests. A successful `master` build, or a manual **Delivery** workflow run,
creates a full version such as
`3.2.1+gha.184.a1b2c3d`, publishes `linux/amd64` to Docker Hub as immutable
`sha-<full-commit>` plus the informational `staging` tag, and triggers Jenkins.
To deploy a branch to staging before it is merged, open **Actions → Delivery →
Run workflow** and select the branch in **Use workflow from**. The tests, image,
and Jenkins deployment all use the selected branch's commit.

Jenkins always deploys `namespace/repository@sha256:digest`; no deployment uses
`latest` or the movable tag. Each published image is deployed to staging.
Production is manual and can promote only the artifact from the latest
successful staging job, preserving the exact full SemVer and digest. See
`jenkins/README.md` for installation, permissions, jobs, approvals, and smoke
tests. The old `release` branch and webhook deployment are not part of this
flow.

The low-level deploy commands are reserved for Jenkins and require all immutable
identity values:

```bash
ENV_FILE=/etc/huff/staging.env scripts/redeploy-huff-staging.sh \
  --image-ref namespace/repository@sha256:DIGEST \
  --app-version 3.2.1+gha.184.a1b2c3d \
  --git-commit FULL_COMMIT_SHA
```

They validate image labels, run readiness checks at `/q/health/ready`, and never
modify `VERSION`, `frontend/src/version.ts`, or the checkout.

## Quarkus Logs

```bash
scripts/logs-huff.sh
```

Use `TAIL_LINES=500 scripts/logs-huff.sh` to change how many existing log lines are shown before following new output.
Console colors are forced on, including when the output is read through Docker,
so `INFO`, `WARN`, `ERROR` and stack traces remain visually distinct.

Every `/api/*` call produces an `API_REQUEST_STARTED` and an
`API_REQUEST_COMPLETED` entry. Match the two with `requestId`; the completion
entry includes HTTP status, outcome, elapsed time and response length. API logs
include only safe diagnostic metadata (method, path, query parameter names,
content metadata, forwarded client IP, origin and user agent): never cookies,
authorization headers, request bodies or query values. The request identifier
is used only to correlate the two container-log entries.

## Database

The backend uses Hibernate ORM/Panache with PostgreSQL. The live database runs in the `POSTGRES_CONTAINER_NAME` container and persists data in `POSTGRES_DATA_DIR`.

### hexAI admin

L'area admin include **hexAI**, una chat Mastra privata che risponde su conteggi, andamenti e classifiche dei giochi. Gli amministratori possono taggare fino a 10 utenti digitando `@`, selezionare uno o più giochi con `#` e impostare un giorno o un intervallo con i comandi `/startdate` e `/enddate`. Le chat sono navigabili, resumabili ed eliminabili; le risposte supportano Markdown. La ricerca utenti mostra solo nickname e nome visualizzato. Le API verificano la sessione e il ruolo admin.

Mastra gira nello stesso container applicativo, ascolta solo su `127.0.0.1` e non pubblica una porta Docker. Il backend lo raggiunge con `GAME_STATS_AGENT_TOKEN`. PostgreSQL è interrogato tramite `@microsoft/postgres-mcp` usando un ruolo dedicato con `SELECT` limitato alle colonne statistiche e ai nickname. Il container applicativo riceve `OPENAI_API_KEY`, `GAME_STATS_AGENT_TOKEN` e `POSTGRES_MCP_PASSWORD` dal file ambiente runtime; usare valori separati e segreti. Gli esempi `.env.example` e `.env.staging.example` indicano la configurazione richiesta.

`scripts/deploy-image.sh` e `scripts/run-docker-local.sh` creano il ruolo PostgreSQL read-only dopo le migrazioni. Le chat admin sono persistite in `${DATA_DIR}/agents` nei deploy Docker.

Le foto profilo caricate dagli utenti sono file su disco in `${DATA_DIR}/avatars` (montata in `/app/data/avatars`; in locale `data/local-avatars`). Non sono nel database: il backup di PostgreSQL non le include, quindi va salvata anche questa cartella.

Useful commands:

```bash
scripts/db-huff.sh path
scripts/db-huff.sh tables
scripts/db-huff.sh schema
scripts/db-huff.sh query "SELECT * FROM users;"
scripts/db-huff.sh backup
scripts/db-huff.sh dump data/huff-hexaquot.sql
scripts/delete-player-huff.sh --email player@example.com
```

Production backups can be scheduled with the included systemd timer. It runs
`scripts/db-huff.sh backup` every day at 03:00 UTC and removes
`data/backups/huff-hexaquot-*.sql` files older than 30 days:

```bash
sudo install -m 0644 systemd/huff-db-backup.service /etc/systemd/system/huff-db-backup.service
sudo install -m 0644 systemd/huff-db-backup.timer /etc/systemd/system/huff-db-backup.timer
sudo systemctl daemon-reload
sudo systemctl enable --now huff-db-backup.timer
systemctl list-timers --all huff-db-backup.timer
```

To run one backup immediately:

```bash
sudo systemctl start huff-db-backup.service
```

To seed three consecutive completed games for every player, run:

```bash
scripts/seed-star-streak-huff.sh
```

The script inserts completed games for yesterday through three days ago for all
players.

To make every staging user able to use a star from the frontend, run:

```bash
scripts/grant-staging-stars-huff.sh
```

The script can be run again after testing to restore consumed stars.

Database schema changes are managed by Flyway. Versioned SQL migrations live in
`backend/src/main/resources/db/migration` and run automatically before the
application starts. Hibernate validates the migrated schema instead of changing
it at runtime.

Existing production deployments are baselined automatically and upgrade from
V11 to `V12__add_hexahack_and_launch_campaign.sql`. This V12 replaces an
unreleased experiment: do not repair its checksum and do not add a conversion
migration. Local test databases are disposable; recreate any local database
that recorded the experimental V12 with
`scripts/run-docker-local.sh --fresh-db`. Recreate staging with:

```bash
scripts/reset-db-huff-staging.sh
```

The staging reset moves the previous data directory under `data/backups` before
running Flyway V1-V12 on a fresh database. Production must be at V11 before this
release and must not be reset. After V12 ships, resume the normal rule: every
schema change gets a new `V<n>__description.sql` migration. The legacy
`scripts/migrate-*.sh` files remain only for emergency/manual use.

User profile nicknames can be changed directly in PostgreSQL when needed. The command is a dry-run by default and only writes with `--yes`:

```bash
scripts/set-user-nickname-huff.sh --id USER_ID --nickname nickname
scripts/set-user-nickname-huff.sh --id USER_ID --nickname @nickname --yes
```

The database reset helpers are emergency maintenance tools. They require the
same immutable image arguments as the deploy scripts and must only be run under
the corresponding Jenkins environment lock:

```bash
scripts/reset-db-huff.sh --image-ref namespace/repository@sha256:DIGEST \
  --app-version VERSION --git-commit FULL_COMMIT_SHA
```

You can also open an interactive `psql` shell:

```bash
scripts/db-huff.sh shell
```

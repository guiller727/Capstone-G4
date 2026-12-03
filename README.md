# Capstone Tracker

Shared project workspace for **Portable Edge-AI Inspection Chamber for Dual-Sided PCB Component Detection and Tri-Tier (Pass, Fail, Review) Classification**.

One link, no accounts. Everyone in the group opens the same URL and sees the same data. A change on one phone or laptop appears on every other open device within about a second.

## What's inside

| Section | What it does |
|---|---|
| Dashboard | Overall progress drawn as a circuit board (one chip per work area), task counts, overdue items, paper %, procurement %, group expenses, upcoming deadlines, recent activity, next milestones. Everything is calculated from the records. |
| Tasks | Add, edit, delete and tick tasks. Category, priority (Low/Medium/High/Urgent), due date, notes. Filter All / Pending / Completed / Overdue, filter by category, sort by deadline, priority, newest or A–Z. CSV export. |
| Upcoming | Task deadlines, reminders and milestones together, in a list grouped as Overdue / Today / Next 7 days / Later, or a month calendar. Add, edit, delete reminders. The bell icon and the nav badge count what is due today or overdue. |
| Research paper | Chapters 1–5 with every part from the brief. Edit chapter numbers and titles, add or delete chapters, add/rename/delete parts, tick each part. Per-chapter and overall progress. Chapters collapse and expand. |
| Hardware | The planned components with planned/purchased/available quantities, status, estimated and actual price, supplier, purchase date, notes and an "acquired" checkbox. Procurement progress and "still needed" filter. CSV export. |
| Expenses | Members (add, rename, remove), expense records (member, item, quantity, unit price, auto total, date, paid checkbox, remarks), per-member assigned / paid / balance, group totals, CSV export and a printable summary. |
| Software | The 15 pipeline modules with status, priority, notes and a done checkbox. |
| Testing | Test cases with ID, description, PCB type, side, expected and actual result, Pass / Fail / Review / Not Tested, date and notes. CSV export. |
| Milestones | Ordered timeline with target dates, completion and "behind schedule" warnings. |
| Activity | Anonymous log of recent changes ("A group member marked task … as completed."). |
| Backup & data | Download a full JSON backup, restore from one, or reset to the template / sample data / empty. |

Also: global search (Ctrl/Cmd + K), dark and light mode, confirmation before every delete, toasts, form validation, empty states, and a live/offline indicator.

### How the numbers are calculated

- **Paper %**: completed parts ÷ all parts. A chapter with no parts counts as one unit, using the chapter's own checkbox.
- **Procurement %**: each component counts as 1 when Purchased or Acquired, a fraction when Partially Purchased (purchased ÷ planned), 0 otherwise. "Not Needed" items are left out.
- **Overall %**: the average of Paper, Hardware, Software, Tasks, Testing (tests run ÷ tests) and Milestones. Areas with no records are skipped.
- **Expenses**: `total = quantity × unit price`, calculated by the database. Group total = sum of all expense records. Paid = sum of records ticked as paid. Balance = assigned − paid. Component prices on the Hardware page are planning figures only and are **never** added to the money totals, so nothing is counted twice.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Lucide icons (Chakra Petch + Archivo fonts, bundled)
- **Backend:** Node.js 20+, Express, TypeScript
- **Database:** PostgreSQL (tables created automatically on start)
- **Live sync:** Server-Sent Events, relayed through PostgreSQL `LISTEN/NOTIFY` so it also works with more than one server instance
- **Deploy:** Railway (one service + one Postgres database)

The Express server serves both the API (`/api/...`) and the built website, so there is only one service to deploy.

```
capstone-tracker/
├── server/              Express API (TypeScript)
│   ├── index.ts         routes, backup/restore, static site, startup
│   ├── migrations.ts    database schema (versioned migrations)
│   ├── seed.ts          starter chapters, components, milestones + sample data
│   ├── resources.ts     table definitions, validation, activity messages
│   ├── realtime.ts      live updates (SSE + LISTEN/NOTIFY)
│   ├── db.ts            connection pool
│   └── migrate-cli.ts   `npm run migrate`
├── src/                 React app
│   ├── pages/           one file per section
│   ├── components/      layout, board map, forms, UI pieces
│   └── lib/             data store, API client, calculations
├── public/              logo, favicons, app icons, Open Graph image, manifest
├── railway.json         Railway build/start/health-check settings
└── .env.example
```

## Run it on your computer

You need **Node.js 20 or newer** and a **PostgreSQL** database (install PostgreSQL locally, run it in Docker, or use the public URL of your Railway database).

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
#    then edit .env and set DATABASE_URL, for example:
#    DATABASE_URL=postgresql://postgres:postgres@localhost:5432/capstone_tracker

# 3. Create the database (once), e.g. with psql:
createdb capstone_tracker

# 4. Start in development mode (API on :3001, website on :5173 with hot reload)
npm run dev
```

Open http://localhost:5173. Tables are created and the starter data is added automatically the first time the server starts.

Quick Postgres with Docker if you don't have one:

```bash
docker run -d --name capstone-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=capstone_tracker -p 5432:5432 postgres:16
```

To run the production build locally:

```bash
npm run build
npm start          # http://localhost:3001
```

## Deploy to Railway (step by step)

1. **Put the code on GitHub.** Create a new repository and push this folder to it (the `.gitignore` already leaves out `node_modules`, `dist` and `.env`).
2. **Create a Railway project.** In Railway, click **New Project → Deploy from GitHub repo** and pick the repository. Railway detects Node.js and uses `railway.json` (build: `npm run build`, start: `npm start`, health check: `/api/health`).
3. **Add the database.** In the same project, click **+ Create → Database → Add PostgreSQL**.
4. **Connect the app to the database.** Open your app service → **Variables** → **New Variable**:
   - Name: `DATABASE_URL`
   - Value: `${{Postgres.DATABASE_URL}}`  (if you renamed the database service, use its name instead of `Postgres`)

   Optional: `SEED_SAMPLE_DATA=false` if you want to start without the sample tasks, members and expenses.
5. **Deploy.** Railway redeploys after the variable is added. In the deploy logs you should see:
   ```
   [migrate] applying 1: initial schema
   [seed] empty database filled with starter data
   [server] Capstone Tracker listening on port 8080
   ```
6. **Get the link.** App service → **Settings → Networking → Generate Domain**. Share that URL with your group.

Railway sets `PORT` automatically. Do not hardcode credentials anywhere; the app only reads `DATABASE_URL` from the environment.

Every push to the GitHub branch redeploys automatically. Your data lives in the Postgres service, so redeploying never erases it.

## Initializing the database

You normally don't need to do anything: on every start the server applies any missing migrations (tracked in a `schema_migrations` table) and, on the very first start against an empty database, adds the starter data. It is safe to restart as often as you want; seeding happens once.

To run the same step by hand (for example against a new database before the first deploy):

```bash
npm run build
DATABASE_URL=postgresql://... npm run migrate
```

or, without building, `npm run db:migrate`.

Changing the schema later: append a new entry to the `migrations` array in `server/migrations.ts` with the next version number. Never edit a migration that has already run.

## Backup and restore

**Backup:** open **Backup & data → Download backup**. You get one JSON file with every table. Do this regularly, and before big changes or your defense. You can also download it directly from `https://<your-app>/api/backup`.

**Restore:** **Backup & data → Choose backup file**. The tracker shows what's in the file (how many tasks, chapters, expenses …) and asks for confirmation. Restoring **replaces all current data for everyone**, in one transaction: if anything in the file is invalid, nothing is changed.

**Start over:** the same page can reset to the template (chapters, components, software modules, milestones only), reload the sample data, or delete everything. Each asks for confirmation.

For an extra safety net you can also use Railway's database backups (Postgres service → **Backups**), or `pg_dump "$DATABASE_URL" > backup.sql` from your computer using the database's public URL.

## Access and data safety

- **There is no login.** Anyone who has the URL can view, edit, delete, restore and reset everything. Share the link only with your group, don't post it publicly, and keep backups. The site asks search engines not to index it (`noindex`), but that is not protection.
- Database credentials stay on the server; the browser only talks to `/api`.
- All changes are written to PostgreSQL immediately. Refreshing or switching devices never loses anything.
- Checkbox and status changes only send the field that changed, so two people editing different fields of the same item don't overwrite each other.
- Edit forms remember which version they opened. If someone else saved the same item in the meantime, you're asked whether to keep their version or save yours.
- While your own change is being saved, incoming updates wait, so a checkbox never flickers back.
- If the connection drops, the indicator turns red and the app reconnects and reloads the latest data automatically. It also refreshes when you come back to the tab and every 60 seconds as a fallback.

## API reference

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | Health check (used by Railway) |
| GET | `/api/state` | All data in one response |
| GET | `/api/events` | Live update stream (Server-Sent Events) |
| GET / POST | `/api/:resource` | List / create |
| PATCH / DELETE | `/api/:resource/:id` | Partial update / delete |
| GET | `/api/activity?limit=100` | Activity log |
| GET | `/api/backup` | Download full backup |
| POST | `/api/restore` | Replace all data with a backup |
| POST | `/api/reset` | `{"mode":"starter" \| "sample" \| "empty"}` |

Resources: `members`, `chapters`, `chapter_sections`, `tasks`, `reminders`, `components`, `expenses`, `software_tasks`, `test_cases`, `milestones`.

## Regenerating the icons

The logo is `public/favicon.svg` (a chip inside an inspection viewfinder). After changing it, `python3 scripts/generate-icons.py .` rebuilds the PNG/ICO icons and the Open Graph image (needs Python with Playwright and Pillow).

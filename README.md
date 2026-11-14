# Report Tracker

A private web app for keeping a family's lab reports in one place. You add the PDF your lab sent, the app reads the values, you check them, and then you can see how each result changes over time.

It organises reports. It is not medical advice.

This is a prototype for family use. It runs on your own computer at no cost.

## What you need

- A Mac or PC with **Node.js 22 or newer** (https://nodejs.org) and **Docker Desktop** (https://www.docker.com/products/docker-desktop).
- About 6 GB of free disk space for the local database.

## Start it (every time)

1. Open **Docker Desktop** and wait until it says it is running.
2. Open a terminal in this folder and run:

   ```
   npx supabase start
   npm run dev
   ```

3. Open http://127.0.0.1:3000 in your browser.

The first `npx supabase start` downloads the database and takes several minutes. Later starts take seconds.

## First-time setup (once)

```
npm install
npx playwright install chromium
cp .env.example .env.local
npx supabase start
npx supabase status
```

`npx supabase status` prints an **anon key** and a **service_role key**. Paste them into `.env.local` after `NEXT_PUBLIC_SUPABASE_ANON_KEY=` and `SUPABASE_SERVICE_ROLE_KEY=`. Leave `AI_API_KEY=` empty for now.

## Signing in

Sign-in is by invitation. On your computer these addresses already work:

- `owner@example.test`
- `caregiver@example.test`
- `other@example.test`

Type one in, press **Email me a code**, then open http://127.0.0.1:54324. That page is a pretend inbox that catches every email the local app sends. Copy the 6-digit code from the newest message.

To allow another address, open http://127.0.0.1:54323 (the database screen), choose **SQL Editor**, and run:

```sql
insert into public.signup_allowlist (email) values ('someone@example.com');
```

## Try it with sample reports

The folder `fixtures/synthetic/` holds 13 made-up lab reports for a fictional patient. Each page is stamped "SAMPLE — NOT A REAL REPORT". Use **Add report** and pick `S01.pdf` to `S05.pdf` to see a trend build up.

To fill the app with them automatically and take screenshots: `node scripts/demo.mjs`.

## Reading real reports

Without a key, the app uses a simple built-in reader. It handles the sample reports and other tidy, text-based PDFs. When it cannot read a report, you type the values in yourself on the same screen.

For better reading you can add a free Google Gemini key. **Read the warning in `NEEDS_FROM_OWNER.md` first**: on the free tier, Google may use and review what is sent.

Scanned or photographed reports cannot be read yet. You can still store them and type the values in.

## Using it on an Android phone

Sharing a PDF straight from WhatsApp only works once the app is on the internet over HTTPS (see **Putting it online**), not from your computer. When it is:

1. Open the site in Chrome on the phone and sign in.
2. Chrome menu → **Add to Home screen** → **Install**.
3. In WhatsApp, press and hold the PDF → **Share** → **Reports**.
4. If you track more than one person, choose who the report is for.
5. Check the values and press **These values are correct — Save**.

This has been tested by sending the same kind of request from a test, not yet on a real phone. Shared files are limited to 4 MB; larger PDFs (up to 10 MB) go through **Add report**.

On an iPhone, sharing into the app is not possible. Save the PDF to **Files**, then use **Add report**.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app |
| `npm test` | Fast checks of the app's logic |
| `npm run test:rls` | Checks that one family can never see another's data |
| `npm run test:e2e` | Clicks through the whole app in a real browser |
| `npm run eval -- --mock` | Measures how accurately sample reports are read; writes `eval/report.md` |
| `npm run eval` | The same, using your Gemini key (uses some of the free allowance) |
| `npm run eval -- --private` | The same on your own PDFs in `fixtures/private/`; results stay in `eval/private/` |
| `npm run typecheck`, `npm run lint` | Code checks |
| `npm run db:reset` | **Erases the local database** and rebuilds it |
| `npx supabase stop` | Stop the local database (your data is kept) |

## Putting it online

Not done for you, because it needs accounts only you can create. All three are free; the steps are in `NEEDS_FROM_OWNER.md` section 3. Before inviting anyone outside your family, work through `docs/PRODUCTION.md`.

## If something goes wrong

| Problem | Try |
|---|---|
| "Cannot connect to the Docker daemon" | Open Docker Desktop and wait for it to finish starting. |
| The page will not load | Check both `npx supabase start` and `npm run dev` are running. |
| No sign-in code arrives | Codes go to http://127.0.0.1:54324, not a real inbox. Check the address is on the allow-list. |
| "That's a lot of tries" | Wait 15 minutes, or run `npx supabase db reset` (this erases local data). |
| Colours or fonts look wrong | Stop `npm run dev`, delete the `.next` folder, start it again. |
| A report is stuck on "Reading your report" | Wait for the "Type the values in myself" button, or reload the page. |
| Port 3000 is in use | Close the other program, or run `npm run dev -- -p 3001` and use that address. |

## More

- `PROGRESS.md`: what is built, what was tested, what is not.
- `NEEDS_FROM_OWNER.md`: things only you can do.
- `docs/`: design, security, privacy, production checklist, incident runbook.
- `BUILD_PROMPT.md`: the original specification.

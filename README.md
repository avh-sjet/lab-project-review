# ROBO-LAB Showcase

## Structure

- `server.js` - Express server and routes
- `render.yaml` - Render service configuration with a persistent disk
- `config/admin.js` - private administrator username and passcode configuration
- `database.js` - PostgreSQL schema, migration, reads, and transactional writes
- `scripts/migrate-json-to-postgres.js` - repeatable JSON-to-PostgreSQL migration check
- `data/store.json` - legacy migration source; retained for verification and ignored by Git
- `.env` - local administrator credentials; ignored by Git
- `.env.example` - safe environment variable template
- `views/index.ejs` - showcase view wrapper
- `views/admin.ejs` - dedicated admin route view
- `views/404.ejs` - not-found view
- `public/css/styles.css` - shared server-rendered view styles
- `public/js/app.js` - showcase browser entry point
- `public/js/admin.js` - admin browser entry point
- `views/index.ejs` - showcase UI and client-side prototype logic

## Run

```bash
npm install
npm start
```

Open `http://localhost:3000` for the showcase or `http://localhost:3000/admin` for the admin route.

Demo sign-in credentials:

- Parent: enter any non-empty name; no password is required
- Administrator: `admin` / `ROBO2026` by default; change these values in `config/admin.js`

Set `ROBO_ADMIN_USERNAME` and `ROBO_ADMIN_PASSCODE` in `.env` before starting the server.

Shared admin changes are stored in PostgreSQL and pushed to connected parent pages in real time using Server-Sent Events. Set `DATABASE_URL` in `.env` locally or in the Render service environment. The existing `data/store.json` and `data/store.json.bak` are imported once on first startup and are never deleted automatically.

Run the migration explicitly with:

```bash
npm run migrate
```

The migration is safe to run repeatedly. PostgreSQL is the source of truth after the first successful migration; the JSON files are retained only as an untouched backup until you verify the database contents.

Render deployment: create a PostgreSQL database, copy its internal connection string into the web service's `DATABASE_URL` environment variable, and deploy the Blueprint from `render.yaml`. The app does not use the Render disk as its source of truth anymore. Enter the admin username and passcode when Render prompts for the three `sync: false` variables. Never commit `.env`, passwords, or `DATABASE_URL` to GitHub.

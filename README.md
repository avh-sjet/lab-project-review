# ROBO-LAB Showcase

## Structure

- `server.js` - Express server and routes
- `render.yaml` - Render service configuration with a persistent disk
- `config/admin.js` - private administrator username and passcode configuration
- `data/store.json` - server-side shared projects, members, and reviews (created at runtime)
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

Shared admin changes are stored on the server and pushed to connected parent pages in real time using Server-Sent Events. For deployment, configure `ROBO_DATA_PATH` to a mounted persistent disk, for example `/persistent/robo-lab/store.json`. A normal application filesystem is often ephemeral: suspending, redeploying, or restarting on those hosts will erase `data/store.json`. For multiple server instances, replace this file store with a shared database.

Render deployment: use the Blueprint from `render.yaml`. It creates a Starter web service with a 1 GB disk mounted at `/var/data` and sets `ROBO_DATA_PATH` automatically. Enter the admin username and passcode when Render prompts for the two `sync: false` variables. Persistent disks are not available on Render's free plan.

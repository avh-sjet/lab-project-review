# ROBO-LAB Showcase

## Structure

- `server.js` - Express server and routes
- `config/admin.js` - private administrator username and passcode configuration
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

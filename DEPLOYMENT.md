# Deployment (easy option)

This repo contains a single-page frontend and a small Node/Express backend (`server.js`).

Recommended easy host: Render (https://render.com)

Why Render?
- Simple GitHub integration: connect the repo and Render will build and run `npm start`.
- Supports full Node apps (unlike GitHub Pages which is static-only).

Quick steps — Render

1. Push this repository to a GitHub repository (create one and push your code):

```powershell
git init
git add .
git commit -m "initial"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

2. Create a Render account and click "New" → "Web Service" → "Connect a repository" and pick this repository.

3. Build & Start settings:
   - Environment: `Node` (auto-detected)
   - Build Command: leave blank or `npm install` (Render will run install automatically)
   - Start Command: `npm start`
   - Port: Render sets `PORT` automatically — our app reads `process.env.PORT`.

4. Click Deploy. After build, your site will be available at a Render URL.

Notes/production considerations
- messages.json: the server currently saves contact submissions to `messages.json` in the repository folder. Many cloud hosts use ephemeral filesystems; files written to disk may not persist across deploys. For production, replace file storage with a database (Postgres, SQLite on persistent disk) or send messages to an email service (SendGrid/Mailgun) or use a hosted backend/storage service.
- Environment variables: add secrets (API keys) with Render's Environment settings.
- Logging: Render captures stdout/stderr. Use proper logging for production.

Alternative quick options
- Vercel: good for serverless functions, but requires adapting the app to serverless handlers instead of a single Express `server.js`.
- GitHub Pages: only works for static sites. If you prefer Pages, we can remove `server.js` and wire the contact form to Formspree or Netlify Forms.

If you want, I can:
- Add a `render.yaml` (I included a sample in this repo) to make the Render service easier to re-create.
- Add a GitHub Actions workflow (for static deploys to GitHub Pages) or docs for Vercel.
- Replace file-based storage with a simple SQLite or a SendGrid email integration.

Tell me which of those you want next.

# Starter Website

This is a minimal static website scaffold created to get you started.

Files:
- `index.html` — main page (responsive)
- `styles.css` — basic styles
- `script.js` — small interactive bits (nav toggle, form handler)

How to view locally:
- Open `index.html` directly in your browser, OR
- Run a simple static server (recommended) from this folder:

PowerShell / Windows (if you have Python 3 installed):

```powershell
python -m http.server 8000
```

Then open http://localhost:8000 in your browser.

Next steps (pick one):
- Tell me how you want it to look (colors, fonts, layout) and I'll customize the design.
- Tell me pages you need (blog, portfolio, shop) and I'll add routing or templates.
- If you want hosting, I can add a GitHub Pages-ready setup or Netlify config.
- If you want a CMS or contact email handling, say which service (Formspree, Netlify Forms, SendGrid, custom backend).

This repository now includes a small Node/Express backend to support dynamic behavior (Option A).

Run locally (Node.js required):

1. Install dependencies:

```powershell
npm install
```

2. Start the server:

```powershell
npm start
```

This will start the Express server on port 3000 by default and serve the single-page app plus a `/api/contact` endpoint used by the contact form.

Testing the contact endpoint (PowerShell example):

```powershell
Invoke-RestMethod -Uri http://localhost:3000/api/contact -Method POST -ContentType 'application/json' -Body (ConvertTo-Json @{name='You';email='you@example.com';message='Hello'})
```

Deployment notes:
- GitHub: you can host the repository on GitHub. GitHub Pages cannot run a Node backend, so to deploy the full dynamic app you'll need a server host (Render, Vercel, Fly, Heroku). A common pattern is to keep the repo on GitHub and deploy the app to Render or Vercel.
- Render/Vercel: push this repo to GitHub and connect it to Render or Vercel; they detect Node apps and will install and start using `npm start`.
- Static-only alternative: if you prefer GitHub Pages only, tell me and I will remove the server dependency and wire the contact form to a service like Formspree.

If you'd like, I can also add a simple GitHub Actions workflow or a Render/Vercel deployment guide next.

If you're happy, tell me what to change and I'll update the files.

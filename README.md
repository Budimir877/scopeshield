# ScopeShield — True Rate Engine & Client Proposal Studio

**ScopeShield** is a minimalist, zero-subscription digital product ($34 one-time) built for freelancers, independent consultants, and solo agencies. It combines an overhead- and tax-adjusted rate calculator with a 3-tier Good/Better/Best scope builder, Paid Discovery pricing, anti-scope-creep clauses, 1-click executive PDF exports, and dynamic client email scripts.

## Project Structure

- `index.html` — High-converting sales landing page with an interactive Rate Reality Check demo, feature breakdown, FAQ, and Gumroad Buy Now CTA.
- `app/index.html` — The full interactive **ScopeShield** web application (True Rate Engine, 3-Tier Proposal & Scope Builder, Client Scripts & Playbook, Workspace Vault).
- `assets/styles.css` — Minimalist shadcn/ui-inspired CSS tokens, inputs, sliders, and responsive layout utilities.
- `assets/app.js` — Calculation engine, Chart.js graphs, live proposal preview, jsPDF executive proposal & rate audit generators, localStorage persistence, and JSON backup/restore.
- `downloads/ScopeShield-v1.0.zip` — Ready-to-deliver Gumroad / Lemon Squeezy offline product package for buyers.
- `vercel.json` — Static deployment & clean URL configuration for Vercel.

## How to Add Your Gumroad / Lemon Squeezy Checkout Link

Search for `https://YOUR_GUMROAD_LINK_HERE.gumroad.com/l/scopeshield` in `index.html` and replace it with your live Gumroad or Lemon Squeezy product URL.

## Running Locally

Because ScopeShield is a zero-build static web application, you can open `index.html` or `app/index.html` directly or serve the project directory with any static server (e.g. `npx serve .` or `python -m http.server 8080`).

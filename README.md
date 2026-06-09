# 🦷 DentOS — The All-in-One Digital Toolkit for Independent Dentists

One-stop platform for dental practices: website templates, patient chatbot, marketing assets, and CRM workflows.

## Modules

| Module | Description |
|--------|-------------|
| `web-templates/` | 4-page responsive BrightCare Dental site (HTML/CSS/JS) with embedded chatbot |
| `chatbot/` | Embeddable patient engagement widget — booking, FAQ, intake, follow-ups |
| `marketing-assets/` | 5 email templates, 10 social posts, 6 ad groups, blog + 12-month calendar |
| `crm-workflows/` | Node.js CRM engine (SQLite) — patient mgmt, appointments, recalls, referrals |
| `site/` | DentOS product landing page with $199/$499 pricing tiers |

## Pricing

- **Single Location** — $199/mo
- **Multi-Location** (2–5) — $499/mo

No long-term contracts. 14-day free trial.

## Tech Stack

- Frontend: Vanilla HTML/CSS/JS (no framework dependencies)
- CRM: Node.js + better-sqlite3
- Chatbot: Vanilla JS, embeddable via script tag
- Marketing: Table-based HTML emails, template copy docs

## Quick Start

```bash
git clone https://github.com/gbpnexus-code/DentOS.git
cd DentOS

# Start the CRM demo
cd crm-workflows
npm install
npm run demo

# Open web-templates/index.html in a browser to see the practice site
```

## Product Landing Page

Open `site/index.html` in a browser to see the DentOS sales page.

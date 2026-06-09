# DentOS — Digital Toolkit for Independent Dentists 🦷

A complete, modular digital toolkit for independent dental practices. Everything a modern dental practice needs — website, chatbot, marketing, and CRM — in one integrated platform.

## Monorepo Structure

```
dentos/
├── web-templates/       # Responsive dental practice website (4 pages)
│   ├── index.html       # Home page with hero, services, testimonials, booking CTA
│   ├── services.html    # Services & pricing page
│   ├── about.html       # About & team page
│   ├── contact.html     # Contact & booking form page
│   ├── css/             # Stylesheets (style.css, chatbot.css)
│   ├── js/              # JavaScript (main.js, chatbot.js, chatbot-config.js)
│   └── images/          # Image assets
├── chatbot/             # Patient engagement chatbot
│   ├── chatbot.js       # Core chatbot state machine & logic
│   ├── chatbot.css      # Chat widget styling
│   ├── chatbot-config.js# Practice-specific configuration
│   ├── index.html       # Standalone demo page
│   └── README.md        # Chatbot documentation
├── marketing-assets/    # Automated marketing content
│   ├── ad-copy/         # Google Ads copy
│   ├── blog/            # Blog post templates
│   ├── email-templates/ # Email campaign templates
│   └── social-media/    # Social media content
├── crm-workflows/       # Patient CRM workflows
│   ├── workflows/       # Automation workflows
│   ├── schemas/         # Database schemas
│   ├── integrations/    # Integration modules
│   ├── lib/             # Shared libraries
│   └── index.js         # Entry point
├── site/                # Marketing landing page
│   ├── index.html       # DentOS product landing page
│   └── hero-dentist-dashboard.jpg
├── WORKFLOW.md          # Team git workflow guidelines
└── README.md            # This file
```

## Modules

### 🌐 Web Templates
Mobile-first, responsive dental practice website. Clean HTML/CSS/JS with no frameworks. Includes hero, services, about/team, testimonials, booking CTA, contact form, and chatbot integration.

### 💬 Chatbot
Embeddable patient engagement chatbot with appointment booking, FAQ answering, patient intake, and automated follow-ups. Branded to match the practice design system.

### 📣 Marketing Assets
Copy and templates for email campaigns, social media, blog posts, and Google Ads — all tailored for dental practices.

### 🔄 CRM Workflows
Automated patient workflows: intake, appointment reminders, recall/recare, insurance verification, and referral tracking.

## Getting Started

1. Clone this repo
2. Customize the practice name and details in `web-templates/` and `chatbot/chatbot-config.js`
3. Deploy the web templates to your hosting provider
4. Embed the chatbot widget on your site

## Tech Stack
- **Frontend**: HTML, CSS, JavaScript (no frameworks)
- **Chatbot**: Vanilla JS class-based state machine
- **CRM**: Node.js with modular workflow system
- **Marketing**: Copy and template files

## License
Proprietary — DentOS
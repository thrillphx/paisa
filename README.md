# Paisa — spending tracker

A private, offline-first spending tracker made for iPhone (works great in any modern browser).

- **Monthly plan** — salary that adds itself, bills that wait until you mark them paid, and a flexible "Other spends" envelope
- Log expenses and income in seconds with a custom keypad
- Monthly budgets overall and per category, kept in sync with your plan bills
- See where your money goes: category donut, left-per-day after pending bills, six-month trend
- Searchable history, editable transactions, undo on delete, skip/restore a bill for the month
- Everything is stored locally on your phone (IndexedDB). No account, no server, no tracking.
- Export / import JSON backups from Settings
- Installable as a home-screen app (PWA) with offline support

## Monthly plan

On first launch Paisa starts with an example starter plan. **Tap “Edit these numbers” on the onboarding screen to enter your own salary, bills and spending envelope before you start** — or change them later in **Settings → Monthly plan**. Whatever you enter is saved only on your phone and is never published anywhere.

| Item | Type | Example amount |
| --- | --- | --- |
| Salary | Income — auto-added on the 1st | +₹50,000 |
| Rent | Bill — pending until marked paid | ₹15,000 |
| EMI | Bill — pending until marked paid | ₹6,000 |
| SIP | Bill — pending until marked paid | ₹4,000 |
| Other spends | Flexible spending envelope | ₹10,000 |

Example starter monthly budget: **₹35,000** (Rent + EMI + SIP + Other spends). Onboarding lets you edit any of these numbers, enter a different total budget, or simply start with the examples.

### How each part behaves

- **Income (Salary)** is added automatically as income on the 1st of every month. Tap the salary row on Home to edit the note/amount or delete it. A deleted income row shows as "Removed — tap to add it back"; deleting and restoring can be undone from the toast.
- **Bills (Rent, EMI, SIP)** start each month as pending. Tap a pending bill, adjust the amount or date if it differed, then **Mark as paid**. That logs an expense, links it to the month's plan item, and moves the bill to the paid group. **Skip this month** clears it from the pending total without spending anything; open the skipped row to pay it anyway or **Restore to pending bills**. Paid rows show ✓ Paid and open their logged transaction — deleting that transaction returns the bill to pending, and Undo brings the transaction back.
- **Other spends** is the flexible budget envelope. Every expense that is not one of your plan-bill categories counts against it. Log daily spends anywhere and check the Other spends block on Home: it shows spent vs. envelope, how much is left (or over), and percent used. Edit or remove the envelope from Budgets.
- **Home hero** shows spent against the monthly budget. "Left after bills" subtracts both spending and still-pending bills; when that goes negative it reads "short after bills". "Left per day" divides what remains by the days left in the month (past months show an actual average instead).
- **New month** rolls over automatically: the first time Paisa opens in a new month it creates that month's plan from your current templates — income added, bills pending.

### Editing the plan

- **Settings → Monthly plan**: add, edit, or delete plan items. A new item can be a Bill (counts as spent only when marked paid) or Income (auto-added each month).
- Edits apply to the current month's still-pending or skipped bills and to future months. An already-paid transaction keeps its original logged amount and date.
- **Category budgets follow plan bills.** Each expense category's budget is the sum of its plan bills. Adding, editing, deleting, or recategorising a bill updates the affected category budgets and the total monthly budget by the same amount (when a total budget is set).
- Editing a single-bill category's budget from the Budgets sheet updates that plan bill's amount too. A category shared by two or more plan bills is locked in the Budgets sheet — edit those bills in Settings. Removing a plan-linked category budget is blocked for the same reason.
- Deleting a plan bill removes it from the current month's plan and recomputes that category's budget. Any payment already logged stays in History.

### Sample data and reset

- **Reset everything** returns to the starter plan, default budgets and the current month's auto salary, without leaving the app.
- **Load sample data** (offered only on a fresh ledger) seeds three months of example spending with a coherent plan and budgets: ₹75,200 total budget = plan bills (Rent ₹15,000, EMI ₹6,000, SIP ₹4,000) + Other spends envelope (₹15,000) + demo category limits (₹35,200). Past months have all bills paid; the current month has Rent paid and EMI/SIP still pending so both states show on Home.

## Install on iPhone

The app must be served over HTTPS (or localhost) for home-screen install and offline mode.

1. Open the deployed site in Safari (see Deploy below).
2. Tap the Share button → **Add to Home Screen** → Add.
3. Open **Paisa** from the home screen. It runs full-screen and offline.

Data lives in the app's storage on that phone. Use **Settings → Export backup** regularly, and **Import backup** to move data to a new phone.

## Run locally

```powershell
cd Paisa
python -m http.server 5173
```

Open http://localhost:5173 (or http://127.0.0.1:5173). The service worker is network-first on localhost/127.0.0.1, so edits show immediately.

## Deploy (GitHub Pages)

The app is plain static files with no build step.

1. Push the contents of this folder to a GitHub repository (for example `paisa`).
2. In the repository, open **Settings → Pages** and deploy from the `main` branch, root folder.
3. Open `https://<username>.github.io/<repo>/` in Safari on the iPhone and add it to the Home Screen.

Any static host works too (Netlify Drop, Vercel, Cloudflare Pages). After deploying an update, bump `CACHE` in `sw.js` (currently `paisa-v3`) so installed phones pick up the new version.

## Backups

- **Export backup** downloads a versioned JSON file (`paisa-backup-YYYY-MM-DD.json`). Version 2 backups include settings, categories, transactions, the monthly plan and every month's plan entries.
- **Import backup** replaces the current data after confirmation. Version 1 backups (from before the monthly plan) import cleanly: the starter plan is added, its current-month income is auto-added, and old transactions and budgets are kept.
- Backups contain all your financial data — store them somewhere private.

## Files

- `index.html` — app shell, onboarding and sheets
- `styles.css` — design system (light/dark, safe areas, reduced motion/transparency)
- `app.js` — utilities, formatting, storage, state, plan data layer and helpers
- `views.js` — screens, charts and HTML templates
- `actions.js` — sheets, plan logic, interactions, backup/restore, startup
- `sw.js` + `manifest.webmanifest` — PWA/offline
- `icons/` — app icons (`make-icons.ps1` regenerates the PNGs)

## Privacy

No network calls are made by the app. Transactions, categories, plan and settings stay in this browser's storage. Clearing Safari website data removes them — keep a backup.

The amounts in this repository are only examples. The numbers you type on onboarding or in Settings stay in your phone's local storage and are never sent anywhere or committed to the repository.

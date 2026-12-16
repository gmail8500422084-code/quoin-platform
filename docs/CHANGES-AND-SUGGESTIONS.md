# Quoin v2 – audit, changes, deployment, suggestions

## 1. What the audit found in the old app
- Passwords for local accounts were stored in plain text (`pw`) in the browser.
- Eight `innerHTML` writes and no escaping function: a client name containing HTML could run as script.
- 16 `alert()`, 6 `confirm()`, 1 `prompt()` native pop-ups.
- A never-ending blink animation, dark-only look, very small text.
- `supabase-js@2` loaded from a CDN without a pinned version.
- No bank / IFSC / UPI details on invoices.
- No way for a client or vendor to see, accept or confirm anything.

## 2. What changed
- Clients get a private link (`share.html?t=...`), no account needed: quotes (accept / decline / ask changes), invoices (I have paid + UPI pay button), purchase orders for vendors (confirm / cannot supply).
- Team access with owner / editor / viewer roles, invite by e-mail.
- Sign in with Google, magic link or password; "keep me signed in" option.
- Local-first storage with cloud sync and a conflict banner.
- Safe templating (auto-escaping), strict CSP and security headers in `vercel.json`, vendored `supabase-js`.
- New design: light + dark, mobile tab bar, live paper preview beside the editor, no native pop-ups, undo on delete.
- Home "needs your attention" list, reports (Indian FY, GST estimate, ageing, CSV), rate catalog, amount in words, warranty alerts, Ask Quoin assistant with voice.
- The old plain-text passwords are removed during legacy import; the old "Saved Data" page is merged into the list views; the dummy image-attach in the old bot was dropped.

## 2b. Added in the second round (from your notes)
- Sidebar order now: Dashboard, Quotations, Invoices, Purchases, Clients, Vendors, Notifications, Saved Data, Analytics, Payments, Settings.
- Saved Data is back: tabs in the order Quotations, Invoices, Purchases, Clients, Vendors, each with search, Open, Print / PDF, CSV and a full backup button.
- Advance and balance are rupee amounts (not %). The balance fills in by itself.
- Payments page with three tabs: Billing (what is pending, mark paid, WhatsApp reminder), GST (each month of the financial year, with a "Mark as filed" button, and invoices show "GST filed") and TDS (TDS clients deduct from you, with certificate tick; TDS you deduct from vendors, with deposit tick and due date).
- TDS can be recorded on an invoice (shows as "Less: TDS" and "Net amount payable" on the paper) and on a purchase.
- Guest Mode: "Try as a guest" on the sign-in page. Data is kept on the device under its own key, never mixed with an account and never sent to the cloud. Share links and team access are switched off in guest mode.

## 2d. Phones
Quoin can now be installed on Android and iPhone (see docs/MOBILE-APPS.md for Play Store and App Store steps).

## 2c. Not built yet (be aware)
Inventory/stock, a CRM pipeline, automatic reminders, a Quoin Admin role, a per-record activity history, and a staff role beyond editor/viewer. GST and TDS pages are estimates that help prepare returns; they do not file anything. TDS rates are editable starting points.

## 3. Deploy
1. Supabase → SQL Editor → run `supabase/schema.sql` (safe to run twice).
2. Authentication → enable Google and Email. Add Redirect URL: `https://YOUR-DOMAIN/index.html`.
3. Check `js/config.js` has your Supabase URL and publishable key. Never put the service_role key in this folder.
4. Deploy the folder as a static site on Vercel. `share.html` must be reachable at the root.
5. Test on the live site: Google sign-in, magic link, create a quote, open its link in a private window and accept it.

## 4. Honest limits
- Tested: all JS syntax, the SQL and row-level security (in PGlite), and the full UI flow against an in-memory fake cloud. **Not tested against live Supabase or Google OAuth** (the build environment can't reach them).
- Not checked: printing / PDF output on your printers, a formal accessibility audit.
- Invites are not e-mailed automatically; the app copies an invitation message to send yourself.
- Workspace data is one JSON document per business; two people editing at once get a prompt to pick a version.
- PDF = browser "Save as PDF".

## 5. Suggestions
1. Add SMTP (e.g. Resend) so invites and magic links come from your own address.
2. Add bot protection (Cloudflare Turnstile) or rate limits on share links.
3. GST: CGST/SGST/IGST split with place of supply, HSN/SAC codes, e-invoicing, UPI QR image.
4. Razorpay payment links and WhatsApp Business API for automatic reminders.
5. Recurring invoices; server-side PDF.
6. If the team grows, move from one JSON blob to proper tables.


## v3.0: the four features you asked for
1. **Finer staff roles:** Editor, Sales, Accountant, Viewer (plus Owner). Enforced in the screens and again in the database.
2. **Staff activity history:** who changed what, written by the database, owner-only.
3. **Client and vendor portal:** `/portal.html`, sign in once and see all documents sent to your e-mail.
4. **Quoin Admin:** platform overview and suspend/restore, counts only, every action logged.
Setup steps, limits and the admin SQL are in `docs/ROLES-AND-ADMIN.md`.

## v3.1.0
- Record a payment (amount, date, UPI/bank/cash/cheque, reference); payment parts no longer show a % sign.
- GST invoice: CGST + SGST for same-state, IGST for other states; HSN/SAC per item; Place of supply.
- Column names are editable (Settings -> Item fields & formula -> Column names), e.g. Qty / Lot.
- Client page: "Pay with UPI" opens a QR code, UPI ID, amount and copy buttons, plus an "Open UPI app" button for phones.
- Notifications open the related document and mark it read.
- Enter moves to the next field; on the last field it submits.
- Print is A4 portrait and fits one page for normal invoices.
- Settings: background refresh no longer replaces the page while you are typing.
- Activity history uses plain wording. Business switcher shows "Your business" or "Shared with you as ...".
- Quotations "waiting for a decision" no longer counts drafts.
- Settings -> Backup: monthly GST sales register (CSV) for your CA.
- Client page and portal are more compact.

## v3.1.1
- "Send payment reminder" now lets you choose E-mail, WhatsApp or Copy message.

## v3.1.2
- E-mail buttons now open a Gmail compose window in the browser (no more "choose an app" pop-up). "Use another mail app" is still available.

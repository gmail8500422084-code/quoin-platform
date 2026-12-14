# Roles, activity history, client portal and Quoin Admin (v3.0)

## 1. Update the database first (one time)
Supabase → SQL Editor → paste the whole of `supabase/schema.sql` → Run. It is safe to run again.
This adds the new roles, the activity history, the portal and the admin tools. Existing businesses and data are kept.
**Do this before you deploy v3.0**, otherwise saving will fail ("function quoin_push_workspace not found").

Then in Supabase → Authentication → URL Configuration → Redirect URLs, add:
- `https://quoin-platform.vercel.app/portal.html`
- `http://localhost:8080/portal.html` (only for testing)

## 2. Staff roles
| Role | Can change | Can only see | Cannot see |
|---|---|---|---|
| Owner | everything | | |
| Editor | everything except team | team, backup | activity history |
| Sales | quotations, clients, catalog; send quotation links | notifications for quotations | invoices, purchases, vendors, payments, analytics, settings, team, backup |
| Accountant | invoices, purchases, vendors, payments, GST, TDS; send invoice and order links | quotations, clients, analytics | settings, team, backup |
| Viewer | nothing | everything except history | |

How it is enforced
- Menus, pages, buttons, search results and dashboard figures follow the role.
- The database repeats the rule when saving (`quoin_push_workspace`): a Sales login that tries to save changes to invoices has those changes ignored, even with hacked code. Viewers cannot save at all.
- Honest limit: a business is stored as one record, so every person you add can technically *read* all of it if they use developer tools. Hidden means hidden in the app, not secret. Add only people you trust. Splitting the data per area is possible later but is a bigger change.

**Preview a role:** Settings → Team & access → "Preview a role". Works for the owner and in guest mode. It changes only your own screen.

## 3. Activity history (owner only)
Settings → Activity history. Shows who created, changed or deleted quotations, invoices, purchases, clients and vendors, status changes, link sent/stopped, customer replies, GST filed marks, settings and team changes.
- Written by the database, not the app, so it cannot be edited, deleted or faked by staff or by the owner.
- A change of 40+ records at once (for example restoring a backup) is summarised in one line.
- Guest mode keeps a private history on that device only.
- It starts from the day you run the new schema. Earlier changes are not recorded.

## 4. Client and vendor portal
`https://quoin-platform.vercel.app/portal.html`
- A client or vendor signs in with Google or an e-mail link and sees every quotation, invoice or purchase order sent to that e-mail, grouped by business, with what is still to pay.
- They open any item to the usual page to accept, pay or confirm.
- A document appears in the portal when you fill in their e-mail in the **Send** sheet (it is prefilled from the client or vendor record). Links already sent before v3.0 need the e-mail added once: open the document, tap Send, type the e-mail.
- Only confirmed e-mail addresses work. The ordinary link still works without any sign-in.
- Shows each document as last sent. Use "Update link with my latest changes" to refresh it.

## 5. Quoin Admin (for you as the platform owner)
Admins see counts, business names and owner e-mails only. They never see quotations, invoices or customer details.
They can suspend or restore a business (reason required, the owner sees it, data is kept, the owner can still view and download, client links pause). Every action is logged.

Make yourself admin, once, in the SQL editor (never from the app):
```sql
insert into public.quoin_admins(user_id, email)
select id, lower(email) from auth.users where lower(email) = 'YOUR-LOGIN-EMAIL@example.com';
```
Sign out and in again; "Quoin Admin" appears in the menu. To remove an admin: `delete from public.quoin_admins where email = '...';`

## 6. What is not included
- Per-area data separation (see the honest limit above).
- Automatic e-mails: Quoin does not send e-mail for you. Invitations are copied and sent by you on WhatsApp or e-mail.
- Staff can still be added only to a business that is synced to the cloud (not in guest mode).

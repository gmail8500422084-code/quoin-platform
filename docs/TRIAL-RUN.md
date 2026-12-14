# Trial run before you deploy (about 15 minutes, no Supabase needed)

## Start
1. In VS Code, open this folder, open a terminal and run: `python -m http.server 8080`
2. Open http://localhost:8080 in Chrome.
3. Tap **Try as a guest**. In the blue bar at the top, tap **Load sample data**.
Everything stays on this computer. Nothing is sent anywhere.

## Checklist (tick as you go)
**Look and feel**
- [ ] All 11 menu items fit on your screen (Dashboard to Settings) and the menu does not jump when you scroll.
- [ ] Dashboard shows "Waiting to be collected" with numbers, not zero.
- [ ] Press F12, then Ctrl+Shift+M, pick a phone: the tab bar shows Home, Quotes, Invoices, Payments, More. Invoice paper fits with no cut-off Amount column.

**Quotation and client reply (trial link)**
- [ ] Quotations, open **Q-021**, press **Send to client**. A green "Trial link" note appears.
- [ ] Copy the link, open it in a **new tab**. You see the client page with a green "Trial preview" bar.
- [ ] Press **Accept quotation**, type a name, confirm. Go back to the first tab: Q-021 shows **Accepted** and a notification arrives, without reloading.
- [ ] Press **Make invoice**. The new invoice has an advance of half the total, in rupees, and an automatic balance.

**Invoices and payments**
- [ ] Invoices, open **INV-015**, press Send to client, open its trial link: you see **Pay ... with UPI** and **I have paid**.
- [ ] Edit an invoice: the payment schedule has no percent signs. Change the advance amount: the balance updates by itself. Add a TDS section: the paper shows "Less: TDS" and "Net amount payable".
- [ ] Payments, Billing: pending parts listed. Press **Mark paid** on one. It moves to Received.
- [ ] Payments, GST: November/December show invoices. Press **Mark as filed**. The invoices show "GST filed". Press undo.
- [ ] Payments, TDS: **INV-014** shows ₹ TDS deducted by the client, **PO-007** shows TDS you deduct. Tick both boxes.

**Records**
- [ ] Saved Data: tabs run Quotations, Invoices, Purchases, Clients, Vendors. Search works. Print / PDF opens the print window.
- [ ] Clients and Vendors: add one, edit it, delete it, press Undo.
- [ ] Analytics: charts and the CSV download work.
- [ ] Ask Quoin (top bar): pick a suggestion such as a new invoice and answer its questions. It opens the editor filled in.

**Phone install**
- [ ] On your phone (same Wi-Fi), open http://YOUR-PC-IP:8080 . (Install needs https, so test install after deploying.)

## What a trial cannot check
Google and e-mail sign-in, cloud saving, real share links, team invites and account deletion all need Supabase. After you deploy and run `supabase/schema.sql`, do this 5-minute live check:
1. Sign in with Google. The red "table not found" banner is gone and the sidebar says **Saved to cloud**.
2. Create a quotation, press Send, open the real link on your phone (mobile data, signed out). Accept it.
3. Back on the computer the quotation turns Accepted.
4. Settings, Team: invite a second e-mail as Viewer, sign in as them: no edit buttons.
5. Settings, Account & look: sign out and back in; your data is still there.


## Extra checks for v3.0 (roles and history), still in guest mode
1. Settings → Team & access → **Preview a role** → Sales. The menu should shrink to Dashboard, Quotations, Clients, Notifications, Saved Data, Settings. Try to open Invoices: you should see "not part of your role".
2. Preview Accountant: Invoices, Purchases, Vendors, Payments appear. Quotations are view-only.
3. Preview Viewer: no Add or Edit buttons anywhere. Click **Stop previewing** in the yellow bar.
4. Make or edit a quotation, then open Settings → Activity history. Your change is listed.
5. Real accounts only (after deploying): invite a second e-mail as Sales, sign in with it, and check it cannot see Payments.
6. Real accounts only: send an invoice with the client's e-mail filled in, then open `/portal.html` signed in as that client.

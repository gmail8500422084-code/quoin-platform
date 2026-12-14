# Quoin on phones: install, Play Store and App Store

## 1. Works today
Android Chrome: menu, Install app. iPhone Safari: Share, Add to Home Screen. Clients and vendors only need the link.

## 2. What is already prepared in this project
- Installable app files: manifest, icons, service worker.
- Privacy, Terms and Support pages, with account-deletion instructions.
- In-app "Delete my account" (Settings, Account & look). Run the latest `supabase/schema.sql` once so it works.
- Store text, data-safety answers and reviewer notes: `docs/STORE-LISTING.md`.
- Screenshots and the Play feature graphic: `store-assets/`.

## 3. Before you submit (both stores)
1. Put your real support e-mail, name and address in `js/config.js` (supportEmail, legalName, address), push to GitHub, wait for Vercel.
2. Run the latest `supabase/schema.sql` in Supabase.
3. Get a sharp logo, 1024x1024 PNG. The current file is only 144px, so store icons look soft.
4. Have a legal adviser read the Privacy and Terms pages.

## 4. Google Play (about USD 25 once)
1. Create a Google Play Console developer account (identity check takes a few days; new personal accounts must run a closed test with 12 testers for 14 days before production).
2. Open pwabuilder.com, enter https://quoin-platform.vercel.app, choose Android, package as a Trusted Web Activity. Download the zip: it holds a signed .aab and a signing key. KEEP THE KEY SAFE.
3. In Play Console, App signing shows a SHA-256 fingerprint. Put it in `/.well-known/assetlinks.json` on the site (template below) so the app opens without a browser bar.
4. Create the app, upload the .aab to an internal or closed test, fill in the store listing from STORE-LISTING.md, Data safety, Content rating, then submit.

assetlinks.json template (replace the two values):
[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"YOUR.PACKAGE.NAME","sha256_cert_fingerprints":["YOUR:SHA256:FINGERPRINT"]}}]

## 5. Apple App Store (USD 99 per year)
Apple builds need a Mac with Xcode (or a cloud Mac / a build service).
1. Join the Apple Developer Program.
2. Wrap the site with Capacitor (or PWABuilder iOS), open in Xcode, set the bundle ID and icons, archive and upload to App Store Connect.
3. Fill App Store Connect from STORE-LISTING.md. Add reviewer notes (Guest mode).
4. Apple rejects apps that are only a website in a frame (guideline 4.2). Strengthen the app before submitting: offline use, push reminders, native share and camera for logos, and explain these in the review notes. Plan for one or two rounds of review.

## 6. Honest expectations
Google Play is realistic within a week or two. Apple needs a Mac and more work, and may ask for changes. Until both are live, the install-from-browser route gives customers the same app.

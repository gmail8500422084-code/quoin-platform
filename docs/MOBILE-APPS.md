# Quoin on phones: install, Play Store and App Store

## 1. Install today (no store needed)
Quoin is now an installable web app.
- Android (Chrome): open the site, menu, "Install app" (or More, "Install Quoin on this device").
- iPhone (Safari): open the site, Share, "Add to Home Screen".
It opens full screen with its own icon and still opens when the network is slow. Clients and vendors do not need this: their links open in any browser.

## 2. Google Play Store (Android) - realistic
Wrap the live site as a Trusted Web Activity.
1. Create a Google Play developer account (one-time fee of about USD 25).
2. Go to pwabuilder.com, enter https://quoin-platform.vercel.app and choose Android. It builds the .aab package for you.
3. Add the file `/.well-known/assetlinks.json` it gives you to the site (so the app opens without a browser bar).
4. Upload to Play Console with screenshots, a description and a privacy-policy page. Review takes a few days.
You need: a 512x512 icon (use a sharper logo than the current 144px one), a feature graphic, 2+ phone screenshots, and a privacy policy URL.

## 3. Apple App Store (iPhone) - harder
Apple needs a native wrapper built on a Mac.
1. Apple Developer Program (USD 99 per year) and a Mac with Xcode.
2. Wrap the site with Capacitor (or PWABuilder iOS), build in Xcode, upload through App Store Connect.
3. Apple often rejects apps that are only a website in a frame. Add something native-feeling, such as push reminders, camera for logos, offline use and file sharing, and explain it in review notes.
Expect a few weeks the first time. Until then, "Add to Home Screen" gives iPhone users the same result.

## 4. Before either store
- A privacy policy and terms page (you store customer names, phones and GSTINs).
- Account deletion inside the app (both stores require it). Settings, Backup & data, delete business covers data; account deletion needs a small server function.
- A sharper 1024x1024 logo.

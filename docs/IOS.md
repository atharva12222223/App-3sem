# Sadak Vyapar on iPhone

There are two ways to get Sadak Vyapar onto an iPhone:

1. **Install it as an app from Safari (PWA)** — works today, no Mac, no
   Apple account fees, no App Store. This is the recommended path and what
   this guide covers first.
2. **Build a real native app** — possible later with Capacitor, but it needs
   a Mac with Xcode and an Apple ID. See "Future: a real native app" at the
   bottom.

---

## Option 1: Install from Safari (recommended)

Sadak Vyapar is a Progressive Web App (PWA). Once it is deployed on the
internet over HTTPS, anyone can add it to their iPhone home screen and it
behaves like an app: its own icon, full-screen (no Safari address bar), and
it opens straight into Sadak Vyapar.

### Step 0 — Deploy the website first (one time)

The app must be reachable at a public **HTTPS** address. It will not install
properly from `http://localhost` on your computer, because your phone cannot
reach that and iOS requires HTTPS for installable web apps.

Any host that runs a Next.js server works, for example Vercel, Railway,
Render, or a VPS. Whichever you choose:

1. Connect the GitHub repository to the host (or deploy from your PC).
2. Set the environment variables from `.env.example` on the host:
   `DATABASE_URL`, `AUTH_SECRET` (long random string), and
   `FAST2SMS_API_KEY` (needed for real OTP SMS in production).
3. Make sure the database schema is applied (`npm run db:deploy` or
   `npx prisma db push`) and seeded if you want demo data.
4. Deploy, then open the resulting `https://...` address on your computer
   and confirm the site loads and OTP login works.

### Step 1 — Open the site in Safari on the iPhone

1. On the iPhone, open **Safari** (this only works in Safari — Chrome or
   Firefox on iPhone cannot install web apps).
2. Type your deployed `https://...` address and let the page load fully.
3. Log in once if you like, so you know your account works.

### Step 2 — Add to Home Screen

1. Tap the **Share** button (the square with an arrow pointing up, at the
   bottom of Safari).
2. Scroll down in the share sheet and tap **Add to Home Screen**.
3. You will see the Sadak Vyapar icon and name. Tap **Add** in the
   top-right corner.
4. Go to your home screen — the **Sadak Vyapar** icon is there. Tap it: the
   app opens full-screen, without Safari's address bar.

That is it. Share the same link with vendors/customers and they can do the
same on their phones, iPhone or Android (Android Chrome will usually offer
an "Install app" prompt automatically).

### Updating the installed app

When you deploy a new version of the website, the installed app picks it up
automatically the next time it is opened with an internet connection (the
service worker checks for updates on launch). Users do not need to reinstall.

### What works on iOS, and the limits

| Feature | On iPhone PWA |
|---|---|
| Home-screen icon, full-screen app | ✅ Yes |
| Vendor/customer/admin portals, OTP login | ✅ Yes (needs internet) |
| GPS location (duty status, nearby vendors) | ✅ Yes — iOS asks for location permission; tap **Allow**. Location only updates while the app is open/foreground |
| Camera for KYC document photos | ✅ Yes — iOS asks for camera/photo permission when uploading |
| UPI payments (GPay/PhonePe/Paytm links) | ✅ Opens the chosen UPI app if installed; if the app is not installed, the link may do nothing — the customer can pay the UPI id manually |
| Phone calls / directions | ✅ Opens the Phone / Maps app |
| Push notifications | ⚠️ Only on **iOS 16.4 or newer**, only for the **installed** home-screen app (not in Safari), and the app must still be wired up to send them (currently a stub) |
| Background location tracking | ❌ Not possible in a PWA — duty location pings only while the app is open |
| Offline use | ⚠️ Limited: the app shell can open offline, but vendor search, login, and uploads need internet |
| App Store listing | ❌ PWAs are not listed in the App Store; share the link instead |

### Troubleshooting

- **No "Add to Home Screen" in the share sheet:** you are probably not in
  Safari, or the site is not on HTTPS. Open the link in Safari and check the
  address starts with `https://`.
- **Icon is a screenshot instead of the logo:** reload the page fully in
  Safari, then try Add to Home Screen again.
- **Old version keeps opening:** close the app completely (swipe it away in
  the app switcher), make sure you have internet, and reopen. If it is still
  stale, delete the home-screen icon and add it again.
- **Location never works:** iPhone Settings → Privacy & Security → Location
  Services → Safari Websites (or Sadak Vyapar) → allow location. Also check
  that location is allowed for the site when Safari asks.
- **OTP never arrives:** in production this means `FAST2SMS_API_KEY` is
  missing/wrong on the server, or the number is not a valid Indian mobile.

---

## Future: a real native app (optional, later)

A native iOS build cannot be produced from this repository alone: compiling
and signing an iPhone app requires a **Mac with Xcode** and your Apple ID.

- With a **free Apple ID**, you can install the app on your own iPhone from
  Xcode, but it stops working after **7 days** and must be re-installed.
- With a paid **Apple Developer Program** membership, you can use
  **TestFlight** for testers and submit to the **App Store**.

When you are ready, the standard route is [Capacitor](https://capacitorjs.com/),
which wraps the web app in a native shell. It is deliberately **not** set up
in this PR, to keep the PWA path simple. The outline, for later:

1. Deploy the Next.js server over HTTPS first (the API routes need a server;
   a static export would break them), and point Capacitor's `server.url` at
   that deployed address.
2. On a Mac: `npm install`, add `@capacitor/core`, `@capacitor/cli`,
   `@capacitor/ios`, create `capacitor.config.ts`
   (appId e.g. `in.sadakvyapar.app`, appName "Sadak Vyapar"), then
   `npx cap add ios`, `npx cap sync`, `npx cap open ios`.
3. In Xcode, select your team for signing, add the permission descriptions
   (`NSLocationWhenInUseUsageDescription`, `NSCameraUsageDescription`,
   `NSPhotoLibraryUsageDescription`), and run on your iPhone.
4. For the App Store, note Guideline 4.2 (minimum functionality): a pure
   website wrapper can be rejected, so add native-feeling features
   (push notifications, native share, offline support) before submitting.

Until there is a specific need (App Store presence, background location,
reliable push), the Safari install above is the fastest way onto iPhones.

# Firebase setup (do these on the Firebase console website)

Your project **sr-casuals** already exists and your web app config is already
in `public/assets/js/firebase-config.js`. Do not paste passwords or private keys
into chat. Console screens change over time; if a button name differs, look for
the closest one. Status of each step: **you must do and confirm it** - nothing
here has been done for you.

## 1. Confirm the web app config
1. Open https://console.firebase.google.com and select **sr-casuals**.
2. Click the gear icon > **Project settings** > **General** > **Your apps**.
3. Check the web app's `projectId` is `sr-casuals` and matches the file.
   The `apiKey`, `authDomain` etc. are PUBLIC identifiers, not secrets.

## 2. Enable Email/Password sign-in
1. Left menu **Build > Authentication** > **Get started** (if shown).
2. **Sign-in method** tab > **Email/Password** > turn **Enable** on > **Save**.
3. Leave "Email link (passwordless)" off.

## 3. Check authorised domains
1. Authentication > **Settings** > **Authorised domains**.
2. The list should contain `localhost` and your Firebase Hosting domains
   (`sr-casuals.web.app`, `sr-casuals.firebaseapp.com`). Add any other domain you
   will use. (Exact list: check in your console - NOT VERIFIED here.)

## 4. Create Cloud Firestore
1. **Build > Firestore Database** > **Create database**.
2. Choose the **Standard** edition (the free daily quota in Phase 2 verification
   notes applies to Standard).
3. Pick a location near India if offered (for example Mumbai). **The location
   cannot be changed later.**
4. Choose **production mode** (locked). **Do not leave test mode on.**
5. Click **Create**.

## 5. Publish the draft security rules
1. Firestore Database > **Rules** tab.
2. Delete everything in the editor, then paste the full contents of `firestore.rules`.
3. Click **Publish**. If it shows a syntax error, send me the exact error text.
4. Immediately run the tests in `docs/RULES_TEST_PLAN.md` using the **Rules
   Playground**. Until they pass, treat the rules as untested.

## 6. Create the owner's admin account (admin bootstrap)
Admin access is never granted by the website.
1. Open your hosted site (or later the register page, Phase 3) and register a
   normal account with the owner's email. Until Phase 3, you may instead create
   the user in **Authentication > Users > Add user** (email + strong password).
2. In **Authentication > Users**, copy that user's **User UID**.
3. Firestore Database > **Data** > **Start collection** > Collection ID `admins`.
4. Document ID: paste the UID exactly. Add one field: `note` (string) = `owner`. Save.
5. To remove admin rights later, delete that document.

## 7. Things you must not do
- Do not switch Firestore to rules like `allow read, write: if true`.
- Do not create a Storage bucket for images (product images use ImageKit; see `docs/IMAGEKIT_SETUP.md`).
- Do not enable Analytics in this app (not used).
- Do not paste a service-account key anywhere in the project.

## 8. Optional later: restrict the API key
In Google Cloud console > APIs & Services > Credentials, the browser API key can
be limited to your site domains. Do this only after the site works, and test
sign-in again afterwards (exact screens: NOT VERIFIED here).

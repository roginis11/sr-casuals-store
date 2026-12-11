# Android development and deployment routes

Checked 2026-12-08 from official/GitHub documentation. I have not run any of this
on a phone. Choose Route A. Routes B and C are optional.

## Comparison

| Route | What it is | Effort | Status | Verdict |
|---|---|---|---|---|
| **A. GitHub + GitHub Action -> Firebase Hosting** | Edit files in a GitHub repository from your phone browser. Pushing to `main` deploys automatically. | One-time setup of a service-account key (done in a browser) | The Action (`FirebaseExtended/action-hosting-deploy`) and the manual service-account method are documented on GitHub. Phone-browser use: NOT VERIFIED. | **Recommended** |
| B. Local file preview | Open `public/index.html` from the phone file manager. | None | Page and layout work. Firebase and the editor do **not** (modules need http/https). | Layout checks only |
| C. Termux + Firebase CLI | Install Node.js and `firebase-tools` in Termux and run `firebase deploy`. | Higher, many steps | `npm install -g firebase-tools` is the documented install; whether it works in Termux today: **NOT VERIFIED**. The CLI also needs a browser login. | Do not start here |
| D. Borrowed computer | Install Node, `npm install -g firebase-tools`, `firebase login`, `firebase deploy` | Easy on a PC | Documented install method; CLI v15.37.0 seen as latest. | Good fallback |

## Route A - exact steps

### A1. Put the project on GitHub
1. Create a free GitHub account and a **private** repository named `sr-casuals`.
2. In the repository choose **Add file > Upload files** and upload the project (the zip's contents, keeping the folders). If folders will not upload from your phone, create files one by one with **Add file > Create new file** and type the full path (for example `public/assets/css/style.css`).
3. The `.github/workflows/deploy-hosting.yml` file must exist at that exact path.

### A2. Create the deploy key (once)
This key lets GitHub deploy to your Firebase project. Treat it like a password.
1. Open https://console.cloud.google.com and select project **sr-casuals** (top bar).
2. **IAM & Admin > Service Accounts > Create service account.** Name: `github-deploy`.
3. Grant roles: **Firebase Hosting Admin** and **API Keys Viewer**. (The Action docs also list Cloud Run Viewer and Firebase Authentication Admin for preview channels; they are not needed for deploying to live.)
4. Open the new account > **Keys > Add key > Create new key > JSON**. A file downloads. If key creation is blocked by an organisation policy, tell me the message.
5. In GitHub: repository **Settings > Secrets and variables > Actions > New repository secret**. Name `FIREBASE_SERVICE_ACCOUNT_SR_CASUALS`. Paste the **entire JSON file contents** as the value.
6. Delete the downloaded JSON file from your phone. **Never** paste it in chat, in the repository, or in any file under `public/`.

### A3. Deploy
1. Edit a file in GitHub (pencil icon) and **Commit changes** to `main`.
2. Open the repository **Actions** tab. The run "Deploy to Firebase Hosting" should turn green.
3. Open `https://sr-casuals.web.app` (and `https://sr-casuals.firebaseapp.com`). If your Hosting site has a different default address, use the one shown in Firebase console > Hosting.
4. The first time, Firebase Hosting must be enabled: Firebase console > **Build > Hosting > Get started**. You can skip the CLI steps it shows.

### A4. Rules are deployed separately
Paste `firestore.rules` into Firebase console > Firestore > Rules > **Publish**.
The GitHub Action does not deploy rules.

### A5. Editing on the phone
Use the GitHub website in desktop mode or the GitHub mobile app for small edits.
A phone code-editor app is fine for bigger edits; copy the finished file into GitHub afterwards.
When you report an error, send me the exact message and the file name, and I will send the whole corrected file.

## Testing after each deploy (2 minutes)
1. Home page shows brand, menu and sample cards.
2. Footer line reads "Firebase ready (sr-casuals) - not signed in".
3. `/editor-test.html` loads and the log shows the Fabric.js version.
4. `/admin` shows the placeholder only.


## Exact commands (NOT RUN - wait for your approval)

Only after the checks in `docs/TEST_REPORT.md` section 4 are done and you say "deploy":

**Route A (GitHub Action):** commit to `main`. Nothing else to type. (Hosting only.)

**Route B (Firebase CLI on a computer, or in Termux if it works - UNVERIFIED in Termux):**
```
npm install -g firebase-tools
firebase login --no-localhost
firebase use sr-casuals
firebase deploy --only hosting
firebase deploy --only firestore:rules
```
`firebase use sr-casuals` only selects the project; it creates nothing. Hosting site: https://sr-casuals.web.app.
Rules can alternatively be pasted into Firebase Console > Firestore Database > Rules > Publish.

Note: `firebase.json` has `cleanUrls: false`, so pages keep their `.html` addresses (for example `/admin.html`). That is what the website's links expect.

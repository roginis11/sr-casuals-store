# Android beginner guide (Termux)

I could not run any of this on your phone. Anything marked UNVERIFIED depends on your phone and the current Termux packages. If a command fails, copy the exact message and send it to me.

## 0. Install Termux
Install **Termux from F-Droid** (or the official Termux GitHub releases). The Google Play copy is old and may not work.

## 1. One-time setup in Termux
```
pkg update -y
pkg install -y nodejs python git curl unzip
termux-setup-storage
```
Allow the storage permission. (Package names are standard Termux packages: UNVERIFIED on your phone today.)

## 2. Get the project into Termux
Download `sr-casuals.zip` to your phone (it lands in the Downloads folder), then:
```
cd ~
unzip ~/storage/downloads/sr-casuals.zip
cd sr-casuals
ls
```
You should see `public`, `docs`, `tests`, `firestore.rules`, `firebase.json`.

## 3. Run the checks (no internet needed)
```
node tests/static-check.mjs
node --test tests/unit.test.mjs
```
Both should end with PASS / `# fail 0`. (`tests/e2e/run.py` and `tests/rules.test.mjs` need a computer; see docs/TEST_REPORT.md.)

## 4. Check the designer library addresses (needs internet)
```
node tests/verify-fabric.mjs --download
```
Read `docs/FABRIC_SETUP.md`.

## 5. Preview the website on your phone
```
python -m http.server 8080 --directory public
```
Leave Termux running. Open **Chrome** on the same phone and go to: `http://localhost:8080`
(`localhost` is already an allowed domain in Firebase sign-in.) Stop the server with `Ctrl+C` in Termux (volume-down + C).

Important: this preview uses your REAL Firebase project `sr-casuals`, so any account, product or order you create is real data. Use test names and delete them later.

## 6. Editing on the phone
Small edits: GitHub website / app. Bigger edits: any code-editor app. After editing, run step 3 again.

## 7. Deploying (do NOT do this until you approve)
See `docs/DEPLOYMENT_ANDROID.md`. Deployment has not been done by me.

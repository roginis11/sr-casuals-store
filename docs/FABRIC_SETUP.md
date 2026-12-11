# Fabric.js (the 2D designer library)

## What is configured
`public/assets/js/config.js` lists the addresses tried, in this order:
1. `assets/vendor/fabric.min.js` - your own copy on the same website (optional, most reliable)
2. `https://cdn.jsdelivr.net/npm/fabric@7.4.0/dist/index.min.js`
3. `https://cdn.jsdelivr.net/npm/fabric@7.4.0/dist/index.js`
4. `https://cdn.jsdelivr.net/npm/fabric@6.4.3/dist/index.js` (the address printed in Fabric's own README)

The loader accepts a file only if it really defines Fabric (Canvas, Rect, IText, image class). If all fail, the designer page shows a clear message and writes the list of failures to the browser console.

## What is VERIFIED and what is NOT
| Item | Status |
|---|---|
| Fabric.js is MIT licensed; newest version on npm is 7.4.0 | Verified from the npm page (2026-12-09) |
| Fabric 7 changed object origin to *center* (my code assumed *left/top* in two places) | Verified from the official 7.0 upgrade guide; **fixed** in this version |
| The three CDN addresses return a working file | **NOT VERIFIED.** This build environment has no internet and the search tool could not open them. The 6.4.3 address appears in Fabric's own README (so likely valid). |
| Touch behaviour on Android | **NOT TESTED** (needs your phone) |

## Check the addresses yourself (30 seconds, needs internet)
On a computer or in Termux (Node 18+):
```
node tests/verify-fabric.mjs
```
It prints OK / PROBLEM for each address, with file size and whether it really looks like Fabric.js.

## Recommended: keep your own copy (no dependence on a CDN)
```
node tests/verify-fabric.mjs --download
```
This saves the first good file as `public/assets/vendor/fabric.min.js`. Commit it with the project. The loader then uses it first.
If you prefer curl (Termux): `mkdir -p public/assets/vendor && curl -L -o public/assets/vendor/fabric.min.js https://cdn.jsdelivr.net/npm/fabric@7.4.0/dist/index.min.js` and then open the file's first lines (`head -c 300 public/assets/vendor/fabric.min.js`): it must start with JavaScript, not with `<!DOCTYPE html>` or `Not Found`.

## Do not upgrade blindly
Keep the pinned version. If you ever change it, rerun `tests/verify-fabric.mjs` and the phone checklist in `docs/PHONE_TEST_CHECKLIST.md`.

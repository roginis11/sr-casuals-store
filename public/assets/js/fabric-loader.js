/*
  SR CASUALS - loads Fabric.js (2D canvas editor library) on demand.
  Tries each address in config.js until one loads AND has the parts we use.
  Fabric.js is MIT licensed.
*/
import { FABRIC_URLS } from "./config.js";

function addScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.crossOrigin = "anonymous";
    s.onload = () => resolve();
    s.onerror = () => { s.remove(); reject(new Error("could not download")); };
    document.head.append(s);
  });
}

// Does the global look like Fabric.js with the parts the designer needs?
export function hasFabricApi(f) {
  return !!(f && f.Canvas && f.Rect && f.IText && (f.FabricImage || f.Image));
}

let pending = null;
export function loadFabric() {
  if (hasFabricApi(window.fabric)) return Promise.resolve(window.fabric);
  if (pending) return pending;
  pending = (async () => {
    const problems = [];
    for (const url of FABRIC_URLS) {
      try {
        await addScript(url);
        if (hasFabricApi(window.fabric)) return window.fabric;
        problems.push(url + " -> loaded but Fabric.js was not found");
        try { delete window.fabric; } catch (e) { window.fabric = undefined; }
      } catch (e) { problems.push(url + " -> " + e.message); }
    }
    pending = null;
    console.error("Fabric.js could not be loaded. Tried:\n" + problems.join("\n"));
    const err = new Error("The design editor could not be loaded (" + FABRIC_URLS.length + " sources tried). Check your internet connection and try again. If it keeps failing, tell the store owner: the editor file needs fixing.");
    err.details = problems;
    throw err;
  })();
  return pending;
}

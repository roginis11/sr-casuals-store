import { initLayout } from "../layout.js";
import { requireLogin, ensureProfile } from "../auth.js";
import { getProfile, saveProfile } from "../data.js";
import { validateProfile } from "../pricing.js";
import { $, h, clear, errorBox, loading, dbError, showNotice, withBusy } from "../utils.js";

const app = $("#app");
let user;

function field(id, label, attrs = {}) {
  return h("div", { class: "field" }, h("label", { for: id, text: label }), h("input", { class: "input", id, name: id, ...attrs }), h("div", { class: "err", id: id + "-err" }));
}

async function load() {
  loading(app);
  let profile;
  try { await ensureProfile(user); profile = await getProfile(user.uid); } catch (e) { errorBox(app, dbError(e), load); return; }
  const a = (profile && profile.defaultAddress) || {};
  const form = h("form", { novalidate: "", class: "stack", style: "max-width:520px" },
    h("div", { class: "field" }, h("label", { for: "email", text: "Email (cannot be changed)" }), h("input", { class: "input", id: "email", value: user.email, readonly: "", disabled: true })),
    field("fullName", "Full name", { type: "text", maxlength: "80", value: (profile && profile.fullName) || "" }),
    field("phone", "Phone", { type: "tel", maxlength: "20", value: (profile && profile.phone) || "" }),
    h("fieldset", {}, h("legend", { text: "Default delivery address (optional)" }),
      field("line1", "House / street", { type: "text", maxlength: "120", value: a.line1 || "" }),
      field("line2", "Area / landmark", { type: "text", maxlength: "120", value: a.line2 || "" }),
      field("city", "City", { type: "text", maxlength: "60", value: a.city || "" }),
      field("state", "State", { type: "text", maxlength: "60", value: a.state || "" }),
      field("pincode", "PIN code", { type: "text", inputmode: "numeric", maxlength: "6", value: a.pincode || "" })),
    h("button", { class: "btn", type: "submit" }, "Save profile"));
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    withBusy(form.querySelector("button[type=submit]"), async () => {
      showNotice(form, "");
      const v = {}; ["fullName", "phone", "line1", "line2", "city", "state", "pincode"].forEach((k) => (v[k] = form[k].value));
      const errs = validateProfile(v);
      if (v.pincode.trim() && !/^[0-9]{6}$/.test(v.pincode.trim())) errs.pincode = "Enter a 6-digit PIN code.";
      form.querySelectorAll(".err").forEach((e) => (e.textContent = ""));
      Object.entries(errs).forEach(([k, m]) => { const el = form.querySelector("#" + k + "-err"); if (el) el.textContent = m; });
      if (Object.keys(errs).length) return;
      const addr = { line1: v.line1.trim(), line2: v.line2.trim(), city: v.city.trim(), state: v.state.trim(), pincode: v.pincode.trim() };
      try { await saveProfile(user.uid, { fullName: v.fullName, phone: v.phone, defaultAddress: addr }); showNotice(form, "Profile saved.", "ok"); }
      catch (e) { showNotice(form, dbError(e)); }
    });
  });
  clear(app).append(h("h1", { text: "My profile" }), form);
}

initLayout("profile");
requireLogin().then((u) => { if (u) { user = u; load(); } });

"use strict";
// ====== INSTELLING ======
const TITLE_ID = "134357";
// ========================
const BASE = "https://" + TITLE_ID + ".playfabapi.com";
const $ = id => document.getElementById(id);
const store = window.sessionStorage;           // alleen het SessionTicket, nooit het wachtwoord
let mode = "login";

const ERR = {
  AccountNotFound: "Deze gebruikersnaam bestaat niet.",
  InvalidUsernameOrPassword: "Gebruikersnaam of wachtwoord klopt niet.",
  InvalidPassword: "Gebruikersnaam of wachtwoord klopt niet.",
  UsernameNotAvailable: "Deze gebruikersnaam is al bezet.",
  InvalidUsername: "Gebruikersnaam: 3 tot 20 tekens.",
  InvalidParams: "Controleer je invoer.",
  InvalidSessionTicket: "Je sessie is verlopen. Log opnieuw in.",
  NotAuthenticated: "Je sessie is verlopen. Log opnieuw in.",
  APIClientRequestRateLimitExceeded: "Even rustig aan, probeer het zo opnieuw."
};

async function pf(path, body, auth) {
  const headers = {"Content-Type": "application/json"};
  const t = store.getItem("ticket");
  if (auth && t) headers["X-Authorization"] = t;
  let res, data;
  try {
    res = await fetch(BASE + path, {method: "POST", headers, body: JSON.stringify(body || {})});
    data = await res.json();
  } catch (e) {
    throw new Error("Geen verbinding met de server. Controleer je internet en de Title ID.");
  }
  if (!res.ok || data.error) {
    if (data.error === "NotAuthenticated" || data.error === "InvalidSessionTicket") { store.clear(); }
    throw new Error(ERR[data.error] || data.errorMessage || "Er ging iets mis.");
  }
  return data.data;
}

function show(id) {
  ["viewAuth","viewMe","viewUser","viewMsg"].forEach(v => $(v).classList.toggle("hidden", v !== id));
}
function note(el, text, ok) { el.textContent = text; el.className = "msg " + (text ? (ok ? "ok" : "err") : ""); }
function fmtDate(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "" : "Lid sinds " + d.toLocaleDateString("nl-NL", {day:"numeric", month:"long", year:"numeric"});
}
function setAvatar(el, name, b64) {
  el.textContent = "";
  // avatar is base64 JPEG: alleen tekens die in base64 horen, anders tonen we de beginletter
  if (typeof b64 === "string" && b64.length < 100000 && /^[A-Za-z0-9+\/=]+$/.test(b64)) {
    const img = document.createElement("img");
    img.alt = "Avatar van " + name;
    img.src = "data:image/jpeg;base64," + b64;
    el.appendChild(img);
  } else {
    el.textContent = (name[0] || "?").toUpperCase();
  }
}
function setBio(el, text) {
  const t = (text || "").trim();
  el.textContent = t || "Deze speler heeft nog niets ingevuld.";
  el.classList.toggle("empty", !t);
}
const valid = (u, p) =>
  u.length < 3 || u.length > 20 ? "Gebruikersnaam: 3 tot 20 tekens." :
  p.length < 6 || p.length > 32 ? "Wachtwoord: 6 tot 32 tekens." : "";

// ---------- Inloggen / registreren ----------
function setMode(m) {
  mode = m;
  $("tabLogin").setAttribute("aria-selected", m === "login");
  $("tabRegister").setAttribute("aria-selected", m === "register");
  $("authSubmit").textContent = m === "login" ? "Inloggen" : "Account maken";
  $("password").autocomplete = m === "login" ? "current-password" : "new-password";
  $("authHint").textContent = m === "login"
    ? "Gebruik dezelfde gegevens als in de game."
    : "Kies een gebruikersnaam die niet je echte naam is. Je hebt geen e-mailadres nodig. Let op: wachtwoord vergeten kan nog niet, bewaar het goed.";
  note($("authMsg"), "");
}
$("tabLogin").onclick = () => setMode("login");
$("tabRegister").onclick = () => setMode("register");

$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  const u = $("username").value.trim(), p = $("password").value;
  const bad = valid(u, p);
  if (bad) return note($("authMsg"), bad);
  $("authSubmit").disabled = true;
  try {
    const r = mode === "login"
      ? await pf("/Client/LoginWithPlayFab", {TitleId: TITLE_ID, Username: u, Password: p})
      : await pf("/Client/RegisterPlayFabUser", {TitleId: TITLE_ID, Username: u, Password: p, RequireBothUsernameAndEmail: false, DisplayName: u});
    store.setItem("ticket", r.SessionTicket);
    $("password").value = "";
    location.hash = "";
    route();
  } catch (err) {
    note($("authMsg"), err.message);
  } finally { $("authSubmit").disabled = false; }
});

$("logoutBtn").onclick = () => { store.clear(); location.hash = ""; route(); };

// ---------- Eigen profiel ----------
async function loadMe() {
  const [acc, ud] = await Promise.all([
    pf("/Client/GetAccountInfo", {}, true),
    pf("/Client/GetUserData", {Keys: ["bio", "avatar"]}, true)
  ]);
  const info = acc.AccountInfo, name = info.Username || "";
  const d = ud.Data || {};
  $("meName").textContent = name;
  $("meSince").textContent = fmtDate(info.Created);
  setAvatar($("meAvatar"), name, d.avatar && d.avatar.Value);
  const bio = d.bio ? d.bio.Value : "";
  setBio($("meBio"), bio);
  $("bioInput").value = bio;
  $("bioCount").textContent = bio.length;
  note($("bioMsg"), "");
}
$("bioInput").addEventListener("input", () => $("bioCount").textContent = $("bioInput").value.length);
$("bioForm").addEventListener("submit", async e => {
  e.preventDefault();
  const bio = $("bioInput").value.trim().slice(0, 80);
  $("bioSave").disabled = true;
  try {
    await pf("/Client/UpdateUserData", {Data: {bio}, Permission: "Public"}, true);
    setBio($("meBio"), bio);
    note($("bioMsg"), "Bio opgeslagen.", true);
  } catch (err) { note($("bioMsg"), err.message); }
  finally { $("bioSave").disabled = false; }
});

// ---------- Publiek profiel ----------
async function loadUser(name) {
  const acc = await pf("/Client/GetAccountInfo", {Username: name}, true);
  const info = acc.AccountInfo;
  // alleen deze velden worden getoond: gebruikersnaam, lid sinds, bio, avatar
  const ud = await pf("/Client/GetUserData", {PlayFabId: info.PlayFabId, Keys: ["bio", "avatar"]}, true);
  const d = ud.Data || {}, shown = info.Username || name;
  $("uName").textContent = shown;
  $("uSince").textContent = fmtDate(info.Created);
  setAvatar($("uAvatar"), shown, d.avatar && d.avatar.Value);
  setBio($("uBio"), d.bio && d.bio.Value);
}

// ---------- Routing ----------
async function route() {
  const loggedIn = !!store.getItem("ticket");
  $("logoutBtn").classList.toggle("hidden", !loggedIn);
  $("searchForm").classList.toggle("hidden", !loggedIn);
  if (!loggedIn) { setMode(mode); return show("viewAuth"); }
  const m = location.hash.match(/^#speler\/(.+)$/);
  try {
    if (m) { await loadUser(decodeURIComponent(m[1])); show("viewUser"); }
    else   { await loadMe(); show("viewMe"); }
  } catch (err) {
    if (!store.getItem("ticket")) return route();   // sessie verlopen
    $("viewMsgText").textContent = err.message === ERR.AccountNotFound
      ? "Deze speler is niet gevonden." : err.message;
    show("viewMsg");
  }
}
$("searchForm").addEventListener("submit", e => {
  e.preventDefault();
  const q = $("searchInput").value.trim();
  if (q) location.hash = "#speler/" + encodeURIComponent(q);
});
$("home").addEventListener("click", () => { if (!location.hash) route(); });
window.addEventListener("hashchange", route);
route();

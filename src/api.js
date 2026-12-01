const TITLE_ID = "134357";
const BASE = `https://${TITLE_ID}.playfabapi.com`;
const STORAGE_KEY = "retix.session";

export function loadSession() {
  const raw = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    if (!session?.sessionTicket) return null;
    return session;
  } catch {
    return null;
  }
}

export function saveSession(session, remember) {
  const json = JSON.stringify(session);
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
  (remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, json);
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
}

export async function playfab(path, body, ticket) {
  const headers = { "Content-Type": "application/json" };
  if (ticket) headers["X-Authorization"] = ticket;

  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ TitleId: TITLE_ID, ...body }),
    });
  } catch {
    throw new Error("Could not reach PlayFab. Check your connection and try again.");
  }

  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.error) {
    throw new Error(friendlyError(json));
  }
  return json.data;
}

function friendlyError(json) {
  const details = json.errorDetails
    ? Object.values(json.errorDetails).flat().filter(Boolean).join(" ")
    : "";
  const message = details || json.errorMessage || "Something went wrong.";
  if (/InvalidUsernameOrPassword/i.test(json.error || "") || /invalid username or password/i.test(message)) {
    return "Username or password is wrong.";
  }
  if (/UsernameNotAvailable|NameNotAvailable/i.test(json.error || "")) {
    return "That username is already taken.";
  }
  if (/AccountBanned/i.test(json.error || "")) {
    return "This account is banned.";
  }
  return message;
}

export function register({ username, password, email }) {
  const body = {
    Username: username,
    Password: password,
    DisplayName: username,
    RequireBothUsernameAndEmail: false,
  };
  if (email) body.Email = email;
  return playfab("/Client/RegisterPlayFabUser", body);
}

export function login({ username, password }) {
  return playfab("/Client/LoginWithPlayFab", { Username: username, Password: password });
}

export function getAccount(ticket) {
  return playfab("/Client/GetAccountInfo", {}, ticket);
}

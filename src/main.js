import { clearSession, getAccount, loadSession, login, register, saveSession } from "./api.js";

const views = {
  login: document.querySelector("#view-login"),
  signup: document.querySelector("#view-signup"),
  profile: document.querySelector("#view-profile"),
};

const navLogin = document.querySelector("#nav-login");
const navSignup = document.querySelector("#nav-signup");
const navLogout = document.querySelector("#nav-logout");

const loginForm = document.querySelector("#login-form");
const signupForm = document.querySelector("#signup-form");
const loginStatus = document.querySelector("#login-status");
const signupStatus = document.querySelector("#signup-status");
const profileStatus = document.querySelector("#profile-status");
const profileBody = document.querySelector("#profile-body");

let session = loadSession();

navLogout.addEventListener("click", () => {
  session = null;
  clearSession();
  location.hash = "#/login";
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(loginForm);
  const username = String(data.get("username") ?? "").trim();
  const password = String(data.get("password") ?? "");
  const remember = data.get("remember") === "on";
  const problem = validate(username, password);
  if (problem) return setStatus(loginStatus, problem, true);

  await submit(loginForm, loginStatus, async () => {
    const result = await login({ username, password });
    rememberSession(result, username, remember);
    location.hash = "#/profile";
  });
});

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = new FormData(signupForm);
  const username = String(data.get("username") ?? "").trim();
  const password = String(data.get("password") ?? "");
  const confirm = String(data.get("confirm") ?? "");
  const email = String(data.get("email") ?? "").trim();
  const problem = validate(username, password);
  if (problem) return setStatus(signupStatus, problem, true);
  if (password !== confirm) return setStatus(signupStatus, "Passwords do not match.", true);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return setStatus(signupStatus, "That email does not look right.", true);
  }

  await submit(signupForm, signupStatus, async () => {
    const result = await register({ username, password, email });
    rememberSession(result, username, true);
    signupForm.reset();
    location.hash = "#/profile";
  });
});

window.addEventListener("hashchange", render);
render();

function rememberSession(result, username, remember) {
  session = {
    sessionTicket: result.SessionTicket,
    playFabId: result.PlayFabId,
    username,
  };
  saveSession(session, remember);
}

function validate(username, password) {
  if (!/^[A-Za-z0-9]{3,20}$/.test(username)) {
    return "Username must be 3–20 letters or numbers.";
  }
  if (password.length < 6 || password.length > 32) {
    return "Password must be 6–32 characters.";
  }
  return "";
}

async function submit(form, status, action) {
  setStatus(status, "Please wait…");
  form.querySelector("button[type=submit]").disabled = true;
  try {
    await action();
    setStatus(status, "");
  } catch (error) {
    setStatus(status, error.message || "Something went wrong.", true);
  } finally {
    form.querySelector("button[type=submit]").disabled = false;
  }
}

function setStatus(node, message, isError = false) {
  node.textContent = message;
  node.classList.toggle("error", isError && Boolean(message));
}

function show(name) {
  for (const [key, view] of Object.entries(views)) {
    view.hidden = key !== name;
  }
  const signedIn = Boolean(session?.sessionTicket);
  navLogin.hidden = signedIn;
  navSignup.hidden = signedIn;
  navLogout.hidden = !signedIn;
  document.querySelectorAll(".nav a").forEach((link) => {
    link.classList.toggle("active", link.getAttribute("href") === `#/${name}`);
  });
}

async function render() {
  const route = (location.hash || "#/login").replace("#/", "");
  if (route === "signup") {
    show("signup");
    return;
  }
  if (route === "profile") {
    show("profile");
    await loadProfile();
    return;
  }
  show("login");
}

async function loadProfile() {
  profileBody.hidden = true;
  if (!session?.sessionTicket) {
    location.hash = "#/login";
    return;
  }
  setStatus(profileStatus, "Loading account…");
  try {
    const data = await getAccount(session.sessionTicket);
    const info = data.AccountInfo;
    const name = info.TitleInfo?.DisplayName || info.Username || session.username;
    document.querySelector("#display-name").textContent = name;
    document.querySelector("#handle").textContent = info.Username ? `@${info.Username}` : "";
    document.querySelector("#avatar").textContent = (name || "?").slice(0, 1).toUpperCase();
    document.querySelector("#fact-username").textContent = info.Username || "—";
    document.querySelector("#fact-id").textContent = info.PlayFabId || session.playFabId;
    document.querySelector("#fact-created").textContent = formatDate(info.Created);
    document.querySelector("#fact-login").textContent = formatDate(info.TitleInfo?.LastLogin);
    setStatus(profileStatus, "");
    profileBody.hidden = false;
  } catch (error) {
    session = null;
    clearSession();
    setStatus(profileStatus, `${error.message} Please log in again.`, true);
    show("profile");
  }
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

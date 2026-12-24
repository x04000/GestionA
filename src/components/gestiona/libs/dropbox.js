import { translate } from "../../../i18n/core";
import { getCloudKey } from "./cloud-keys";
import { addObject, deleteObject, getObjectById } from "./idb";

const AUTHORIZE_URL = "https://www.dropbox.com/oauth2/authorize";
const TOKEN_URL = "https://api.dropboxapi.com/oauth2/token";
const API_URL = "https://api.dropboxapi.com/2";
const CONTENT_URL = "https://content.dropboxapi.com/2";
const SCOPES =
  "account_info.read files.metadata.read files.content.read files.content.write";
const VAULT_PATH = "/gestiona-vault.json";
const SESSION_ID = "dropbox-session";
const PENDING_LOGIN_KEY = "gestiona-dropbox-login";

let accessToken = null;
let loginResult = null;

const base64Url = (bytes) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const randomText = () => base64Url(crypto.getRandomValues(new Uint8Array(48)));
/** Address of the app, with its folder if it has one and a final slash. */
export const redirectUri = () => new URL(".", window.location.href).href;

const failure = (key, code) =>
  Object.assign(new Error(translate(key)), { code });

/** Leaves the page. Dropbox returns to the root address with a code. */
export async function startDropboxLogin() {
  const verifier = randomText();
  const state = randomText();
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  localStorage.setItem(PENDING_LOGIN_KEY, JSON.stringify({ verifier, state }));
  const params = new URLSearchParams({
    client_id: getCloudKey("dropbox"),
    response_type: "code",
    token_access_type: "offline",
    code_challenge: base64Url(new Uint8Array(digest)),
    code_challenge_method: "S256",
    redirect_uri: redirectUri(),
    scope: SCOPES,
    state,
  });
  window.location.assign(`${AUTHORIZE_URL}?${params}`);
}

async function requestTokens(values) {
  let response;
  try {
    response = await fetch(TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({
        client_id: getCloudKey("dropbox"),
        ...values,
      }),
    });
  } catch {
    throw failure("dropbox.requestError");
  }
  // 400 and 401 mean the permission was withdrawn; the rest is temporary.
  if (response.status === 400 || response.status === 401)
    throw failure("dropbox.expired", "expired");
  if (!response.ok) throw failure("dropbox.requestError");
  const tokens = await response.json();
  accessToken = {
    value: tokens.access_token,
    expires: Date.now() + (Number(tokens.expires_in) - 60) * 1000,
  };
  return tokens;
}

async function readLoginResult() {
  const params = new URLSearchParams(window.location.search);
  const state = params.get("state");
  const pending = JSON.parse(localStorage.getItem(PENDING_LOGIN_KEY) || "null");
  if (!state || state !== pending?.state) return { error: "" };
  localStorage.removeItem(PENDING_LOGIN_KEY);
  window.history.replaceState(null, "", window.location.pathname);
  const code = params.get("code");
  if (!code) return { error: translate("dropbox.denied") };
  try {
    const tokens = await requestTokens({
      grant_type: "authorization_code",
      code,
      code_verifier: pending.verifier,
      redirect_uri: redirectUri(),
    });
    // Its folder only holds the encrypted copy, so this token opens no data.
    await addObject("device", {
      id: SESSION_ID,
      refreshToken: tokens.refresh_token,
    });
    return { error: "" };
  } catch (cause) {
    console.error("No se pudo completar el acceso a Dropbox", cause);
    return { error: translate("dropbox.denied") };
  }
}

/** Finishes a login that has just come back. Safe to call many times. */
export const finishDropboxLogin = () => (loginResult ??= readLoginResult());

export async function hasDropboxSession() {
  await finishDropboxLogin();
  return Boolean(await getObjectById("device", SESSION_ID));
}

export async function forgetDropboxSession({ revoke = false } = {}) {
  if (revoke)
    await call(`${API_URL}/auth/token/revoke`).catch((cause) =>
      console.warn("Dropbox no ha confirmado la desvinculación", cause),
    );
  accessToken = null;
  await deleteObject("device", SESSION_ID);
}

async function getAccessToken() {
  if (accessToken && accessToken.expires > Date.now()) return accessToken.value;
  const session = await getObjectById("device", SESSION_ID);
  if (!session) throw failure("dropbox.expired", "expired");
  await requestTokens({
    grant_type: "refresh_token",
    refresh_token: session.refreshToken,
  });
  return accessToken.value;
}

async function call(url, { headers, body } = {}, retry = true) {
  const token = await getAccessToken();
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, ...headers },
      body,
    });
  } catch {
    throw failure("dropbox.requestError");
  }
  if (response.ok) return response;
  if (response.status === 401) {
    accessToken = null;
    if (retry) return call(url, { headers, body }, false);
    throw failure("dropbox.expired", "expired");
  }
  const summary =
    response.status === 409
      ? ((await response.json()).error_summary ?? "")
      : "";
  if (summary.includes("not_found"))
    throw failure("dropbox.noVault", "not-found");
  if (summary.includes("conflict"))
    throw failure("dropbox.requestError", "conflict");
  throw failure("dropbox.requestError");
}

const callJson = (path, value) =>
  call(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });

/** Version of the stored copy, or null when there is none. */
export async function getDropboxRevision() {
  try {
    const response = await callJson("/files/get_metadata", {
      path: VAULT_PATH,
    });
    return (await response.json()).rev;
  } catch (cause) {
    if (cause.code === "not-found") return null;
    throw cause;
  }
}

export async function downloadDropboxVault() {
  const response = await call(`${CONTENT_URL}/files/download`, {
    headers: { "Dropbox-API-Arg": JSON.stringify({ path: VAULT_PATH }) },
  });
  return response.text();
}

/** Fails with code "conflict" if another device wrote after `revision`. */
export async function uploadDropboxVault(contents, revision) {
  const mode = revision
    ? { ".tag": "update", update: revision }
    : { ".tag": "add" };
  const response = await call(`${CONTENT_URL}/files/upload`, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Dropbox-API-Arg": JSON.stringify({
        path: VAULT_PATH,
        mode,
        strict_conflict: true,
        mute: true,
      }),
    },
    body: contents,
  });
  return (await response.json()).rev;
}

export const deleteDropboxVault = () =>
  callJson("/files/delete_v2", { path: VAULT_PATH });

export async function getDropboxEmail() {
  const response = await call(`${API_URL}/users/get_current_account`);
  return (await response.json()).email ?? "";
}

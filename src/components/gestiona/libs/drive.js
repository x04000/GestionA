import { translate } from "../../../i18n/core";

const GOOGLE_SCRIPT = "https://accounts.google.com/gsi/client";
const APPDATA_SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const DRIVE_SCOPE = `openid email profile ${APPDATA_SCOPE}`;
const DRIVE_FILENAME = "gestiona-vault.json";
const FILES_URL = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

export const DRIVE_CONNECTED_KEY = "gestiona-drive-sync-enabled";

let scriptPromise = null;
// Kept in memory only, so locking the vault does not force a new Google sign-in.
let session = null;

export function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GOOGLE_SCRIPT;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      scriptPromise = null;
      reject(new Error(translate("drive.loadError")));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export const getSessionToken = () =>
  session && session.expires > Date.now() ? session.token : "";

export function endSession({ revoke = false } = {}) {
  if (revoke && session)
    window.google?.accounts?.oauth2.revoke(session.token, () => {});
  session = null;
}

export async function requestToken(
  clientId,
  { firstTime = false, hint = "" } = {},
) {
  await loadGoogleIdentity();
  const { oauth2 } = window.google.accounts;
  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      login_hint: hint || undefined,
      callback: (result) => {
        if (result.error || !result.access_token) {
          reject(new Error(translate("drive.denied")));
          return;
        }
        if (!oauth2.hasGrantedAllScopes(result, APPDATA_SCOPE)) {
          reject(new Error(translate("drive.scopeMissing")));
          return;
        }
        session = {
          token: result.access_token,
          expires: Date.now() + (Number(result.expires_in) - 60) * 1000,
        };
        resolve(result.access_token);
      },
      error_callback: () => reject(new Error(translate("drive.denied"))),
    });
    client.requestAccessToken({ prompt: firstTime ? "consent" : "" });
  });
}

async function driveRequest(token, url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...options.headers },
  });
  if (response.ok) return response;
  const error = new Error(
    translate(response.status === 401 ? "drive.expired" : "drive.requestError"),
  );
  error.status = response.status;
  throw error;
}

export async function findDriveFile(token) {
  const query = encodeURIComponent(`name = '${DRIVE_FILENAME}'`);
  const response = await driveRequest(
    token,
    `${FILES_URL}?spaces=appDataFolder&q=${query}&fields=files(id)`,
  );
  return (await response.json()).files?.[0] ?? null;
}

export async function downloadDriveFile(token, fileId) {
  const response = await driveRequest(
    token,
    `${FILES_URL}/${encodeURIComponent(fileId)}?alt=media`,
  );
  return response.text();
}

export async function uploadDriveFile(token, file, contents) {
  if (file?.id) {
    await driveRequest(
      token,
      `${UPLOAD_URL}/${encodeURIComponent(file.id)}?uploadType=media`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: contents,
      },
    );
    return;
  }
  const boundary = `gestiona_${crypto.randomUUID()}`;
  const metadata = JSON.stringify({
    name: DRIVE_FILENAME,
    parents: ["appDataFolder"],
    mimeType: "application/json",
  });
  const part = "Content-Type: application/json; charset=UTF-8\r\n\r\n";
  await driveRequest(token, `${UPLOAD_URL}?uploadType=multipart&fields=id`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body: `--${boundary}\r\n${part}${metadata}\r\n--${boundary}\r\n${part}${contents}\r\n--${boundary}--`,
  });
}

export async function deleteDriveFile(token, fileId) {
  await driveRequest(token, `${FILES_URL}/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
  });
}

export async function getGoogleProfile(token) {
  const response = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) return null;
  const { name, email, picture } = await response.json();
  return { name, email, picture };
}

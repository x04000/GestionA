/**
 * Public identifiers of the Dropbox and Google apps. The person's own key wins
 * over the one built into the site. They live outside the vault because the
 * first screen and the return from Dropbox need them before the PIN.
 */
const services = {
  dropbox: {
    storage: "gestiona-dropbox-app-key",
    builtIn: (import.meta.env.VITE_DROPBOX_APP_KEY ?? "").trim(),
    pattern: /^[a-z0-9]{8,40}$/i,
  },
  drive: {
    storage: "gestiona-google-client-id",
    builtIn: (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "").trim(),
    pattern: /^[\w-]+\.apps\.googleusercontent\.com$/i,
  },
};

export const getOwnKey = (service) =>
  localStorage.getItem(services[service].storage) ?? "";
export const getCloudKey = (service) =>
  getOwnKey(service) || services[service].builtIn;
export const hasBuiltInKey = (service) => Boolean(services[service].builtIn);
export const isValidKey = (service, key) => services[service].pattern.test(key);

export function setOwnKey(service, key) {
  if (key) localStorage.setItem(services[service].storage, key);
  else localStorage.removeItem(services[service].storage);
}

export const clearOwnKeys = () =>
  Object.keys(services).forEach((service) => setOwnKey(service, ""));

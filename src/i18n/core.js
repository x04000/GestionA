import es from "./locales/es.json";

const STORAGE_KEY = "gestiona-language";
const loaders = import.meta.glob(["./locales/*.json", "!./locales/es.json"], {
  import: "default",
});

export const languages = [
  { code: "es", name: "Español", locale: "es-ES" },
  { code: "en", name: "English", locale: "en-GB" },
  { code: "ca", name: "Català", locale: "ca-ES" },
  { code: "gl", name: "Galego", locale: "gl-ES" },
  { code: "eu", name: "Euskara", locale: "eu-ES" },
  { code: "fr", name: "Français", locale: "fr-FR" },
  { code: "pt", name: "Português", locale: "pt-PT" },
  { code: "de", name: "Deutsch", locale: "de-DE" },
  { code: "it", name: "Italiano", locale: "it-IT" },
  { code: "ja", name: "日本語", locale: "ja-JP" },
  { code: "zh", name: "简体中文", locale: "zh-CN" },
  { code: "ru", name: "Русский", locale: "ru-RU" },
];

const baseOf = (tag) => tag.toLowerCase().split("-")[0];
const browserTags = () => navigator.languages ?? [navigator.language];
const lookup = (dictionary, key) =>
  key.split(".").reduce((node, part) => node?.[part], dictionary);

function localeFor(code) {
  return (
    browserTags().find((tag) => baseOf(tag) === code && tag.includes("-")) ??
    languages.find((language) => language.code === code).locale
  );
}

const toDate = (value) =>
  value instanceof Date ? value : new Date(`${value}T12:00:00`);

function createI18n(lang, dictionary) {
  const locale = localeFor(lang);
  // Some browsers have no Galician, Catalan or Basque dates. Without a second
  // choice they would use the language of the browser itself.
  const formats = ["gl", "ca", "eu"].includes(lang)
    ? [locale, "es-ES"]
    : locale;
  const plurals = new Intl.PluralRules(formats);
  const number = new Intl.NumberFormat(formats);
  const relative = new Intl.RelativeTimeFormat(formats, { numeric: "auto" });

  const t = (key, values = {}) => {
    let message = lookup(dictionary, key) ?? lookup(es, key) ?? key;
    if (typeof message === "object")
      message = message[plurals.select(values.count)] ?? message.other;
    return message.replace(/\{(\w+)\}/g, (match, name) => {
      const value = values[name];
      if (value === undefined) return match;
      return typeof value === "number" ? number.format(value) : value;
    });
  };

  return {
    lang,
    locale,
    t,
    money: (amount, currency = "EUR", options) =>
      new Intl.NumberFormat(formats, {
        style: "currency",
        currency,
        ...options,
      }).format(Number(amount) || 0),
    date: (
      value,
      options = { day: "numeric", month: "short", year: "numeric" },
    ) => new Intl.DateTimeFormat(formats, options).format(toDate(value)),
    relativeDay: (value) => {
      const today = new Date();
      today.setHours(12, 0, 0, 0);
      return relative.format(
        Math.round((toDate(value) - today) / 86400000),
        "day",
      );
    },
  };
}

let current = createI18n("es", es);

/** For modules outside React. Components use useI18n so they re-render. */
export const translate = (key, values) => current.t(key, values);

export function detectLanguage() {
  const known = (code) => languages.some((language) => language.code === code);
  const stored = localStorage.getItem(STORAGE_KEY);
  if (known(stored)) return stored;
  return browserTags().map(baseOf).find(known) ?? "en";
}

export async function loadLanguage(code) {
  const dictionary =
    code === "es" ? es : await loaders[`./locales/${code}.json`]();
  current = createI18n(code, dictionary);
  return current;
}

export const loadInitialLanguage = () =>
  loadLanguage(detectLanguage()).catch(() => current);

export const rememberLanguage = (code) =>
  localStorage.setItem(STORAGE_KEY, code);

const regionCurrencies = {
  US: "USD",
  GB: "GBP",
  JP: "JPY",
  CN: "CNY",
  RU: "RUB",
  BR: "BRL",
  CH: "CHF",
  MX: "MXN",
  AR: "ARS",
  CO: "COP",
  CL: "CLP",
};

export function currencyForLocale(locale) {
  try {
    const { region } = new Intl.Locale(locale).maximize();
    return regionCurrencies[region] ?? "EUR";
  } catch {
    return "EUR";
  }
}

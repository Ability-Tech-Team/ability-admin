import { APP_DATE_FORMATS, APP_LANGUAGES } from "@/src/services/appConfiguration";

export type ChoiceOption = { value: string; label: string };

/** A stored value the list doesn't offer stays choosable, so the select still shows it. */
function withCurrent(options: ChoiceOption[], current: string): ChoiceOption[] {
  return current && !options.some((option) => option.value === current) ? [{ value: current, label: current }, ...options] : options;
}

function displayName(locale: string, type: "language" | "currency", code: string): string | undefined {
  try {
    return new Intl.DisplayNames([locale], { type }).of(code);
  } catch {
    return undefined;
  }
}

/** The apps' languages, each named in its own language ("English", "العربية"). */
export function languageOptions(current: string): ChoiceOption[] {
  return withCurrent(
    APP_LANGUAGES.map((code) => ({ value: code, label: displayName(code, "language", code) ?? code })),
    current,
  );
}

export function dateFormatOptions(current: string): ChoiceOption[] {
  return withCurrent(
    APP_DATE_FORMATS.map((format) => ({ value: format, label: format })),
    current,
  );
}

/** Every ISO 4217 currency the browser knows, as "EGP — Egyptian Pound" in the page's language. */
export function currencyOptions(locale: string, current: string): ChoiceOption[] {
  const codes = Intl.supportedValuesOf("currency");
  return withCurrent(
    codes.map((code) => {
      const name = displayName(locale, "currency", code);
      return { value: code, label: name && name !== code ? `${code} — ${name}` : code };
    }),
    current,
  );
}

/** Every IANA time zone the browser knows. */
export function timezoneOptions(current: string): ChoiceOption[] {
  return withCurrent(
    Intl.supportedValuesOf("timeZone").map((zone) => ({ value: zone, label: zone })),
    current,
  );
}

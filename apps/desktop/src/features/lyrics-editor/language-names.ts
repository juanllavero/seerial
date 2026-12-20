/** "es" → "Español", in the language of the app. */
export function languageName(code: string, appLanguage: string): string {
  try {
    const name = new Intl.DisplayNames([appLanguage], { type: 'language' }).of(code);
    if (name && name !== code) return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    // A code the browser does not know
  }
  return code;
}

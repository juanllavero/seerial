/**
 * The language of an app that the user has not chosen one for: the first of the system languages
 * the app has ("es-MX" is served by "es-ES"), or English.
 */
export const resolveAppLanguage = (
    systemLanguages: readonly string[],
    appLanguages: readonly string[],
): string => {
    const base = (code: string) => code.toLowerCase().split(/[-_]/)[0];
    for (const system of systemLanguages) {
        const match =
            appLanguages.find((language) => language.toLowerCase() === system.toLowerCase()) ??
            appLanguages.find((language) => base(language) === base(system));
        if (match) return match;
    }
    return "en";
};

/** Clarify English financial idioms before machine translation. Originals remain untouched. */
export function financialTranslationInput(text: string, sourceLanguage: string, targetLocale: string) {
  if (sourceLanguage !== "en" || targetLocale !== "es") return text;
  return text
    .replace(/\btariff dodging\b/gi, "tariff evasion")
    .replace(/\bslapped new tariffs\b/gi, "imposed new tariffs")
    .replace(/\bgame plan\b/gi, "strategy")
    .replace(/\bweighs (?=(?:tighter|stricter|new) (?:export |trade )?(?:controls|restrictions|tariffs))/gi, "is considering ");
}

export function financialTranslationOutput(text: string, original: string, sourceLanguage: string, targetLocale: string) {
  if (sourceLanguage !== "en" || targetLocale !== "es") return text;
  let result = original.match(/\btariffs?\b/i) ? text.replace(/\btarifas\b/gi, "aranceles") : text;
  result = result.replace(/\blas nuevas aranceles\b/gi, "los nuevos aranceles");
  // Preserve the proper name when its two parts are reordered as ordinary words.
  result = original.includes("Faisal Islam") ? result.replace(/Islam Faisal/g, "Faisal Islam") : result;
  return result;
}

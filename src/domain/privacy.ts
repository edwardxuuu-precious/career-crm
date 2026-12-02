export interface PrivacyMatch {
  label: string;
  excerpt: string;
}

export function findPrivacyWarnings(
  _text: string,
  _extraKeywords: readonly string[] = []
): PrivacyMatch[] {
  throw new Error("Not implemented: findPrivacyWarnings");
}

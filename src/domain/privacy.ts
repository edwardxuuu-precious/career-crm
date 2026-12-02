export interface PrivacyMatch {
  label: string;
  excerpt: string;
}

const MOBILE_PHONE_RE = /(?<!\d)1[3-9]\d{9}(?!\d)/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

function pushUniqueMatch(
  matches: PrivacyMatch[],
  seen: Set<string>,
  label: string,
  excerpt: string
): void {
  const key = `${label}\0${excerpt}`;
  if (seen.has(key)) return;
  seen.add(key);
  matches.push({ label, excerpt });
}

/**
 * Scan text for generic PII patterns (mainland mobile numbers and emails)
 * plus caller-supplied sensitive keywords.
 */
export function findPrivacyWarnings(
  text: string,
  extraKeywords: readonly string[] = []
): PrivacyMatch[] {
  if (!text) return [];

  const matches: PrivacyMatch[] = [];
  const seen = new Set<string>();

  for (const match of text.matchAll(MOBILE_PHONE_RE)) {
    if (match[0]) {
      pushUniqueMatch(matches, seen, "手机号", match[0]);
    }
  }

  for (const match of text.matchAll(EMAIL_RE)) {
    if (match[0]) {
      pushUniqueMatch(matches, seen, "邮箱地址", match[0]);
    }
  }

  const lowerText = text.toLowerCase();
  const seenKeywords = new Set<string>();

  for (const rawKeyword of extraKeywords) {
    const keyword = rawKeyword.trim();
    if (!keyword) continue;

    const lowerKeyword = keyword.toLowerCase();
    if (seenKeywords.has(lowerKeyword)) continue;
    seenKeywords.add(lowerKeyword);

    const idx = lowerText.indexOf(lowerKeyword);
    if (idx !== -1) {
      pushUniqueMatch(
        matches,
        seen,
        "自定义敏感词",
        text.slice(idx, idx + keyword.length)
      );
    }
  }

  return matches;
}

export interface CompanyAvatar {
  initials: string;
  bg: string;
  fg: string;
}

const CITY_PREFIX_RE =
  /^(?:深圳市?|北京市?|上海市?|杭州市?|广州市?|成都市?|苏州市?|武汉市?|南京市?|西安市?)/;

const AVATAR_PALETTE: readonly { bg: string; fg: string }[] = [
  { bg: "#EEF2F6", fg: "#334155" },
  { bg: "#EEF2FF", fg: "#3730A3" },
  { bg: "#ECFEFF", fg: "#155E75" },
  { bg: "#F0FDF4", fg: "#166534" },
  { bg: "#FEF3C7", fg: "#92400E" },
  { bg: "#FFF1F2", fg: "#9F1239" },
  { bg: "#F5F3FF", fg: "#5B21B6" },
  { bg: "#F3F4F6", fg: "#374151" },
];

function extractInitials(company: string): string {
  const trimmed = company.trim();
  if (!trimmed) return "?";

  const withoutCity = trimmed.replace(CITY_PREFIX_RE, "").trim();
  const base = withoutCity.length >= 2 ? withoutCity : trimmed;

  if (/^[A-Za-z0-9]/.test(base)) {
    const ascii = base.replace(/[^A-Za-z0-9]/g, "");
    if (ascii.length >= 2) {
      return ascii.slice(0, 2).toUpperCase();
    }
    if (ascii.length === 1) {
      return ascii.toUpperCase();
    }
  }

  const chars = Array.from(base.replace(/\s+/g, ""));
  return chars.slice(0, 2).join("") || "?";
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const FALLBACK_TONE = { bg: "#EEF2F6", fg: "#334155" } as const;

export function getCompanyAvatar(company: string): CompanyAvatar {
  const normalized = company.trim() || "?";
  const idx = hashString(normalized) % AVATAR_PALETTE.length;
  const tone = AVATAR_PALETTE[idx] ?? FALLBACK_TONE;
  return {
    initials: extractInitials(normalized),
    bg: tone.bg,
    fg: tone.fg,
  };
}

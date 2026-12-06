export interface CookieConsentState {
  analytics: boolean;
  marketing: boolean;
  decided: boolean;
  updatedAt: string;
}

const CONSENT_STORAGE_KEY = "raqeem_cookie_consent_v1";
export const CONSENT_UPDATED_EVENT = "raqeem:consent-updated";

export const DEFAULT_CONSENT_STATE: CookieConsentState = {
  analytics: false,
  marketing: false,
  decided: false,
  updatedAt: "",
};

export function readCookieConsent(): CookieConsentState {
  if (typeof window === "undefined") return DEFAULT_CONSENT_STATE;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT_STATE;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    return {
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
      decided: Boolean(parsed.decided),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return DEFAULT_CONSENT_STATE;
  }
}

export function saveCookieConsent(next: {
  analytics: boolean;
  marketing: boolean;
}): CookieConsentState {
  const state: CookieConsentState = {
    analytics: Boolean(next.analytics),
    marketing: Boolean(next.marketing),
    decided: true,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / private mode errors
    }
    window.dispatchEvent(
      new CustomEvent<CookieConsentState>(CONSENT_UPDATED_EVENT, {
        detail: state,
      }),
    );
  }

  return state;
}

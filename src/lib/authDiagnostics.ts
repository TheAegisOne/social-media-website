export interface RuntimeAuthOriginInfo {
  origin: string;
  hostname: string;
  protocol: string;
  isInIframe: boolean;
}

export interface ParsedAuthError {
  code: string | null;
  message: string;
  isUnauthorizedDomain: boolean;
  isPopupBlockedOrUnsupported: boolean;
  runtime: RuntimeAuthOriginInfo;
}

export function getRuntimeAuthOrigin(): RuntimeAuthOriginInfo {
  if (typeof window === 'undefined') {
    return {
      origin: '',
      hostname: '',
      protocol: '',
      isInIframe: false,
    };
  }

  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    // Cross-origin frame access throws SecurityError when embedded in an iframe
    isInIframe = true;
  }

  return {
    origin: window.location.origin,
    hostname: window.location.hostname,
    protocol: window.location.protocol,
    isInIframe,
  };
}

export function getFirebaseAuthErrorCode(err: unknown): string | null {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  return match ? match[1] : null;
}

export function parseFirebaseAuthError(err: unknown, fallback = 'Authentication failed.'): ParsedAuthError {
  const runtime = getRuntimeAuthOrigin();
  const code = getFirebaseAuthErrorCode(err);

  if (code === 'auth/unauthorized-domain') {
    console.warn('[SocialPilot AI Auth] Firebase auth/unauthorized-domain detected.', {
      origin: runtime.origin,
      hostname: runtime.hostname,
      isInIframe: runtime.isInIframe,
    });
    return {
      code,
      message: `Google sign-in is blocked because the current runtime hostname (${runtime.hostname || 'unknown'}) is not in Firebase Authentication Authorized Domains.`,
      isUnauthorizedDomain: true,
      isPopupBlockedOrUnsupported: false,
      runtime,
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      code,
      message: runtime.isInIframe
        ? 'The sign-in popup was blocked inside the preview iframe. Allow popups for this preview, open the app directly in a new browser tab, or sign in with Email & Password.'
        : 'The Google sign-in popup was blocked by your browser. Allow popups for this site or sign in with Email & Password.',
      isUnauthorizedDomain: false,
      isPopupBlockedOrUnsupported: true,
      runtime,
    };
  }

  if (code === 'auth/operation-not-supported-in-this-environment') {
    return {
      code,
      message:
        'Google popup sign-in is restricted by this embedded preview environment. Open the preview URL directly in a standalone browser tab or sign in with Email & Password.',
      isUnauthorizedDomain: false,
      isPopupBlockedOrUnsupported: true,
      runtime,
    };
  }

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      message: 'Google sign-in was cancelled before completion. Please try again or use Email & Password.',
      isUnauthorizedDomain: false,
      isPopupBlockedOrUnsupported: false,
      runtime,
    };
  }

  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return {
      code,
      message: 'Invalid email / Employee ID or password. Please verify your credentials and try again.',
      isUnauthorizedDomain: false,
      isPopupBlockedOrUnsupported: false,
      runtime,
    };
  }

  if (code === 'auth/too-many-requests') {
    return {
      code,
      message: 'Too many sign-in attempts. Please wait a few minutes before trying again.',
      isUnauthorizedDomain: false,
      isPopupBlockedOrUnsupported: false,
      runtime,
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      code,
      message: 'Network error while reaching Firebase Authentication. Check your connection and try again.',
      isUnauthorizedDomain: false,
      isPopupBlockedOrUnsupported: false,
      runtime,
    };
  }

  return {
    code,
    message: err instanceof Error ? err.message : fallback,
    isUnauthorizedDomain: false,
    isPopupBlockedOrUnsupported: false,
    runtime,
  };
}

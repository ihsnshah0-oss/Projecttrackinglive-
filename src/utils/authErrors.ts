/** Firebase Auth error codes that mean the user simply closed or replaced the sign-in window. */
const SILENT_SIGN_IN_CODES = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request']);

export function isSilentSignInError(code: string): boolean {
  return SILENT_SIGN_IN_CODES.has(code);
}

/**
 * Turns a Firebase Auth error into a message the user can act on.
 * Returns null when the error should be ignored (the user just closed the sign-in window).
 */
export function getSignInErrorMessage(code: string): string | null {
  if (isSilentSignInError(code)) return null;

  switch (code) {
    case 'auth/popup-blocked':
      return 'Google sign-in window was blocked. Allow pop-ups for SyncBoard and try again.';
    case 'auth/unauthorized-domain':
      return 'This address is not authorized for Google sign-in. In Firebase Console, add "localhost" under Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled for this Firebase project. Enable the Google provider under Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Google sign-in could not reach the internet. Check your connection and try again.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Google sign-in is not supported in this window. Reinstall the latest SyncBoard build and try again.';
    case 'auth/invalid-api-key':
      return 'The Firebase API key in this build is invalid. Check firebase-applet-config.json.';
    default:
      return code
        ? `Google sign-in could not be completed (${code}). Please try again.`
        : 'Google sign-in could not be completed. Please try again.';
  }
}

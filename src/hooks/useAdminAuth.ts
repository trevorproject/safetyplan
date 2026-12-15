import { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { auth } from '../firebaseAuth';

/**
 * - `loading`: checking whether someone is already signed in.
 * - `signed-out`: nobody is signed in.
 * - `not-admin`: signed in with a Google account that isn't an admin.
 * - `admin`: signed in with an organization account (ADMIN_DOMAINS) that is
 *   listed in `admins/{email}`; the Firestore rules let them edit.
 * - `unavailable`: Firebase isn't configured in this build.
 */
export type AdminStatus = 'loading' | 'signed-out' | 'not-admin' | 'admin' | 'unavailable';

/** Firestore collection listing who is an admin: one document per email address, in lowercase. */
export const ADMINS_COLLECTION = 'admins';

/**
 * Only Google accounts at these domains (or their subdomains, e.g.
 * contractor.thetrevorproject.org) can be admins, and only if they are also
 * listed in `admins`. firestore.rules has the same list in `isAdminDomain()`:
 * change both together.
 */
export const ADMIN_DOMAINS = ['thetrevorproject.org'];

/** Whether `email` belongs to one of ADMIN_DOMAINS or a subdomain of one. */
export function isAdminDomainEmail(email: string): boolean {
  const domain = adminDocId(email).split('@')[1] ?? '';
  return ADMIN_DOMAINS.some((allowed) => domain === allowed || domain.endsWith(`.${allowed}`));
}

/** The `admins` document id for an email address (as the Firestore rules look it up). */
export function adminDocId(email: string): string {
  return email.trim().toLowerCase();
}

/** `cancelled`: the person closed the Google window; the page shows nothing for it. */
export type SignInError = 'cancelled' | 'popupBlocked' | 'unauthorizedDomain' | 'tooManyAttempts' | 'network' | 'unknown';

/** Turns a Firebase Auth error into one of the messages the sign-in card knows. */
export function signInErrorCode(error: unknown): SignInError {
  const code = (error as { code?: unknown } | null)?.code;
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return 'cancelled';
    case 'auth/popup-blocked':
      return 'popupBlocked';
    case 'auth/unauthorized-domain':
    case 'auth/operation-not-allowed':
      return 'unauthorizedDomain';
    case 'auth/too-many-requests':
      return 'tooManyAttempts';
    case 'auth/network-request-failed':
      return 'network';
    default:
      return 'unknown';
  }
}

/**
 * The admin page's sign-in: Firebase Authentication with a Google account.
 * Having an account is not enough: its email must be verified, be at one of
 * ADMIN_DOMAINS and have a document in `admins` (created with
 * `npm run add-admin`). The rules enforce
 * the same check on every write, so this hook only decides what the page shows.
 */
export function useAdminAuth() {
  const [state, setState] = useState<{ status: AdminStatus; email: string | null }>({
    status: auth ? 'loading' : 'unavailable',
    email: null,
  });
  // Ignores the admin check of a user who has signed out (or changed) in the meantime.
  const checkId = useRef(0);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, async (user) => {
      const id = ++checkId.current;
      if (!user) {
        setState({ status: 'signed-out', email: null });
        return;
      }
      setState({ status: 'loading', email: user.email });
      let isAdmin: boolean;
      try {
        isAdmin =
          db !== null &&
          user.email !== null &&
          user.emailVerified &&
          isAdminDomainEmail(user.email) &&
          (await getDoc(doc(db, ADMINS_COLLECTION, adminDocId(user.email)))).exists();
      } catch {
        isAdmin = false;
      }
      if (id === checkId.current) setState({ status: isAdmin ? 'admin' : 'not-admin', email: user.email });
    });
  }, []);

  /** Opens Google's sign-in window. Throws the Firebase error if it fails; see signInErrorCode. */
  const signIn = useCallback(async () => {
    if (!auth) throw new Error('Firebase is not configured');
    const provider = new GoogleAuthProvider();
    // Always let the person pick the account, so someone signed in to Google with
    // a personal account can switch to their admin one.
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  }, []);

  const signOut = useCallback(async () => {
    if (auth) await firebaseSignOut(auth);
  }, []);

  return { ...state, signIn, signOut };
}

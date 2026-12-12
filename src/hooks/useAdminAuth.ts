import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { auth } from '../firebaseAuth';

/**
 * - `loading`: checking whether someone is already signed in.
 * - `signed-out`: nobody is signed in.
 * - `not-admin`: signed in with a Firebase account that isn't in `admins`.
 * - `admin`: signed in and listed in `admins/{uid}`; the Firestore rules let them edit.
 * - `unavailable`: Firebase isn't configured in this build.
 */
export type AdminStatus = 'loading' | 'signed-out' | 'not-admin' | 'admin' | 'unavailable';

/** Firestore collection listing who is an admin: one document per Firebase Auth user id. */
export const ADMINS_COLLECTION = 'admins';

export type SignInError = 'credentials' | 'tooManyAttempts' | 'network' | 'unknown';

/** Turns a Firebase Auth error into one of the messages the login form knows. */
export function signInErrorCode(error: unknown): SignInError {
  const code = (error as { code?: unknown } | null)?.code;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-email':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/missing-password':
    case 'auth/user-disabled':
      return 'credentials';
    case 'auth/too-many-requests':
      return 'tooManyAttempts';
    case 'auth/network-request-failed':
      return 'network';
    default:
      return 'unknown';
  }
}

/**
 * The admin page's sign-in: Firebase Authentication with email and password.
 * Having an account is not enough; the account's uid must also have a document
 * in `admins` (created with `npm run add-admin`). The rules enforce the same
 * check on every write, so this hook only decides what the page shows.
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
        isAdmin = db !== null && (await getDoc(doc(db, ADMINS_COLLECTION, user.uid))).exists();
      } catch {
        isAdmin = false;
      }
      if (id === checkId.current) setState({ status: isAdmin ? 'admin' : 'not-admin', email: user.email });
    });
  }, []);

  /** Throws the Firebase error when the email or password is wrong; see signInErrorCode. */
  const signIn = useCallback(async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase is not configured');
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signOut = useCallback(async () => {
    if (auth) await firebaseSignOut(auth);
  }, []);

  return { ...state, signIn, signOut };
}

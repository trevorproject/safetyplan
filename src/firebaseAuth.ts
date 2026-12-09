import { getAuth, type Auth } from 'firebase/auth';
import { app } from './firebase';

/**
 * Firebase Authentication, used only by the admin page to sign admins in.
 * Kept out of firebase.ts so that visitors, who never sign in, never load it:
 * only src/hooks/useAdminAuth.ts imports this, and the admin page is lazy-loaded.
 */
export const auth: Auth | null = app ? getAuth(app) : null;

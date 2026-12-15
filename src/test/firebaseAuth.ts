import { vi } from 'vitest';
import { onAuthStateChanged } from 'firebase/auth';
import { getDoc } from 'firebase/firestore';

/**
 * Makes Firebase Auth report `email` as signed in (see the mocks in
 * src/test/setup.ts), as Google does: with a verified email. With `admin`,
 * `admins/<email>` exists, so the admin page
 * opens its editor (unless `verified` is false). `docs` adds other Firestore documents by path (e.g.
 * `siteConfig/wizard-mx`); everything else answers "doesn't exist".
 */
export function signInAs(email: string, { admin = true, verified = true, docs = {} as Record<string, unknown> } = {}) {
  const user = { uid: `uid-${email}`, email, emailVerified: verified };
  vi.mocked(onAuthStateChanged).mockImplementation(((_auth: unknown, callback: (user: unknown) => void) => {
    callback(user);
    return () => {};
  }) as never);
  vi.mocked(getDoc).mockImplementation((async (ref: { path: string }) => {
    const data = admin && ref.path === `admins/${email.toLowerCase()}` ? { email } : docs[ref.path];
    return { exists: () => data !== undefined, data: () => data };
  }) as never);
  return user;
}

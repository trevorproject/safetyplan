// Gives (or takes away) access to the admin page (/admin).
//
//   npm run add-admin -- person@thetrevorproject.org            -> makes this Google account an admin
//   npm run add-admin -- person@thetrevorproject.org --remove   -> takes admin access away
//   npm run add-admin -- --list                        -> lists the admins
//
// Admins sign in with Google. An admin is a Google account of the
// organization (thetrevorproject.org or a subdomain of it, see ADMIN_DOMAINS)
// whose email, in lowercase, has a document in the Firestore collection
// `admins`; the Firestore rules only let those accounts edit resources and the
// site configuration. The person doesn't need to have signed in before: once they
// are added, they open /admin and click "Sign in with Google".
//
// The Google sign-in provider must be enabled in the Firebase console
// (Authentication -> Sign-in method -> Google).
//
// Needs serviceAccountKey.json in the project root (git-ignored, never commit it).
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const args = process.argv.slice(2);
const remove = args.includes('--remove');
const list = args.includes('--list');
const email = args.find((arg) => !arg.startsWith('--'))?.trim().toLowerCase();

if (!list && (!email || !email.includes('@'))) {
  console.error('Usage: npm run add-admin -- person@thetrevorproject.org [--remove]  |  npm run add-admin -- --list');
  process.exit(1);
}

// Keep in step with ADMIN_DOMAINS in src/hooks/useAdminAuth.ts and
// isAdminDomain() in firestore.rules.
const ADMIN_DOMAINS = ['thetrevorproject.org'];
const domain = email?.split('@')[1] ?? '';
if (!list && !remove && !ADMIN_DOMAINS.some((allowed) => domain === allowed || domain.endsWith(`.${allowed}`))) {
  console.error(`Only accounts of the organization (${ADMIN_DOMAINS.join(', ')} or a subdomain) can be admins.`);
  process.exit(1);
}

const serviceAccount = require(path.join(__dirname, '..', 'serviceAccountKey.json'));
initializeApp({ credential: cert(serviceAccount) });
const admins = getFirestore().collection('admins');

// Before admins signed in with Google, entries were keyed by the account's uid.
// Those entries no longer give access; this removes the old entry of `address`.
async function removeOldEntry(address) {
  try {
    const user = await getAuth().getUserByEmail(address);
    const old = admins.doc(user.uid);
    if ((await old.get()).exists) await old.delete();
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
  }
}

async function main() {
  if (list) {
    const snap = await admins.get();
    if (snap.empty) console.log('There are no admins yet.');
    for (const doc of snap.docs) {
      if (doc.id.includes('@')) console.log(doc.id);
      else console.log(`${doc.data().email ?? '(no email)'}  (old entry that no longer works: run add-admin for this email again)`);
    }
    return;
  }

  if (remove) {
    await admins.doc(email).delete();
    await removeOldEntry(email);
    console.log(`${email} is no longer an admin.`);
    return;
  }

  await admins.doc(email).set({ email, addedAt: FieldValue.serverTimestamp() });
  await removeOldEntry(email);
  console.log(`${email} is now an admin. They can open /admin and click "Sign in with Google".`);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});

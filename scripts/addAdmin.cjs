// Gives (or takes away) access to the admin page (/admin).
//
//   npm run add-admin -- person@example.org            -> makes this account an admin
//   npm run add-admin -- person@example.org --remove   -> takes admin access away
//   npm run add-admin -- --list                        -> lists the admins
//
// An admin is a Firebase Authentication account (email + password) whose uid
// has a document in the Firestore collection `admins`. The Firestore rules
// only let those accounts edit resources and the site configuration.
//
// If the account doesn't exist yet it is created with a random password, and
// the script prints a link where the person chooses their own password. The
// Email/Password sign-in provider must be enabled in the Firebase console
// (Authentication -> Sign-in method).
//
// Needs serviceAccountKey.json in the project root (git-ignored, never commit it).
const path = require('path');
const crypto = require('crypto');
const { initializeApp, cert } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const args = process.argv.slice(2);
const remove = args.includes('--remove');
const list = args.includes('--list');
const email = args.find((arg) => !arg.startsWith('--'));

if (!list && (!email || !email.includes('@'))) {
  console.error('Usage: npm run add-admin -- person@example.org [--remove]  |  npm run add-admin -- --list');
  process.exit(1);
}

const serviceAccount = require(path.join(__dirname, '..', 'serviceAccountKey.json'));
initializeApp({ credential: cert(serviceAccount) });
const auth = getAuth();
const admins = getFirestore().collection('admins');

async function findUser(address) {
  try {
    return await auth.getUserByEmail(address);
  } catch (error) {
    if (error.code === 'auth/user-not-found') return null;
    throw error;
  }
}

async function main() {
  if (list) {
    const snap = await admins.get();
    if (snap.empty) console.log('There are no admins yet.');
    for (const doc of snap.docs) console.log(`${doc.data().email ?? '(no email)'}  uid=${doc.id}`);
    return;
  }

  let user = await findUser(email);

  if (remove) {
    if (!user) {
      console.log(`${email} has no account; nothing to remove.`);
      return;
    }
    await admins.doc(user.uid).delete();
    console.log(`${email} is no longer an admin. (The sign-in account itself was kept.)`);
    return;
  }

  let created = false;
  if (!user) {
    user = await auth.createUser({ email, password: crypto.randomBytes(24).toString('base64url'), emailVerified: false });
    created = true;
  }
  await admins.doc(user.uid).set({ email, addedAt: FieldValue.serverTimestamp() });
  console.log(`${email} is now an admin (uid ${user.uid}).`);

  if (created) {
    const link = await auth.generatePasswordResetLink(email);
    console.log('\nThe account is new. Send this link to the person so they can choose their password (it expires):');
    console.log(link);
  }
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});

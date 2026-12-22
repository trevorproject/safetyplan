import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { WelcomeNavbar } from '../components/welcome/WelcomeNavbar';
import { WelcomeFooter } from '../components/welcome/WelcomeFooter';
import { useAdminContent } from '../data/adminContent';
import { LANGUAGE_OPTIONS, useLanguage, type Language } from '../context/language';
import type { Region } from '../context/region';
import { signInErrorCode, useAdminAuth, type SignInError } from '../hooks/useAdminAuth';
import { MainTextsEditor } from '../components/admin/MainTextsEditor';
import { PurposeVideoEditor } from '../components/admin/PurposeVideoEditor';
import { ResourcesEditor } from '../components/admin/ResourcesEditor';
import { QuestionsEditor } from '../components/admin/QuestionsEditor';
import { TabList } from '../components/admin/TabList';
import { tabId, type AdminScope } from '../components/admin/scope';
import {
  BODY_CLASS,
  CARD_CLASS,
  ERROR_CLASS,
  HINT_CLASS,
  SECONDARY_BUTTON_CLASS,
  STATUS_CLASS,
} from '../components/admin/adminStyles';

const SECTIONS = ['texts', 'video', 'resources', 'questions'] as const;
type Section = (typeof SECTIONS)[number];

/** Global first: it is the base every region starts from. */
const SCOPE_REGIONS: Region[] = ['global', 'us', 'mx'];

const HEADING_CLASS = 'text-3xl font-medium leading-[120%] tracking-[0.01em] text-black dark:text-white sm:text-4xl';

/** The site's navbar and footer around the admin content, on the same gray as the other pages. */
function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="font-body">
      <WelcomeNavbar />
      <main className="flex flex-col items-center bg-brand-gray px-6 py-12 dark:bg-neutral-900 lg:px-16 lg:py-16">
        <div className="flex w-full max-w-[1280px] flex-col gap-6">{children}</div>
      </main>
      <WelcomeFooter />
    </div>
  );
}

/** Google's "G" mark, in its own colors (as Google's sign-in button guidelines ask). */
function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5 shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function GoogleSignIn({ onSignIn }: { onSignIn: () => Promise<void> }) {
  const content = useAdminContent();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<SignInError | null>(null);

  const signIn = async () => {
    setPending(true);
    setError(null);
    try {
      await onSignIn();
    } catch (caught) {
      const code = signInErrorCode(caught);
      // Closing Google's window is a choice, not a problem worth a message.
      setError(code === 'cancelled' ? null : code);
      setPending(false);
    }
  };

  return (
    <div className="mt-6 flex flex-col items-start gap-4">
      <button
        type="button"
        onClick={signIn}
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-3 rounded-full border border-black bg-white px-6 py-2.5 text-base font-medium text-black transition-colors hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-purple disabled:cursor-wait disabled:opacity-60 dark:border-white/30"
      >
        <GoogleMark />
        {pending ? content.login.pendingLabel : content.login.googleLabel}
      </button>
      <p className={HINT_CLASS}>{content.login.googleHint}</p>
      {error && error !== 'cancelled' && (
        <p role="alert" className={ERROR_CLASS}>
          {content.login.errors[error]}
        </p>
      )}
    </div>
  );
}

/**
 * The admin configuration page (/admin), with the site's own navbar, footer,
 * fonts and colors. Admins sign in with their Google account; the main card
 * picks what to edit (main page texts, purpose video, resources, wizard questions) and the
 * Language and Region tabs under it pick which version of it. Everything is
 * saved to Firestore and shows for every visitor. Who is an admin is decided
 * by the `admins` collection, which the Firestore rules also check on every write.
 */
export function AdminPage() {
  const content = useAdminContent();
  const { language: siteLanguage } = useLanguage();
  const { status, email, signIn, signOut } = useAdminAuth();
  const [section, setSection] = useState<Section>('texts');
  const [scope, setScope] = useState<AdminScope>({ language: siteLanguage, region: 'global' });
  const baseId = useId();

  if (status !== 'admin') {
    return (
      <AdminLayout>
        <section className={`${CARD_CLASS} mx-auto w-full max-w-2xl`}>
          <h1 className={HEADING_CLASS}>{content.login.heading}</h1>
          <p className={`mt-3 ${BODY_CLASS} lg:text-lg`}>{content.login.body}</p>
          {status === 'loading' && (
            <p role="status" className={`${STATUS_CLASS} mt-6`}>
              {content.login.checking}
            </p>
          )}
          {status === 'unavailable' && (
            <p role="alert" className={`${ERROR_CLASS} mt-6`}>
              {content.login.unavailable}
            </p>
          )}
          {status === 'signed-out' && <GoogleSignIn onSignIn={signIn} />}
          {status === 'not-admin' && (
            <div className="mt-6 flex flex-col items-start gap-4">
              <p role="alert" className={ERROR_CLASS}>
                {content.login.notAdmin(email ?? '')}
              </p>
              <button type="button" onClick={signOut} className={SECONDARY_BUTTON_CLASS}>
                {content.header.signOutLabel}
              </button>
            </div>
          )}
        </section>
      </AdminLayout>
    );
  }

  const panelId = (item: Section) => `${baseId}-panel-${item}`;
  const sectionIds = `${baseId}-section`;
  const languageIds = `${baseId}-language`;
  const regionIds = `${baseId}-region`;
  const languageName = content.languageNames[scope.language];
  const regionName = content.scope.regionNames[scope.region];

  return (
    <AdminLayout>
      <section className={CARD_CLASS}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className={HEADING_CLASS}>{content.header.heading}</h1>
            <p className={`mt-3 ${BODY_CLASS} lg:text-lg`}>{content.header.body}</p>
          </div>
          <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
            <span className="break-all text-sm text-black/70 dark:text-white/70">{content.header.signedInAs(email ?? '')}</span>
            <button type="button" onClick={signOut} className={SECONDARY_BUTTON_CLASS}>
              {content.header.signOutLabel}
            </button>
          </div>
        </div>

        <div className="mt-8">
          <TabList
            label={content.header.tabsLabel}
            options={SECTIONS.map((item) => ({ value: item, label: content.tabs[item] }))}
            value={section}
            onChange={setSection}
            idBase={sectionIds}
            panelId={panelId(section)}
          />
        </div>
      </section>

      {/* Which version of the content is being edited. These tabs only change the editor, not the site's own language or region. */}
      <section aria-label={content.scope.editing(languageName, regionName)} className="flex flex-col gap-4 rounded-3xl bg-white p-6 dark:bg-neutral-800 sm:px-10">
        <TabList
          label={content.scope.languageLabel}
          options={LANGUAGE_OPTIONS.map((option) => ({ value: option.code, label: option.label }))}
          value={scope.language}
          onChange={(language: Language) => setScope((prev) => ({ ...prev, language }))}
          idBase={languageIds}
          panelId={panelId(section)}
          showLabel
        />
        <TabList
          label={content.scope.regionLabel}
          options={SCOPE_REGIONS.map((region) => ({ value: region, label: content.scope.regionNames[region] }))}
          value={scope.region}
          onChange={(region: Region) => setScope((prev) => ({ ...prev, region }))}
          idBase={regionIds}
          panelId={panelId(section)}
          showLabel
        />
        <p aria-live="polite" className="text-sm text-black/70 dark:text-white/70">
          <span className="font-medium text-black dark:text-white">{content.scope.editing(languageName, regionName)}</span>{' '}
          {section !== 'resources' && (scope.region === 'global' ? content.scope.globalHint : content.scope.regionHint(regionName))}
        </p>
      </section>

      {/* Every editor stays mounted, so unsaved changes survive switching between the section tabs too. */}
      {SECTIONS.map((item) => (
        <div
          key={item}
          role="tabpanel"
          id={panelId(item)}
          aria-labelledby={`${tabId(sectionIds, item)} ${tabId(languageIds, scope.language)} ${tabId(regionIds, scope.region)}`}
          hidden={item !== section}
        >
          {item === 'texts' && <MainTextsEditor scope={scope} />}
          {item === 'video' && <PurposeVideoEditor scope={scope} />}
          {item === 'resources' && <ResourcesEditor scope={scope} />}
          {item === 'questions' && <QuestionsEditor scope={scope} />}
        </div>
      ))}
    </AdminLayout>
  );
}

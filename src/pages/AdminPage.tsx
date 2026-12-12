import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { WelcomeNavbar } from '../components/welcome/WelcomeNavbar';
import { WelcomeFooter } from '../components/welcome/WelcomeFooter';
import { useAdminContent } from '../data/adminContent';
import { LANGUAGE_OPTIONS, useLanguage, type Language } from '../context/language';
import type { Region } from '../context/region';
import { signInErrorCode, useAdminAuth, type SignInError } from '../hooks/useAdminAuth';
import { MainTextsEditor } from '../components/admin/MainTextsEditor';
import { ResourcesEditor } from '../components/admin/ResourcesEditor';
import { QuestionsEditor } from '../components/admin/QuestionsEditor';
import { TabList } from '../components/admin/TabList';
import { tabId, type AdminScope } from '../components/admin/scope';
import {
  BODY_CLASS,
  CARD_CLASS,
  ERROR_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
  STATUS_CLASS,
} from '../components/admin/adminStyles';

const SECTIONS = ['texts', 'resources', 'questions'] as const;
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

function LoginForm({ onSignIn }: { onSignIn: (email: string, password: string) => Promise<void> }) {
  const content = useAdminContent();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<SignInError | null>(null);
  const emailId = useId();
  const passwordId = useId();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await onSignIn(email, password);
    } catch (caught) {
      setError(signInErrorCode(caught));
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
      <div>
        <label htmlFor={emailId} className={LABEL_CLASS}>
          {content.login.emailLabel}
        </label>
        <input id={emailId} type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className={INPUT_CLASS} />
      </div>
      <div>
        <label htmlFor={passwordId} className={LABEL_CLASS}>
          {content.login.passwordLabel}
        </label>
        <input
          id={passwordId}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={INPUT_CLASS}
        />
      </div>
      {error && (
        <p role="alert" className={ERROR_CLASS}>
          {content.login.errors[error]}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${PRIMARY_BUTTON_CLASS} self-start`}>
        {pending ? content.login.pendingLabel : content.login.submitLabel}
      </button>
    </form>
  );
}

/**
 * The admin configuration page (/admin), with the site's own navbar, footer,
 * fonts and colors. Admins sign in with their Firebase account; the main card
 * picks what to edit (main page texts, resources, wizard questions) and the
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
          {status === 'signed-out' && <LoginForm onSignIn={signIn} />}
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
          {item === 'resources' && <ResourcesEditor scope={scope} />}
          {item === 'questions' && <QuestionsEditor scope={scope} />}
        </div>
      ))}
    </AdminLayout>
  );
}

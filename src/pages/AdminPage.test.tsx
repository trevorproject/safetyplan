import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { deleteDoc, getDocs, setDoc } from 'firebase/firestore';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { AdminPage } from './AdminPage';
import { SiteConfigProvider } from '../context/SiteConfigContext';
import { defaultQuestions } from '../data/defaultConfig';
import { heroContent } from '../data/welcomeContent';
import { LANGUAGE_STORAGE_KEY } from '../context/language';
import { signInAs } from '../test/firebaseAuth';
import {
  atEachBreakpoint,
  renderResponsive,
  expectHasMaxWidthContainer,
  expectResponsiveBaseline,
  BREAKPOINTS,
} from '../test/responsive';

beforeEach(() => {
  window.localStorage.clear();
});

/** The document a `setDoc` call wrote, by its path (e.g. `siteConfig/wizard`). */
function written(path: string) {
  const call = vi.mocked(setDoc).mock.calls.find(([ref]) => (ref as unknown as { path: string }).path === path);
  return call?.[1] as Record<string, unknown> | undefined;
}

const writtenPaths = () => vi.mocked(setDoc).mock.calls.map(([ref]) => (ref as unknown as { path: string }).path);

/** Opens the editor as an admin; `docs` are Firestore documents that already exist (e.g. saved questions). */
async function openAsAdmin({ width = BREAKPOINTS.lg as number, docs = {} as Record<string, unknown> } = {}) {
  signInAs('admin@thetrevorproject.org', { docs });
  const result = renderResponsive(
    <SiteConfigProvider>
      <AdminPage />
    </SiteConfigProvider>,
    width,
  );
  await screen.findByRole('tablist', { name: 'What to edit' });
  return { ...result, user: userEvent.setup() };
}

const visiblePanel = () => screen.getByRole('tabpanel');

async function pick(user: ReturnType<typeof userEvent.setup>, group: 'What to edit' | 'Language' | 'Region', name: string) {
  await user.click(within(screen.getByRole('tablist', { name: group })).getByRole('tab', { name }));
}

describe('AdminPage sign-in', () => {
  it('renders the sign-in form with the site navbar and footer, overflow-safe at every screen width', () => {
    atEachBreakpoint(<AdminPage />, ({ container, width }) => {
      expect(screen.getByRole('button', { name: 'Sign in with Google' }), `sign-in missing at ${width}px`).toBeInTheDocument();
      expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
      expect(screen.getAllByAltText('The Trevor Project').length).toBeGreaterThan(0);
      expect(screen.getByRole('navigation', { name: 'Footer' })).toBeInTheDocument();
      expect(container.firstElementChild).toHaveClass('font-body');
      expectHasMaxWidthContainer(container);
      expectResponsiveBaseline(container);
    });
  });

  it('shows the sign-in form in Spanish', () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'es');
    renderResponsive(<AdminPage />, BREAKPOINTS.lg);
    expect(screen.getByRole('heading', { name: 'Configuración del administrador' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar sesión con Google' })).toBeInTheDocument();
  });

  it('signs in with Google, letting the person choose the account', async () => {
    const user = userEvent.setup();
    renderResponsive(<AdminPage />, BREAKPOINTS.lg);
    await user.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect(signInWithPopup).toHaveBeenCalledWith(expect.anything(), expect.any(GoogleAuthProvider));
    const provider = vi.mocked(signInWithPopup).mock.calls[0][1] as unknown as { setCustomParameters: ReturnType<typeof vi.fn> };
    expect(provider.setCustomParameters).toHaveBeenCalledWith({ prompt: 'select_account' });
  });

  it('says nothing when the Google window is closed, and the button works again', async () => {
    vi.mocked(signInWithPopup).mockRejectedValueOnce({ code: 'auth/popup-closed-by-user' });
    const user = userEvent.setup();
    renderResponsive(<AdminPage />, BREAKPOINTS.lg);
    await user.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect(await screen.findByRole('button', { name: 'Sign in with Google' })).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('explains when the browser blocks the Google window', async () => {
    vi.mocked(signInWithPopup).mockRejectedValueOnce({ code: 'auth/popup-blocked' });
    const user = userEvent.setup();
    renderResponsive(<AdminPage />, BREAKPOINTS.lg);
    await user.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your browser blocked the Google window.');
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeEnabled();
  });

  it('looks admins up by their email in lowercase', async () => {
    signInAs('Admin@Contractor.TheTrevorProject.org');
    renderResponsive(<AdminPage />, BREAKPOINTS.lg);
    expect(await screen.findByRole('tablist', { name: 'What to edit' })).toBeInTheDocument();
  });

  it('keeps the editor closed for a listed account from outside the organization', async () => {
    signInAs('someone@gmail.com');
    renderResponsive(<AdminPage />, BREAKPOINTS.lg);
    expect(await screen.findByRole('alert')).toHaveTextContent('someone@gmail.com is signed in but is not an admin');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('keeps the editor closed for an admin email that is not verified', async () => {
    signInAs('admin@thetrevorproject.org', { verified: false });
    renderResponsive(<AdminPage />, BREAKPOINTS.lg);
    expect(await screen.findByRole('alert')).toHaveTextContent('admin@thetrevorproject.org is signed in but is not an admin');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('keeps the editor closed for an organization account that is not in the admins list', async () => {
    signInAs('visitor@thetrevorproject.org', { admin: false });
    renderResponsive(<AdminPage />, BREAKPOINTS.lg);
    expect(await screen.findByRole('alert')).toHaveTextContent('visitor@thetrevorproject.org is signed in but is not an admin');
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  });

  it('opens the editor for an admin, who can sign out', async () => {
    const { user } = await openAsAdmin();
    expect(screen.getByText('Signed in as admin@thetrevorproject.org')).toBeInTheDocument();
    const sections = within(screen.getByRole('tablist', { name: 'What to edit' })).getAllByRole('tab');
    expect(sections.map((tab) => tab.textContent)).toEqual(['Main page texts', 'Purpose video', 'Resources', 'Wizard questions']);
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(signOut).toHaveBeenCalled();
  });

  it('keeps the editor overflow-safe on the narrowest phone', async () => {
    const { container } = await openAsAdmin({ width: BREAKPOINTS.xs });
    expectResponsiveBaseline(container);
  });
});

describe('AdminPage tabs', () => {
  it('offers a Language and a Region tab under the main card, starting with the site language and Global', async () => {
    await openAsAdmin();
    const languages = within(screen.getByRole('tablist', { name: 'Language' })).getAllByRole('tab');
    const regions = within(screen.getByRole('tablist', { name: 'Region' })).getAllByRole('tab');
    expect(languages.map((tab) => tab.textContent)).toEqual(['English', 'Español']);
    expect(regions.map((tab) => tab.textContent)).toEqual(['Global', 'United States', 'Mexico']);
    expect(languages[0]).toHaveAttribute('aria-selected', 'true');
    expect(regions[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Editing the English content for Global.')).toBeInTheDocument();
  });

  it('moves between tabs with the arrow keys', async () => {
    const { user } = await openAsAdmin();
    within(screen.getByRole('tablist', { name: 'Region' })).getByRole('tab', { name: 'Global' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'United States' })).toHaveFocus();
    expect(screen.getByRole('tab', { name: 'United States' })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Mexico' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Editing the English content for Mexico.')).toBeInTheDocument();
  });

  it('only changes what is being edited, not the language of the site', async () => {
    const { user } = await openAsAdmin();
    await pick(user, 'Language', 'Español');
    expect(screen.getByRole('heading', { name: 'Admin configuration' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });
});

describe('AdminPage main page texts', () => {
  const heading = () => within(visiblePanel()).getByLabelText('Photo section · Heading');

  it('shows every main page text in the language picked, starting from the original', async () => {
    const { user } = await openAsAdmin();
    expect(heading()).toHaveValue(heroContent.heading);
    await pick(user, 'Language', 'Español');
    expect(heading()).toHaveValue('Planeemos juntos');
    // Routes are not text: they can't be edited here.
    expect(screen.queryByDisplayValue('/wizard#build-plan')).not.toBeInTheDocument();
  });

  it('only offers the intro, photo and features sections', async () => {
    await openAsAdmin();
    const sections = within(visiblePanel()).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    expect(sections).toEqual(['Intro section', 'Photo section', 'Features section']);
    expect(within(visiblePanel()).queryByDisplayValue('Donate')).not.toBeInTheDocument();
    expect(within(visiblePanel()).queryByDisplayValue('Privacy policy')).not.toBeInTheDocument();
  });

  it('drops a change saved earlier to a text that is no longer editable on the next save', async () => {
    const { user } = await openAsAdmin({
      docs: { 'siteConfig/content': { texts: { global: { en: { 'navActions.secondary.label': 'Give', 'heroContent.heading': 'Plan with us' } } } } },
    });
    await waitFor(() => expect(heading()).toHaveValue('Plan with us'));
    expect(screen.getByRole('button', { name: 'Save texts' })).toBeDisabled();

    await user.type(heading(), '!');
    await user.click(screen.getByRole('button', { name: 'Save texts' }));
    await waitFor(() => expect(written('siteConfig/content')).toBeDefined());
    expect(written('siteConfig/content')?.texts).toEqual({ global: { en: { 'heroContent.heading': 'Plan with us!' } } });
  });

  it('keeps edits in each language while switching tabs, and saves only what changed', async () => {
    const { user } = await openAsAdmin();
    const save = screen.getByRole('button', { name: 'Save texts' });
    expect(save).toBeDisabled();

    await pick(user, 'Language', 'Español');
    await user.clear(heading());
    await user.type(heading(), 'Hagamos un plan');
    expect(within(visiblePanel()).getByText('Changed')).toBeInTheDocument();

    await pick(user, 'Language', 'English');
    expect(heading()).toHaveValue(heroContent.heading);
    await pick(user, 'Language', 'Español');
    expect(heading()).toHaveValue('Hagamos un plan');

    await user.click(save);
    await waitFor(() => expect(written('siteConfig/content')).toBeDefined());
    expect(written('siteConfig/content')?.texts).toEqual({ global: { es: { 'heroContent.heading': 'Hagamos un plan' } } });
    expect(await screen.findByText('Saved. The site now shows your changes.')).toBeInTheDocument();
  });

  it('starts a region from the Global text and saves only what the region changes', async () => {
    const { user } = await openAsAdmin();
    await user.clear(heading());
    await user.type(heading(), 'Plan with us');

    await pick(user, 'Region', 'Mexico');
    expect(heading()).toHaveValue('Plan with us');
    expect(within(visiblePanel()).queryByText(/^Changed/)).not.toBeInTheDocument();
    await user.clear(heading());
    await user.type(heading(), 'Plan with us in Mexico');
    expect(within(visiblePanel()).getByText('Changed for Mexico')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save texts' }));
    await waitFor(() => expect(written('siteConfig/content')).toBeDefined());
    expect(written('siteConfig/content')?.texts).toEqual({
      global: { en: { 'heroContent.heading': 'Plan with us' } },
      mx: { en: { 'heroContent.heading': 'Plan with us in Mexico' } },
    });
  });

  it('puts the Global text back in a region, and the original text back in Global', async () => {
    const { user } = await openAsAdmin({ docs: { 'siteConfig/content': { texts: { global: { en: { 'heroContent.heading': 'Plan with us' } } } } } });
    await waitFor(() => expect(heading()).toHaveValue('Plan with us'));

    await pick(user, 'Region', 'United States');
    await user.type(heading(), '!');
    await user.click(within(visiblePanel()).getByRole('button', { name: /Use Global text/ }));
    expect(heading()).toHaveValue('Plan with us');

    await pick(user, 'Region', 'Global');
    await user.click(within(visiblePanel()).getByRole('button', { name: /Use original text/ }));
    expect(heading()).toHaveValue(heroContent.heading);
  });

  it('says so when the texts could not be saved', async () => {
    vi.mocked(setDoc).mockRejectedValueOnce(new Error('offline'));
    const { user } = await openAsAdmin();
    await user.type(heading(), '!');
    await user.click(screen.getByRole('button', { name: 'Save texts' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not save your changes.');
  });
});

describe('AdminPage purpose video', () => {
  const link = () => within(visiblePanel()).getByLabelText('Video link');
  const save = () => screen.getByRole('button', { name: 'Save video' });

  async function openVideo(docs: Record<string, unknown> = {}) {
    const opened = await openAsAdmin({ docs });
    await pick(opened.user, 'What to edit', 'Purpose video');
    return opened;
  }

  it('says there is no video until a link is added, then previews a playable one and saves it', async () => {
    const { user } = await openVideo();
    expect(within(visiblePanel()).getByText('No video: the home page shows no video area.')).toBeInTheDocument();
    expect(save()).toBeDisabled();

    await user.type(link(), 'https://youtu.be/dQw4w9WgXcQ');
    expect(within(visiblePanel()).getByText('This video plays on the home page.')).toBeInTheDocument();
    expect(within(visiblePanel()).getByTitle('Video: how a safety plan helps')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
    );

    await user.click(save());
    await waitFor(() => expect(written('siteConfig/video')).toBeDefined());
    expect(written('siteConfig/video')?.urls).toEqual({ global: { en: 'https://youtu.be/dQw4w9WgXcQ' } });
    expect(writtenPaths()).toEqual(['siteConfig/video']);
    expect(await screen.findByText('Saved. The site now shows your changes.')).toBeInTheDocument();
  });

  it('flags a link that cannot be played and will not save it', async () => {
    const { user } = await openVideo();
    await user.type(link(), 'https://example.org/about');
    expect(link()).toHaveAttribute('aria-invalid', 'true');
    expect(within(visiblePanel()).getByText(/This link can’t be played/)).toBeInTheDocument();
    expect(within(visiblePanel()).getByText('English · Global')).toBeInTheDocument();
    expect(within(visiblePanel()).queryByTitle('Video: how a safety plan helps')).not.toBeInTheDocument();
    expect(save()).toBeDisabled();
  });

  it('lets a region use the Global video or its own, and removes the Global one', async () => {
    const { user } = await openVideo({ 'siteConfig/video': { urls: { global: { en: 'https://vimeo.com/76979871' } } } });
    await waitFor(() => expect(link()).toHaveValue('https://vimeo.com/76979871'));

    await pick(user, 'Region', 'Mexico');
    expect(link()).toHaveValue('');
    expect(within(visiblePanel()).getByText('No link of its own: visitors here see the Global video.')).toBeInTheDocument();
    await user.type(link(), 'https://cdn.example.org/mx.mp4');
    expect(within(visiblePanel()).getByText('Changed for Mexico')).toBeInTheDocument();

    await pick(user, 'Region', 'Global');
    await user.click(within(visiblePanel()).getByRole('button', { name: 'Remove video' }));
    expect(link()).toHaveValue('');

    await user.click(save());
    await waitFor(() => expect(written('siteConfig/video')).toBeDefined());
    expect(written('siteConfig/video')?.urls).toEqual({ mx: { en: 'https://cdn.example.org/mx.mp4' } });
  });

  it('keeps a link per language', async () => {
    const { user } = await openVideo();
    await pick(user, 'Language', 'Español');
    await user.type(link(), 'https://youtu.be/dQw4w9WgXcQ');
    await pick(user, 'Language', 'English');
    expect(link()).toHaveValue('');
    await user.click(save());
    await waitFor(() => expect(written('siteConfig/video')).toBeDefined());
    expect(written('siteConfig/video')?.urls).toEqual({ global: { es: 'https://youtu.be/dQw4w9WgXcQ' } });
  });

  it('says so when the video could not be saved', async () => {
    vi.mocked(setDoc).mockRejectedValueOnce(new Error('offline'));
    const { user } = await openVideo();
    await user.type(link(), 'https://youtu.be/dQw4w9WgXcQ');
    await user.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not save your changes.');
  });
});

describe('AdminPage resources', () => {
  const stored = [
    { id: 'mx-linea', data: () => ({ region: 'MX', isActive: true, order: 1, name: { es: 'Línea de la Vida' }, phone: '800 911 2000', hours: '24/7' }) },
    { id: 'global-chat', data: () => ({ region: 'GLOBAL', isActive: false, name: 'Global Chat', url: 'https://chat.example.org' }) },
  ];

  async function openResources() {
    vi.mocked(getDocs).mockResolvedValue({ docs: stored } as never);
    const opened = await openAsAdmin();
    await pick(opened.user, 'What to edit', 'Resources');
    await within(visiblePanel()).findByText('Global Chat');
    return opened;
  }

  it('lists the resources of the region picked, active or not', async () => {
    const { user } = await openResources();
    expect(within(visiblePanel()).getAllByRole('listitem')).toHaveLength(1);
    expect(within(visiblePanel()).getByText('Inactive')).toBeInTheDocument();

    await pick(user, 'Region', 'Mexico');
    expect(within(visiblePanel()).getByText('Línea de la Vida')).toBeInTheDocument();
    expect(within(visiblePanel()).queryByText('Global Chat')).not.toBeInTheDocument();

    await pick(user, 'Region', 'United States');
    expect(within(visiblePanel()).getByText('There are no resources for United States yet.')).toBeInTheDocument();
  });

  it('edits the name in each language from the Language tabs and keeps the fields the form does not show', async () => {
    const { user } = await openResources();
    await pick(user, 'Region', 'Mexico');
    await user.click(screen.getByRole('button', { name: 'Edit Línea de la Vida' }));
    expect(screen.getByLabelText('Name (English)')).toHaveValue('');
    await user.type(screen.getByLabelText('Name (English)'), 'Lifeline Mexico');

    await pick(user, 'Language', 'Español');
    expect(screen.getByLabelText('Name (Spanish)')).toHaveValue('Línea de la Vida');
    await user.type(screen.getByLabelText('Description (Spanish)'), 'Atención 24 horas');
    await user.click(screen.getByRole('button', { name: 'Save resource' }));

    await waitFor(() => expect(written('resources/mx-linea')).toBeDefined());
    expect(written('resources/mx-linea')).toEqual({
      region: 'MX',
      isActive: true,
      order: 1,
      name: { en: 'Lifeline Mexico', es: 'Línea de la Vida' },
      description: { es: 'Atención 24 horas' },
      phone: '800 911 2000',
      hours: '24/7',
    });
  });

  it('adds a resource to the region picked in the tabs', async () => {
    const { user } = await openResources();
    await pick(user, 'Region', 'United States');
    await pick(user, 'Language', 'Español');
    await user.click(screen.getByRole('button', { name: 'Add resource' }));
    const form = screen.getByRole('heading', { name: 'New resource' }).closest('form')!;
    expect(within(form).getByLabelText('Region')).toHaveValue('US');
    await user.type(within(form).getByLabelText('Name (Spanish)'), 'Línea Nueva');
    await user.type(within(form).getByLabelText('Website'), 'https://nueva.example.org');
    await user.click(within(form).getByRole('button', { name: 'Save resource' }));

    await waitFor(() => expect(written('resources/us-linea-nueva')).toBeDefined());
    expect(written('resources/us-linea-nueva')).toEqual({
      region: 'US',
      isActive: true,
      order: 99,
      name: { es: 'Línea Nueva' },
      url: 'https://nueva.example.org',
    });
    expect(within(visiblePanel()).getByText('Línea Nueva')).toBeInTheDocument();
  });

  it('refuses a resource visitors could not use', async () => {
    const { user } = await openResources();
    await user.click(screen.getByRole('button', { name: 'Add resource' }));
    await user.type(screen.getByLabelText('Website'), 'http://insecure.example.org');
    await user.click(screen.getByRole('button', { name: 'Save resource' }));
    const alert = within(visiblePanel()).getByRole('alert');
    expect(alert).toHaveTextContent('Add a name in at least one language.');
    expect(alert).toHaveTextContent('The website must start with https://');
    expect(setDoc).not.toHaveBeenCalled();
  });

  it('deletes a resource only after confirming', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const { user } = await openResources();
    const button = screen.getByRole('button', { name: 'Delete Global Chat' });

    await user.click(button);
    expect(deleteDoc).not.toHaveBeenCalled();

    await user.click(button);
    expect(confirm).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(within(visiblePanel()).queryByText('Global Chat')).not.toBeInTheDocument());
    expect(deleteDoc).toHaveBeenCalledWith({ path: 'resources/global-chat' });
  });
});

describe('AdminPage wizard questions', () => {
  async function openQuestions(docs: Record<string, unknown> = {}) {
    const opened = await openAsAdmin({ docs });
    await pick(opened.user, 'What to edit', 'Wizard questions');
    return opened;
  }

  const savedQuestions = (path = 'siteConfig/wizard') => written(path)?.questions as typeof defaultQuestions;
  const titles = () => within(visiblePanel()).getAllByLabelText(/^Question title/);

  it('lists the Global questions in order, in the language picked', async () => {
    const { user } = await openQuestions();
    const headings = within(visiblePanel()).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    expect(headings).toEqual(defaultQuestions.map((question, index) => `Question ${index + 1}: ${question.title.en}`));
    expect(titles()[0]).toHaveValue('Warning Signs');
    await pick(user, 'Language', 'Español');
    expect(titles()[0]).toHaveValue('Señales de alerta');
  });

  it('edits, reorders and deletes Global questions, then saves the whole list', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { user } = await openQuestions();

    await user.clear(titles()[1]);
    await user.type(titles()[1], 'What helps');
    await user.click(screen.getByRole('button', { name: 'Move question 2 up' }));
    await user.click(screen.getByRole('button', { name: 'Delete question 5' }));
    await user.click(screen.getByRole('button', { name: 'Save questions' }));

    await waitFor(() => expect(savedQuestions()).toBeDefined());
    expect(savedQuestions().map((question) => question.id)).toEqual(['coping', 'warning-signs', 'supports', 'environment']);
    expect(savedQuestions()[0].title).toEqual({ en: 'What helps', es: 'Afrontamiento' });
    expect(writtenPaths()).toEqual(['siteConfig/wizard']);
  });

  it('adds a question, writing each language from its tab, with a link from the English title', async () => {
    const { user } = await openQuestions();
    await user.click(screen.getByRole('button', { name: 'Add list question' }));
    const card = () => within(visiblePanel()).getByRole('heading', { name: /^Question 6/ }).closest('section')!;
    await user.type(within(card()).getByLabelText('Question title (English)'), 'Places I feel safe');
    await user.type(within(card()).getByLabelText('Suggestions (one per line) (English)'), 'Library{Enter}Park');

    await pick(user, 'Language', 'Español');
    await user.type(within(card()).getByLabelText('Question title (Spanish)'), 'Lugares seguros');
    await user.type(within(card()).getByLabelText('Suggestions (one per line) (Spanish)'), 'Biblioteca{Enter}Parque');
    await user.click(screen.getByRole('button', { name: 'Save questions' }));

    await waitFor(() => expect(savedQuestions()).toBeDefined());
    expect(savedQuestions()[5]).toMatchObject({
      id: 'places-i-feel-safe',
      type: 'list',
      title: { en: 'Places I feel safe', es: 'Lugares seguros' },
      options: { en: ['Library', 'Park'], es: ['Biblioteca', 'Parque'] },
    });
  });

  it('refuses to save suggestions that do not line up between languages, or a title missing in a language', async () => {
    const { user } = await openQuestions();
    await user.click(screen.getByRole('button', { name: 'Add list question' }));
    const card = within(visiblePanel()).getByRole('heading', { name: 'Question 6' }).closest('section')!;
    await user.type(within(card).getByLabelText('Question title (English)'), 'Places');
    await user.type(within(card).getByLabelText('Suggestions (one per line) (English)'), 'Library{Enter}Park');
    await user.click(screen.getByRole('button', { name: 'Save questions' }));

    expect(within(visiblePanel()).getByRole('alert')).toHaveTextContent('Global: some questions need fixing.');
    expect(within(card).getByText('Each language needs the same number of suggestions.')).toBeInTheDocument();
    expect(within(card).getByText(/Add a title in every language. Missing in: Spanish/)).toBeInTheDocument();
    expect(setDoc).not.toHaveBeenCalled();
  });

  it('lets a region use the Global questions until it is customized, and saves only that region', async () => {
    const { user } = await openQuestions();
    await pick(user, 'Region', 'Mexico');
    expect(within(visiblePanel()).getByText('Mexico uses the Global questions.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save questions' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Customize questions for Mexico' }));
    await pick(user, 'Language', 'Español');
    await user.clear(titles()[0]);
    await user.type(titles()[0], 'Señales');
    await user.click(screen.getByRole('button', { name: 'Save questions' }));

    await waitFor(() => expect(savedQuestions('siteConfig/wizard-mx')).toBeDefined());
    expect(savedQuestions('siteConfig/wizard-mx')[0].title).toEqual({ en: 'Warning Signs', es: 'Señales' });
    expect(writtenPaths()).toEqual(['siteConfig/wizard-mx']);
  });

  it('sends a customized region back to the Global questions when saved', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { user } = await openQuestions({ 'siteConfig/wizard-mx': { questions: defaultQuestions.slice(0, 2) } });
    await pick(user, 'Region', 'Mexico');
    await waitFor(() => expect(titles()).toHaveLength(2));

    await user.click(screen.getByRole('button', { name: 'Use the Global questions for Mexico' }));
    expect(within(visiblePanel()).getByText('Mexico uses the Global questions.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save questions' }));
    await waitFor(() => expect(deleteDoc).toHaveBeenCalledWith({ path: 'siteConfig/wizard-mx' }));
  });

  it('brings back the original Global questions when saved', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { user } = await openQuestions({ 'siteConfig/wizard': { questions: defaultQuestions.slice(0, 3) } });
    await waitFor(() => expect(titles()).toHaveLength(3));

    await user.click(screen.getByRole('button', { name: 'Restore original questions' }));
    expect(titles()).toHaveLength(defaultQuestions.length);
    await user.click(screen.getByRole('button', { name: 'Save questions' }));
    await waitFor(() => expect(deleteDoc).toHaveBeenCalledWith({ path: 'siteConfig/wizard' }));
    expect(setDoc).not.toHaveBeenCalled();
  });
});

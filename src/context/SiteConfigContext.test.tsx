import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { getDoc } from 'firebase/firestore';
import { SiteConfigProvider } from './SiteConfigContext';
import { SITE_CONFIG_STORAGE_KEY } from './siteConfig';
import { WelcomePage } from '../pages/WelcomePage';
import { WizardPage } from '../pages/WizardPage';
import { CompletedPlanPage } from '../pages/CompletedPlanPage';
import { defaultQuestions } from '../data/defaultConfig';
import { heroContent } from '../data/welcomeContent';
import { LANGUAGE_STORAGE_KEY } from './language';
import { REGION_STORAGE_KEY } from './region';
import { savePlan } from '../lib/storage';
import { renderResponsive, BREAKPOINTS } from '../test/responsive';
import type { WizardQuestion } from '../types/app';

const calmQuestion: WizardQuestion = {
  id: 'calm-place',
  type: 'text',
  title: { en: 'Your calm place', es: 'Tu lugar tranquilo' },
  description: { en: 'Where do you feel calm?', es: '¿Dónde te sientes en calma?' },
  placeholder: { en: 'A place', es: 'Un lugar' },
  addLabel: { en: '', es: '' },
  planLabel: { en: 'Calm place', es: 'Lugar tranquilo' },
  options: { en: [], es: [] },
};

/** Firestore answers with these saved texts (per region) and questions (Global's, and per region). */
function storeInFirestore({ texts, questions, regionQuestions = {} }: { texts?: unknown; questions?: unknown; regionQuestions?: Record<string, unknown> }) {
  const docs: Record<string, unknown> = {};
  if (texts) docs['siteConfig/content'] = { texts };
  if (questions) docs['siteConfig/wizard'] = { questions };
  for (const [region, list] of Object.entries(regionQuestions)) docs[`siteConfig/wizard-${region}`] = { questions: list };
  vi.mocked(getDoc).mockImplementation((async (ref: { path: string }) => ({ exists: () => ref.path in docs, data: () => docs[ref.path] })) as never);
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe('SiteConfigProvider', () => {
  it('shows the main page texts the admins changed, in the active language', async () => {
    storeInFirestore({ texts: { global: { en: { 'heroContent.heading': 'Plan with us' }, es: { 'heroContent.heading': 'Planea con nosotrxs' } } } });
    renderResponsive(<SiteConfigProvider><WelcomePage /></SiteConfigProvider>, BREAKPOINTS.lg);
    expect(await screen.findByRole('heading', { name: 'Plan with us' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: heroContent.heading })).not.toBeInTheDocument();
  });

  it('shows the texts of the visitor\'s region, falling back to Global', async () => {
    window.localStorage.setItem(REGION_STORAGE_KEY, 'mx');
    storeInFirestore({
      texts: {
        global: { en: { 'heroContent.heading': 'Plan with us', 'heroContent.body': 'Global body' } },
        mx: { en: { 'heroContent.heading': 'Plan with us in Mexico' } },
      },
    });
    renderResponsive(<SiteConfigProvider><WelcomePage /></SiteConfigProvider>, BREAKPOINTS.lg);
    expect(await screen.findByRole('heading', { name: 'Plan with us in Mexico' })).toBeInTheDocument();
    expect(screen.getByText('Global body')).toBeInTheDocument();
  });

  it('ignores saved changes to texts outside the intro, photo and features sections', async () => {
    storeInFirestore({ texts: { global: { en: { 'heroContent.heading': 'Plan with us', 'navActions.secondary.label': 'Give', 'footerLegalLinks.0.label': 'Privacy' } } } });
    renderResponsive(<SiteConfigProvider><WelcomePage /></SiteConfigProvider>, BREAKPOINTS.lg);
    expect(await screen.findByRole('heading', { name: 'Plan with us' })).toBeInTheDocument();
    expect(screen.queryByText('Give')).not.toBeInTheDocument();
    expect(screen.getAllByText('Donate').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Privacy policy').length).toBeGreaterThan(0);
    expect(screen.queryByText('Privacy')).not.toBeInTheDocument();
  });

  it('still reads texts saved before regions existed, as the Global texts', async () => {
    storeInFirestore({ texts: { en: { 'heroContent.heading': 'Plan with us' } } });
    renderResponsive(<SiteConfigProvider><WelcomePage /></SiteConfigProvider>, BREAKPOINTS.lg);
    expect(await screen.findByRole('heading', { name: 'Plan with us' })).toBeInTheDocument();
  });

  it('keeps the original texts when Firestore cannot be reached', async () => {
    vi.mocked(getDoc).mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderResponsive(<SiteConfigProvider><WelcomePage /></SiteConfigProvider>, BREAKPOINTS.lg);
    expect(screen.getByRole('heading', { name: heroContent.heading })).toBeInTheDocument();
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalled());
    expect(screen.getByRole('heading', { name: heroContent.heading })).toBeInTheDocument();
  });

  it('remembers the last configuration, so a returning visitor sees it straight away', async () => {
    storeInFirestore({ texts: { global: { en: { 'heroContent.heading': 'Plan with us' } } } });
    const first = renderResponsive(<SiteConfigProvider><WelcomePage /></SiteConfigProvider>, BREAKPOINTS.lg);
    await screen.findByRole('heading', { name: 'Plan with us' });
    first.unmount();
    expect(JSON.parse(window.localStorage.getItem(SITE_CONFIG_STORAGE_KEY)!).texts).toEqual({ global: { en: { 'heroContent.heading': 'Plan with us' } } });

    vi.mocked(getDoc).mockImplementation(() => new Promise(() => {}));
    renderResponsive(<SiteConfigProvider><WelcomePage /></SiteConfigProvider>, BREAKPOINTS.lg);
    expect(screen.getByRole('heading', { name: 'Plan with us' })).toBeInTheDocument();
  });

  it('asks the questions the admins saved, in their order', async () => {
    storeInFirestore({ questions: [calmQuestion, defaultQuestions[0]] });
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'es');
    renderResponsive(<SiteConfigProvider><WizardPage /></SiteConfigProvider>, BREAKPOINTS.md);
    expect(await screen.findByRole('heading', { name: 'Tu lugar tranquilo' })).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Tu lugar tranquilo' })).toHaveAttribute('placeholder', 'Un lugar');
  });

  it('asks the visitor\'s region its own questions, and other regions the Global ones', async () => {
    window.localStorage.setItem(REGION_STORAGE_KEY, 'mx');
    storeInFirestore({ questions: defaultQuestions.slice(0, 3), regionQuestions: { mx: [calmQuestion] } });
    renderResponsive(<SiteConfigProvider><WizardPage /></SiteConfigProvider>, BREAKPOINTS.md);
    expect(await screen.findByRole('heading', { name: 'Your calm place' })).toBeInTheDocument();
    expect(screen.getByText('1/1')).toBeInTheDocument();
  });

  it('asks the Global questions in a region without its own', async () => {
    window.localStorage.setItem(REGION_STORAGE_KEY, 'us');
    storeInFirestore({ questions: [calmQuestion], regionQuestions: { mx: defaultQuestions } });
    renderResponsive(<SiteConfigProvider><WizardPage /></SiteConfigProvider>, BREAKPOINTS.md);
    expect(await screen.findByRole('heading', { name: 'Your calm place' })).toBeInTheDocument();
  });

  it('shows answers to new questions in the finished plan, under their plan heading', async () => {
    storeInFirestore({ questions: [defaultQuestions[0], calmQuestion] });
    savePlan({ answers: {}, selected: { 'warning-signs': ['Crying'] }, texts: { 'calm-place': 'By the sea' } });
    renderResponsive(<SiteConfigProvider><CompletedPlanPage /></SiteConfigProvider>, BREAKPOINTS.md);
    expect(await screen.findByRole('heading', { name: 'Calm place' })).toBeInTheDocument();
    expect(screen.getByText('By the sea')).toBeInTheDocument();
    expect(screen.getByText('Crying')).toBeInTheDocument();
  });
});

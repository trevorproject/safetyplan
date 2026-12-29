import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildPlanPdf } from './planPdf';
import { completedPlanHeroContent, finishedPlanContent, reminderCardContent } from '../data/completedPlanContent';
import { defaultConfig } from '../data/defaultConfig';
import { questionHelpContent } from '../data/wizardContent';
import { questionHintsFor } from './planExport';
import type { SafetyPlanData } from '../types/app';

// Records every string drawn on the page, so tests can check what the PDF says.
const drawn = vi.hoisted(() => [] as string[]);
vi.mock('jspdf', async (importOriginal) => {
  const original = await importOriginal<typeof import('jspdf')>();
  class RecordingPdf extends original.jsPDF {
    constructor(...args: ConstructorParameters<typeof original.jsPDF>) {
      super(...args);
      const text = this.text.bind(this);
      this.text = ((value: string | string[], ...rest: unknown[]) => {
        drawn.push(...([] as string[]).concat(value));
        return (text as (...all: unknown[]) => unknown)(value, ...rest);
      }) as typeof this.text;
    }
  }
  return { ...original, jsPDF: RecordingPdf };
});

const content = { completedPlanHeroContent, reminderCardContent, finishedPlanContent };
const steps = defaultConfig.en.wizardSteps;

const plan: SafetyPlanData = {
  answers: {
    'warning-signs': ['I stop answering messages'],
    coping: ['Caminar con mi perro alrededor de la cuadra, despacio y sin prisa'],
    supports: [''],
    environment: [''],
  },
  selected: { 'warning-signs': ['Crying'], coping: ['Listening to music'] },
  texts: { message: 'Remember: this feeling passes.\nYou are not alone.' },
};

// jsdom can't fetch the Vite asset URLs, so serve the font files from disk.
beforeEach(() => {
  drawn.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const bytes = readFileSync(resolve(process.cwd(), url.replace(/^\//, '').replace(/\?.*$/, '')));
      return new Response(bytes);
    }),
  );
});

async function pdfSource(blob: Blob) {
  return new TextDecoder('latin1').decode(await blob.arrayBuffer());
}

function pageCount(source: string) {
  return source.match(/\/Type \/Page\b/g)?.length ?? 0;
}

describe('buildPlanPdf', () => {
  it('produces a PDF document', async () => {
    const blob = await buildPlanPdf(plan, content, 'en', steps);
    expect(blob.type).toBe('application/pdf');
    expect((await pdfSource(blob)).startsWith('%PDF-')).toBe(true);
  });

  it('embeds the app fonts so the layout and accents look the same on every reader', async () => {
    const source = await pdfSource(await buildPlanPdf(plan, content, 'es', steps));
    expect(source).toMatch(/\/FontFile2/);
    expect(source).toMatch(/Manrope/);
    expect(source).toMatch(/Caveat/);
  });

  it('starts with The Trevor Project logo, like the printed page', async () => {
    const source = await pdfSource(await buildPlanPdf(plan, content, 'en', steps));
    expect(source).toMatch(/\/Subtype \/Image/);
  });

  it('keeps the metadata to a title, with no author, subject or keywords', async () => {
    const source = await pdfSource(await buildPlanPdf(plan, content, 'en', steps));
    expect(source).toContain(`/Title (${finishedPlanContent.shareSubject})`);
    expect(source).not.toMatch(/\/(Author|Subject|Keywords) \(/);
    expect(source).toMatch(/\/CreationDate \(D:\d{8}000000\+00'00'\)/);
  });

  it('explains each answered question with the same text as its wizard tooltip', async () => {
    const hints = questionHintsFor(questionHelpContent.steps);
    await buildPlanPdf(plan, content, 'en', steps, hints);
    const page = drawn.join(' ');
    expect(page).toContain(hints['warning-signs']);
    expect(page).toContain(hints.coping);
    // Questions the user left blank stay out of the plan, hint included.
    expect(page).not.toContain(hints.supports);
  });

  it('leaves the hints out when none are given', async () => {
    await buildPlanPdf(plan, content, 'en', steps);
    for (const { text } of questionHelpContent.steps) expect(drawn.join(' ')).not.toContain(text);
  });

  it('flows a long plan onto more pages instead of cutting it off', async () => {
    const short = pageCount(await pdfSource(await buildPlanPdf(plan, content, 'en', steps)));
    const longPlan = {
      ...plan,
      answers: { ...plan.answers, 'warning-signs': Array.from({ length: 60 }, (_, i) => `Warning sign number ${i + 1}`) },
    };
    const long = pageCount(await pdfSource(await buildPlanPdf(longPlan, content, 'en', steps)));
    expect(short).toBe(1);
    expect(long).toBeGreaterThan(1);
  });

  it('fails loudly when the fonts cannot be loaded, and succeeds on the next try', async () => {
    // A fresh copy of the module, so the fonts cached by the tests above don't hide the failure.
    vi.resetModules();
    const { buildPlanPdf: freshBuildPlanPdf } = await import('./planPdf');
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(freshBuildPlanPdf(plan, content, 'en', steps)).rejects.toThrow();
    await expect(freshBuildPlanPdf(plan, content, 'en', steps)).resolves.toBeInstanceOf(Blob);
  });
});

import { describe, it, expect, vi } from 'vitest';
import { deleteDoc, getDoc, setDoc } from 'firebase/firestore';
import {
  applyTextOverrides,
  cleanQuestion,
  emptyQuestion,
  fetchSiteConfig,
  listTextFields,
  makeUniqueId,
  parseVideoUrls,
  saveVideoUrls,
  videoUrlsForRegion,
  parseQuestions,
  parseRegionalTextOverrides,
  parseTextOverrides,
  questionsForRegion,
  textsForRegion,
  resetQuestions,
  saveQuestions,
  saveTextOverrides,
  validateQuestions,
} from './siteConfig';
import { defaultQuestions } from '../data/defaultConfig';
import type { WizardQuestion } from '../types/app';

const content = {
  heading: 'Hello',
  cta: { label: 'Go', to: '/wizard' },
  items: [{ heading: 'One', text: 'First' }],
  regionOptions: [{ code: 'us', label: 'United States' }],
};

describe('listTextFields', () => {
  it('lists every text with its path, skipping routes and codes', () => {
    expect(listTextFields(content)).toEqual([
      { path: 'heading', value: 'Hello' },
      { path: 'cta.label', value: 'Go' },
      { path: 'items.0.heading', value: 'One' },
      { path: 'items.0.text', value: 'First' },
      { path: 'regionOptions.0.label', value: 'United States' },
    ]);
  });
});

describe('applyTextOverrides', () => {
  it('replaces the changed texts and keeps everything else', () => {
    const result = applyTextOverrides(content, { 'cta.label': 'Start', 'items.0.text': 'Primero' });
    expect(result).toEqual({ ...content, cta: { label: 'Start', to: '/wizard' }, items: [{ heading: 'One', text: 'Primero' }] });
    expect(content.cta.label).toBe('Go');
  });

  it('never changes routes or codes, and ignores blank texts', () => {
    const result = applyTextOverrides(content, { 'cta.to': '/evil', 'regionOptions.0.code': 'xx', heading: '   ' });
    expect(result).toEqual(content);
  });

  it('returns the same object when nothing changed', () => {
    expect(applyTextOverrides(content, undefined)).toBe(content);
    expect(applyTextOverrides(content, {})).toBe(content);
  });
});

describe('parseTextOverrides', () => {
  it('keeps only non-blank texts in known languages', () => {
    expect(parseTextOverrides({ en: { a: 'A', b: '  ', c: 3 }, fr: { a: 'Bonjour' }, es: {} })).toEqual({ en: { a: 'A' } });
    expect(parseTextOverrides('nope')).toEqual({});
  });
});

describe('parseRegionalTextOverrides', () => {
  it('reads texts per region', () => {
    expect(parseRegionalTextOverrides({ global: { en: { a: 'A' } }, mx: { es: { a: 'Á' } }, xx: { en: { a: '?' } } })).toEqual({
      global: { en: { a: 'A' } },
      mx: { es: { a: 'Á' } },
    });
  });

  it('reads the first version, without regions, as the Global texts', () => {
    expect(parseRegionalTextOverrides({ en: { a: 'A' }, es: { a: 'Á' } })).toEqual({ global: { en: { a: 'A' }, es: { a: 'Á' } } });
  });
});

describe('textsForRegion', () => {
  const texts = { global: { en: { a: 'Global A', b: 'Global B' } }, mx: { en: { a: 'Mexico A' }, es: { a: 'México A' } } };

  it('puts a region\'s texts on top of the Global ones', () => {
    expect(textsForRegion(texts, 'mx')).toEqual({ en: { a: 'Mexico A', b: 'Global B' }, es: { a: 'México A' } });
  });

  it('uses only the Global texts in a region without changes, and in Global', () => {
    expect(textsForRegion(texts, 'us')).toEqual({ en: { a: 'Global A', b: 'Global B' } });
    expect(textsForRegion(texts, 'global')).toEqual(texts.global);
  });
});

describe('questionsForRegion', () => {
  const [a, b, c] = defaultQuestions;

  it('uses the region\'s own list, else the Global one, else the fallback', () => {
    expect(questionsForRegion({ global: [a], mx: [b] }, 'mx', [c])).toEqual([b]);
    expect(questionsForRegion({ global: [a] }, 'us', [c])).toEqual([a]);
    expect(questionsForRegion({}, 'global', [c])).toEqual([c]);
  });
});

describe('parseQuestions', () => {
  it('reads saved questions, filling in what is missing', () => {
    const [question] = parseQuestions([{ id: 'calm', type: 'text', title: { en: 'Calm', es: 'Calma' } }])!;
    expect(question).toEqual({
      ...emptyQuestion('text', 'calm'),
      title: { en: 'Calm', es: 'Calma' },
    });
  });

  it('keeps the default questions when the saved ones are unusable', () => {
    expect(parseQuestions(undefined)).toBeNull();
    expect(parseQuestions([])).toBeNull();
    expect(parseQuestions([{ id: 'x', title: { en: 'Only English' } }])).toBeNull();
  });

  it('accepts the default questions', () => {
    expect(parseQuestions(defaultQuestions)).toEqual(defaultQuestions);
  });
});

describe('validateQuestions', () => {
  const question = (patch: Partial<WizardQuestion>): WizardQuestion => ({
    ...emptyQuestion('list', 'q'),
    title: { en: 'Title', es: 'Título' },
    ...patch,
  });

  it('accepts valid questions', () => {
    expect(validateQuestions(defaultQuestions)).toEqual([]);
  });

  it('needs at least one question', () => {
    expect(validateQuestions([])).toEqual([{ index: -1, code: 'none' }]);
  });

  it('reports missing titles, repeated ids and suggestions that do not line up', () => {
    expect(
      validateQuestions([
        question({}),
        question({ title: { en: 'Title', es: '' } }),
        question({ id: 'other', options: { en: ['A', 'B'], es: ['A'] } }),
        question({ id: '' }),
      ]),
    ).toEqual([
      { index: 1, code: 'duplicateId' },
      { index: 1, code: 'missingTitle', language: 'es' },
      { index: 2, code: 'optionCount' },
      { index: 3, code: 'missingId' },
    ]);
  });
});

describe('cleanQuestion', () => {
  it('trims texts, drops blank suggestions and what a text question does not use', () => {
    const cleaned = cleanQuestion({
      ...emptyQuestion('text', ' notes '),
      title: { en: ' Notes ', es: 'Notas' },
      addLabel: { en: 'Add', es: 'Agregar' },
      options: { en: ['A'], es: ['B'] },
    });
    expect(cleaned).toMatchObject({ id: 'notes', title: { en: 'Notes', es: 'Notas' }, addLabel: { en: '', es: '' }, options: { en: [], es: [] } });
    expect(cleanQuestion({ ...emptyQuestion('list', 'q'), options: { en: ['A', ' ', ''], es: ['B'] } }).options).toEqual({ en: ['A'], es: ['B'] });
  });
});

describe('makeUniqueId', () => {
  it('makes a url-safe id that is not taken yet', () => {
    expect(makeUniqueId('Lugares Seguros ¿Dónde?', [])).toBe('lugares-seguros-donde');
    expect(makeUniqueId('Coping', ['coping', 'coping-2'])).toBe('coping-3');
    expect(makeUniqueId('¿?', [])).toBe('question');
  });
});

describe('parseVideoUrls', () => {
  it('keeps only playable links in known regions and languages', () => {
    expect(
      parseVideoUrls({
        global: { en: 'https://youtu.be/dQw4w9WgXcQ', es: 'http://youtu.be/dQw4w9WgXcQ', fr: 'https://youtu.be/dQw4w9WgXcQ' },
        mx: { es: 42 },
        mars: { en: 'https://youtu.be/dQw4w9WgXcQ' },
      }),
    ).toEqual({ global: { en: 'https://youtu.be/dQw4w9WgXcQ' } });
    expect(parseVideoUrls(null)).toEqual({});
  });
});

describe('videoUrlsForRegion', () => {
  it("uses the region's link for a language, else Global's", () => {
    const urls = { global: { en: 'https://a.org/g.mp4', es: 'https://a.org/g-es.mp4' }, mx: { es: 'https://a.org/mx.mp4' } };
    expect(videoUrlsForRegion(urls, 'mx')).toEqual({ en: 'https://a.org/g.mp4', es: 'https://a.org/mx.mp4' });
    expect(videoUrlsForRegion(urls, 'us')).toEqual(urls.global);
    expect(videoUrlsForRegion({}, 'global')).toEqual({});
  });
});

describe('Firestore', () => {
  it('reads the saved texts and every region\'s questions, skipping unusable lists', async () => {
    const docs: Record<string, unknown> = {
      'siteConfig/content': { texts: { global: { es: { heading: 'Hola' } } } },
      'siteConfig/wizard': { questions: defaultQuestions.slice(0, 2) },
      'siteConfig/wizard-mx': { questions: defaultQuestions.slice(4) },
      'siteConfig/wizard-us': { questions: [] },
      'siteConfig/video': { urls: { global: { en: 'https://youtu.be/dQw4w9WgXcQ', es: 'not a video' } } },
    };
    vi.mocked(getDoc).mockImplementation((async (ref: { path: string }) => ({ exists: () => ref.path in docs, data: () => docs[ref.path] })) as never);
    expect(await fetchSiteConfig()).toEqual({
      texts: { global: { es: { heading: 'Hola' } } },
      questions: { global: defaultQuestions.slice(0, 2), mx: defaultQuestions.slice(4) },
      videos: { global: { en: 'https://youtu.be/dQw4w9WgXcQ' } },
    });
  });

  it('still loads the texts and questions when the video cannot be read', async () => {
    const docs: Record<string, unknown> = { 'siteConfig/content': { texts: { global: { es: { heading: 'Hola' } } } } };
    vi.mocked(getDoc).mockImplementation((async (ref: { path: string }) => {
      if (ref.path === 'siteConfig/video') throw new Error('permission-denied');
      return { exists: () => ref.path in docs, data: () => docs[ref.path] };
    }) as never);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await fetchSiteConfig()).toEqual({ texts: { global: { es: { heading: 'Hola' } } }, questions: {}, videos: {} });
    warn.mockRestore();
  });

  it('saves playable video links and refuses ones that cannot be played', async () => {
    await saveVideoUrls({ global: { en: ' https://vimeo.com/76979871 ' }, mx: { es: 'https://cdn.example.org/purpose.mp4' } });
    expect(setDoc).toHaveBeenLastCalledWith(
      { path: 'siteConfig/video' },
      { urls: { global: { en: 'https://vimeo.com/76979871' }, mx: { es: 'https://cdn.example.org/purpose.mp4' } }, updatedAt: 'SERVER_TIMESTAMP' },
    );
    await expect(saveVideoUrls({ us: { en: 'https://example.org/page' } })).rejects.toThrow();
  });

  it('uses the defaults when nothing was saved', async () => {
    expect(await fetchSiteConfig()).toEqual({ texts: {}, questions: {}, videos: {} });
  });

  it('saves texts and each region\'s questions, and refuses invalid questions', async () => {
    await saveTextOverrides({ global: { en: { heading: 'Hi', blank: ' ' } }, mx: { es: { heading: 'Hola' } } });
    expect(setDoc).toHaveBeenCalledWith(
      { path: 'siteConfig/content' },
      { texts: { global: { en: { heading: 'Hi' } }, mx: { es: { heading: 'Hola' } } }, updatedAt: 'SERVER_TIMESTAMP' },
    );

    await saveQuestions(defaultQuestions);
    expect(setDoc).toHaveBeenLastCalledWith({ path: 'siteConfig/wizard' }, { questions: defaultQuestions, updatedAt: 'SERVER_TIMESTAMP' });
    await saveQuestions(defaultQuestions, 'mx');
    expect(setDoc).toHaveBeenLastCalledWith({ path: 'siteConfig/wizard-mx' }, { questions: defaultQuestions, updatedAt: 'SERVER_TIMESTAMP' });

    await expect(saveQuestions([])).rejects.toThrow();
    await resetQuestions();
    expect(deleteDoc).toHaveBeenCalledWith({ path: 'siteConfig/wizard' });
    await resetQuestions('us');
    expect(deleteDoc).toHaveBeenLastCalledWith({ path: 'siteConfig/wizard-us' });
  });
});

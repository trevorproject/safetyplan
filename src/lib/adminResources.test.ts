import { describe, it, expect, vi } from 'vitest';
import { getDocs, setDoc } from 'firebase/firestore';
import { draftFromDoc, draftToDoc, emptyDraft, fetchAllResources, newResourceId, saveResource, sortDrafts, validateDraft } from './adminResources';
import { toRegionResource } from '../hooks/useResources';

describe('draftFromDoc / draftToDoc', () => {
  it('reads a document with one text for every language as that text in each language', () => {
    const draft = draftFromDoc('global-chat', { region: 'GLOBAL', isActive: true, name: 'Chat', url: 'https://chat.example.org' });
    expect(draft.name).toEqual({ en: 'Chat', es: 'Chat' });
    expect(draft.description).toEqual({ en: '', es: '' });
  });

  it('copes with a broken document so it can be fixed', () => {
    const draft = draftFromDoc('broken', { region: 'XX', name: 42, order: 'first' });
    expect(draft).toMatchObject({ region: 'GLOBAL', isActive: false, order: 99, name: { en: '', es: '' } });
  });

  it('writes back the fields the form does not edit and leaves out empty ones', () => {
    const draft = draftFromDoc('mx', { region: 'MX', isActive: true, name: { es: 'Línea' }, phone: '800 911 2000', hours: '24/7', languages: ['es'] });
    expect(draftToDoc({ ...draft, url: '  ' })).toEqual({
      region: 'MX',
      isActive: true,
      order: 99,
      name: { es: 'Línea' },
      phone: '800 911 2000',
      hours: '24/7',
      languages: ['es'],
    });
  });

  it('saves resources the resources page will show', () => {
    const draft = { ...emptyDraft('US'), name: { en: 'Hotline', es: '' }, phone: '+1 (800) 273-8255', description: { en: 'Call us', es: 'Llámanos' } };
    expect(validateDraft(draft)).toEqual([]);
    expect(toRegionResource('us-hotline', draftToDoc(draft))).not.toBeNull();
  });
});

describe('validateDraft', () => {
  it('needs a name, a way to reach the resource, and https links', () => {
    expect(validateDraft(emptyDraft())).toEqual(['name', 'contact']);
    const draft = { ...emptyDraft(), name: { en: 'X', es: '' }, url: 'http://x.org', phone: 'call me', imageUrl: 'ftp://img', order: Number.NaN };
    expect(validateDraft(draft)).toEqual(['website', 'phone', 'image', 'order']);
  });
});

describe('ids and order', () => {
  it('builds a new id from the region and the name, like the seed script', () => {
    const draft = { ...emptyDraft('MX'), name: { en: '', es: 'Línea de la Vida' } };
    expect(newResourceId(draft, [])).toBe('mx-linea-de-la-vida');
    expect(newResourceId(draft, ['mx-linea-de-la-vida'])).toBe('mx-linea-de-la-vida-2');
  });

  it('sorts by region, then order', () => {
    const drafts = [
      { ...emptyDraft('GLOBAL'), id: 'g', order: 1 },
      { ...emptyDraft('MX'), id: 'm2', order: 5 },
      { ...emptyDraft('US'), id: 'u', order: 9 },
      { ...emptyDraft('MX'), id: 'm1', order: 2 },
    ];
    expect(sortDrafts(drafts).map((draft) => draft.id)).toEqual(['u', 'm1', 'm2', 'g']);
  });
});

describe('Firestore', () => {
  it('reads every resource, inactive ones included', async () => {
    vi.mocked(getDocs).mockResolvedValue({ docs: [{ id: 'a', data: () => ({ region: 'US', isActive: false, name: 'A', url: 'https://a.org' }) }] } as never);
    const [resource] = await fetchAllResources();
    expect(resource).toMatchObject({ id: 'a', isActive: false });
  });

  it('refuses to save an invalid resource', async () => {
    await expect(saveResource(emptyDraft(), [])).rejects.toThrow();
    expect(setDoc).not.toHaveBeenCalled();
  });
});

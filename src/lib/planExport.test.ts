import { describe, it, expect, vi } from 'vitest';
import { buildPlanText, buildPlanTextFile, planSectionsFor, questionHintsFor, saveFile } from './planExport';
import { completedPlanHeroContent, finishedPlanContent, reminderCardContent } from '../data/completedPlanContent';
import { defaultConfig } from '../data/defaultConfig';
import type { SafetyPlanData } from '../types/app';

const content = { completedPlanHeroContent, reminderCardContent, finishedPlanContent };
const steps = defaultConfig.en.wizardSteps;

const plan: SafetyPlanData = {
  answers: { 'warning-signs': ['I go quiet', ''], coping: ['Caminar con mi perro'], supports: [''], environment: [''] },
  selected: { 'warning-signs': ['Crying'] },
  texts: { message: '  Remember: this feeling passes.  ' },
};

describe('questionHintsFor', () => {
  it('keys each tooltip text by its question and skips blank ones', () => {
    expect(
      questionHintsFor([
        { stepId: 'coping', text: '  What quiets the noise. ' },
        { stepId: 'supports', text: '   ' },
      ]),
    ).toEqual({ coping: 'What quiets the noise.' });
  });
});

describe('planSectionsFor', () => {
  it('puts written answers before picked suggestions and drops empty sections', () => {
    expect(planSectionsFor(plan, steps)).toEqual([
      { id: 'warning-signs', label: 'Warning Signs', type: 'list', items: ['I go quiet', 'Crying'] },
      { id: 'coping', label: 'Coping Strategies', type: 'list', items: ['Caminar con mi perro'] },
      { id: 'message', label: 'Notes', type: 'text', items: ['Remember: this feeling passes.'] },
    ]);
  });

  it('returns nothing without a plan', () => {
    expect(planSectionsFor(null, steps)).toEqual([]);
  });

  it('follows the order of the questions and uses their plan headings', () => {
    const reordered = [{ ...steps[1], planLabel: 'What helps' }, steps[0]];
    expect(planSectionsFor(plan, reordered).map(({ label }) => label)).toEqual(['What helps', 'Warning Signs']);
  });

  it('leaves out answers to questions that were removed', () => {
    expect(planSectionsFor(plan, [steps[1]]).map(({ id }) => id)).toEqual(['coping']);
  });
});

describe('buildPlanText', () => {
  it('lists every section with its answers and the notes', () => {
    expect(buildPlanText(plan, finishedPlanContent, steps)).toBe(
      [
        'My Safety Plan',
        '',
        'Warning Signs:',
        '- I go quiet',
        '- Crying',
        '',
        'Coping Strategies:',
        '- Caminar con mi perro',
        '',
        'Notes:',
        'Remember: this feeling passes.',
      ].join('\n'),
    );
  });
});

describe('buildPlanTextFile', () => {
  it('is UTF-8 text with the plan followed by the crisis reminder', async () => {
    const blob = buildPlanTextFile(plan, content, steps);
    expect(blob.type).toBe('text/plain;charset=utf-8');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('- Caminar con mi perro');
    expect(text.trimEnd().endsWith(`${reminderCardContent.heading}\n${reminderCardContent.body}`)).toBe(true);
  });
});

describe('saveFile', () => {
  it('downloads the blob under the given file name and cleans up after itself', () => {
    vi.useFakeTimers();
    URL.createObjectURL = vi.fn(() => 'blob:plan');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.href).toBe('blob:plan');
      expect(this.download).toBe('safety-plan.txt');
    });

    saveFile(new Blob(['plan']), 'safety-plan.txt');
    expect(click).toHaveBeenCalledOnce();
    expect(document.querySelector('a[download]')).toBeNull();
    vi.runAllTimers();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:plan');
    vi.useRealTimers();
  });
});

import { describe, it, expect } from 'vitest';
import { answersFor, defaultConfig, defaultQuestions, localizePlan, localizeQuestions, normalizePlan, writtenAnswers } from './defaultConfig';
import type { SafetyPlanData, WizardQuestion } from '../types/app';

const plan: SafetyPlanData = {
  answers: { 'warning-signs': ['My chest feels tight', ''] },
  selected: {
    'warning-signs': ['Crying', 'My own sign'],
    coping: ['Writing'],
    supports: ['Therapist'],
    environment: ['Remove medications'],
  },
  texts: { message: 'Hello' },
};

describe('defaultConfig', () => {
  it('lists the same wizard steps, with the same number of options, in both languages', () => {
    const summarize = (language: 'en' | 'es') =>
      defaultConfig[language].wizardSteps.map((step) => [step.id, step.type, step.options?.length ?? 0]);
    expect(summarize('es')).toEqual(summarize('en'));
  });

  it('has no repeated option within a step, so each one maps to a single translation', () => {
    for (const language of ['en', 'es'] as const) {
      for (const step of defaultConfig[language].wizardSteps) {
        const options = step.options ?? [];
        expect(new Set(options).size, `${language}/${step.id}`).toBe(options.length);
      }
    }
  });

  it('has unique question ids', () => {
    const ids = defaultQuestions.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('localizeQuestions', () => {
  it('gives list questions their add button and suggestions, and text questions neither', () => {
    const [warningSigns, , , , message] = localizeQuestions(defaultQuestions, 'es');
    expect(warningSigns).toMatchObject({ id: 'warning-signs', type: 'list', title: 'Señales de alerta', addLabel: 'Agregar otra señal de advertencia' });
    expect(warningSigns.options).toContain('Llorar');
    expect(message).toMatchObject({ id: 'message', type: 'text', planLabel: 'Notas' });
    expect(message.options).toBeUndefined();
    expect(message.addLabel).toBeUndefined();
  });

  it('falls back to the title when a question has no plan heading', () => {
    const question: WizardQuestion = { ...defaultQuestions[0], planLabel: { en: '', es: '' } };
    expect(localizeQuestions([question], 'en')[0].planLabel).toBe('Warning Signs');
  });
});

describe('localizePlan', () => {
  it('translates preset options to Spanish by their position in the list', () => {
    expect(localizePlan(plan, 'es')).toEqual({
      answers: plan.answers,
      selected: {
        'warning-signs': ['Llorar', 'My own sign'],
        coping: ['Escribir'],
        supports: ['Terapeuta'],
        environment: ['Quitar medicamentos'],
      },
      texts: { message: 'Hello' },
    });
  });

  it('translates back to English without losing anything', () => {
    expect(localizePlan(localizePlan(plan, 'es'), 'en')).toEqual(plan);
  });

  it('leaves the plan untouched when it is already in the target language', () => {
    expect(localizePlan(plan, 'en')).toEqual(plan);
  });

  it('keeps answers the user typed and the free-text answers exactly as written', () => {
    const custom: SafetyPlanData = { ...plan, selected: { 'warning-signs': ['Me siento cansade'] }, texts: { message: 'Mensaje propio' } };
    const localized = localizePlan(custom, 'en');
    expect(localized.selected['warning-signs']).toEqual(['Me siento cansade']);
    expect(localized.texts.message).toBe('Mensaje propio');
    expect(localizePlan(plan, 'es').answers['warning-signs']).toEqual(['My chest feels tight', '']);
  });

  it('drops duplicates that collapse onto the same option', () => {
    expect(localizePlan({ ...plan, selected: { 'warning-signs': ['Crying', 'Llorar'] } }, 'en').selected['warning-signs']).toEqual(['Crying']);
  });

  it('uses the questions it is given, so suggestions the admins added are translated too', () => {
    const questions: WizardQuestion[] = [{ ...defaultQuestions[0], options: { en: ['Pacing'], es: ['Caminar de un lado a otro'] } }];
    const localized = localizePlan({ answers: {}, selected: { 'warning-signs': ['Pacing'] }, texts: {} }, 'es', questions);
    expect(localized.selected['warning-signs']).toEqual(['Caminar de un lado a otro']);
  });

  it('keeps answers to questions that no longer exist untranslated', () => {
    const localized = localizePlan({ answers: {}, selected: { removed: ['Crying'] }, texts: {} }, 'es');
    expect(localized.selected.removed).toEqual(['Crying']);
  });

  it('does not mutate the plan it receives', () => {
    const snapshot = structuredClone(plan);
    localizePlan(plan, 'es');
    expect(plan).toEqual(snapshot);
  });
});

describe('normalizePlan', () => {
  it('converts a plan saved before the questions were editable', () => {
    const older = {
      warningSigns: ['Crying'],
      copingStrategies: ['Writing'],
      supports: [],
      environment: [],
      answers: { warningSigns: ['I go quiet', ''], copingStrategies: [''], supports: [''], environment: [''] },
      message: 'Hello',
    };
    expect(normalizePlan(older)).toEqual({
      answers: { 'warning-signs': ['I go quiet', ''], coping: [''], supports: [''], environment: [''] },
      selected: { 'warning-signs': ['Crying'], coping: ['Writing'], supports: [], environment: [] },
      texts: { message: 'Hello' },
    });
  });

  it('turns a single paragraph saved by an older version into the first answer', () => {
    const older = { answers: { warningSigns: 'I go quiet', copingStrategies: '' } };
    const normalized = normalizePlan(older);
    expect(normalized.answers['warning-signs']).toEqual(['I go quiet']);
    expect(normalized.answers.coping).toBeUndefined();
  });

  it('copes with missing or broken data', () => {
    expect(normalizePlan(null)).toEqual({ answers: {}, selected: {}, texts: {} });
    expect(normalizePlan({ answers: 'oops', selected: { coping: 'x' }, texts: { message: 4 } })).toEqual({ answers: {}, selected: {}, texts: {} });
  });
});

describe('answersFor / writtenAnswers', () => {
  it('starts an unanswered question with one blank field', () => {
    expect(answersFor(plan, 'coping')).toEqual(['']);
    expect(answersFor(plan, 'warning-signs')).toEqual(['My chest feels tight', '']);
  });

  it('leaves out blank fields', () => {
    expect(writtenAnswers(plan, 'warning-signs')).toEqual(['My chest feels tight']);
    expect(writtenAnswers(plan, 'coping')).toEqual([]);
  });
});

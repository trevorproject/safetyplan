import { LANGUAGE_OPTIONS, type Language } from '../context/language';
import type { SafetyPlanData, WizardQuestion, WizardStepConfig } from '../types/app';

/**
 * The wizard questions the app ships with. Admins can change, add, remove and
 * reorder questions from the admin page; their version is saved in Firestore
 * (`siteConfig/wizard`) and replaces this list (see SiteConfigContext). This
 * list is used until that loads, when Firestore is unreachable, or after an
 * admin restores the defaults.
 */
export const defaultQuestions: WizardQuestion[] = [
  {
    id: 'warning-signs',
    type: 'list',
    title: { en: 'Warning Signs', es: 'Señales de alerta' },
    description: {
      en: 'What are the things you think, feel or do when the times get rough?',
      es: '¿Qué piensas, sientes o haces cuando los momentos se ponen difíciles?',
    },
    placeholder: { en: 'Warning sign', es: 'Señal de advertencia' },
    addLabel: { en: 'Add another warning sign', es: 'Agregar otra señal de advertencia' },
    planLabel: { en: 'Warning Signs', es: 'Señales de alerta' },
    options: {
      en: ['Crying', 'Self Harm', 'Intrusive thoughts', 'Not eating', 'Shaking', 'Hopelessness', 'Heart Racing', 'Isolation'],
      es: ['Llorar', 'Autolesión', 'Pensamientos intrusivos', 'No comer', 'Temblores', 'Desesperanza', 'Taquicardia', 'Aislamiento'],
    },
  },
  {
    id: 'coping',
    type: 'list',
    title: { en: 'Coping', es: 'Afrontamiento' },
    description: {
      en: 'What makes you feel better when the warning signs appear?',
      es: '¿Qué te hace sentir mejor cuando aparecen las señales de alerta?',
    },
    placeholder: { en: 'Coping strategy', es: 'Estrategia de afrontamiento' },
    addLabel: { en: 'Add another coping strategy', es: 'Agregar otra estrategia de afrontamiento' },
    planLabel: { en: 'Coping Strategies', es: 'Estrategias de afrontamiento' },
    options: {
      en: ['Listening to music', 'Showering', 'Writing', 'Breathing', 'Drawing', 'Speaking to someone', 'Sleeping'],
      es: ['Escuchar música', 'Bañarte', 'Escribir', 'Respirar', 'Dibujar', 'Hablar con alguien', 'Dormir'],
    },
  },
  {
    id: 'supports',
    type: 'list',
    title: { en: 'Supports', es: 'Apoyos' },
    description: {
      en: 'Who are you comfortable talking to about what you are going through?',
      es: '¿Con quién te sientes cómodx hablando sobre lo que estás viviendo?',
    },
    placeholder: { en: 'Support person', es: 'Persona de apoyo' },
    addLabel: { en: 'Add another support person', es: 'Agregar otra persona de apoyo' },
    planLabel: { en: 'Support', es: 'Apoyo' },
    options: {
      en: ['Friend', 'Mom/Dad', 'Therapist', 'Partner', 'Sibling', 'Counselor', 'Psychiatrist', 'Lifeline'],
      es: ['Amigx', 'Mamá/Papá', 'Terapeuta', 'Pareja', 'Hermanx', 'Consejerx', 'Psiquiatra', 'Línea de ayuda'],
    },
  },
  {
    id: 'environment',
    type: 'list',
    title: { en: 'Safer Environment', es: 'Entorno más seguro' },
    description: {
      en: 'What can be done to make your surroundings safer for you?',
      es: '¿Qué se puede hacer para que tu entorno sea más seguro para ti?',
    },
    placeholder: { en: 'Change to your surroundings', es: 'Cambio en tu entorno' },
    addLabel: { en: 'Add another change', es: 'Agregar otro cambio' },
    planLabel: { en: 'Safe Environment', es: 'Entorno seguro' },
    options: {
      en: ['Remove sharp objects', 'Remove fire ignition devices', 'Remove medications', 'Stay away from heights', 'Stay away from heavy machinery'],
      es: ['Quitar objetos punzocortantes', 'Quitar encendedores de fuego', 'Quitar medicamentos', 'Mantenerte alejadx de alturas', 'Mantenerte alejadx de maquinaria pesada'],
    },
  },
  {
    id: 'message',
    type: 'text',
    title: { en: 'Share anything you want', es: 'Comparte lo que quieras' },
    description: {
      en: 'Write anything that might make you safer.',
      es: 'Escribe cualquier cosa que pueda ayudarte a estar más segurx.',
    },
    placeholder: { en: 'Type your message...', es: 'Escribe tu mensaje...' },
    addLabel: { en: '', es: '' },
    planLabel: { en: 'Notes', es: 'Notas' },
    options: { en: [], es: [] },
  },
];

/** The questions in one language, as the wizard shows them. */
export function localizeQuestions(questions: WizardQuestion[], language: Language): WizardStepConfig[] {
  return questions.map((question) => {
    const step: WizardStepConfig = {
      id: question.id,
      type: question.type,
      title: question.title[language],
      description: question.description[language],
      placeholder: question.placeholder[language] || undefined,
      planLabel: question.planLabel[language] || question.title[language],
    };
    if (question.type === 'list') {
      step.addLabel = question.addLabel[language] || undefined;
      step.options = question.options[language];
    }
    return step;
  });
}

/** The default questions in each language (the wizard uses `useWizardSteps()`, which includes the admin's changes). */
export const defaultConfig: Record<Language, { wizardSteps: WizardStepConfig[] }> = {
  en: { wizardSteps: localizeQuestions(defaultQuestions, 'en') },
  es: { wizardSteps: localizeQuestions(defaultQuestions, 'es') },
};

/** How many empty answer fields a section starts with. */
export const DEFAULT_ANSWER_FIELDS = 1;

export const blankAnswers = () => Array.from({ length: DEFAULT_ANSWER_FIELDS }, () => '');

export const emptyPlan = (): SafetyPlanData => ({ answers: {}, selected: {}, texts: {} });

/** Plans saved before the questions became editable used one fixed field per question. */
const LEGACY_LIST_FIELDS: Record<string, string> = {
  warningSigns: 'warning-signs',
  copingStrategies: 'coping',
  supports: 'supports',
  environment: 'environment',
};

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function stringRecord<T>(value: unknown, read: (entry: unknown) => T | undefined): Record<string, T> {
  const result: Record<string, T> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const [key, entry] of Object.entries(value)) {
    const parsed = read(entry);
    if (parsed !== undefined) result[key] = parsed;
  }
  return result;
}

/** Older saved plans stored each section's answer as a single paragraph; keep it as the first entry. */
const readAnswers = (entry: unknown) =>
  Array.isArray(entry) ? stringList(entry) : typeof entry === 'string' && entry.trim() ? [entry] : undefined;

/**
 * Turns whatever is in sessionStorage into a plan: the current shape, a plan
 * saved by an older version (one field per question: `warningSigns`,
 * `answers.warningSigns`, `message`…), or partial data. Never throws.
 */
export function normalizePlan(raw: unknown): SafetyPlanData {
  const data = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const plan: SafetyPlanData = {
    answers: stringRecord(data.answers, readAnswers),
    selected: stringRecord(data.selected, (entry) => (Array.isArray(entry) ? stringList(entry) : undefined)),
    texts: stringRecord(data.texts, (entry) => (typeof entry === 'string' ? entry : undefined)),
  };

  for (const [legacy, id] of Object.entries(LEGACY_LIST_FIELDS)) {
    if (legacy !== id && legacy in plan.answers) {
      plan.answers[id] ??= plan.answers[legacy];
      delete plan.answers[legacy];
    }
    if (Array.isArray(data[legacy]) && !(id in plan.selected)) plan.selected[id] = stringList(data[legacy]);
  }
  if (typeof data.message === 'string' && !('message' in plan.texts)) plan.texts.message = data.message;
  return plan;
}

/** The answer fields of a list question, with the starting blank field when the user hasn't written anything yet. */
export function answersFor(plan: SafetyPlanData, questionId: string): string[] {
  return plan.answers[questionId] ?? blankAnswers();
}

/** The answers the user actually wrote for a section, without the fields they left blank. */
export function writtenAnswers(plan: SafetyPlanData, questionId: string): string[] {
  return (plan.answers[questionId] ?? []).map((entry) => entry.trim()).filter(Boolean);
}

/**
 * The plan stores the option labels the user picked, so a language switch would
 * leave earlier answers in the old language. Preset options are matched by their
 * position in each language's list; anything the user typed is kept as-is.
 */
function translateOption(value: string, question: WizardQuestion | undefined, target: Language): string {
  if (!question) return value;
  const targetOptions = question.options[target];
  for (const { code } of LANGUAGE_OPTIONS) {
    const index = question.options[code].indexOf(value);
    if (index !== -1 && targetOptions[index]) return targetOptions[index];
  }
  return value;
}

export function localizePlan(plan: SafetyPlanData, language: Language, questions: WizardQuestion[] = defaultQuestions): SafetyPlanData {
  const localized = normalizePlan(plan);
  for (const [id, values] of Object.entries(localized.selected)) {
    const question = questions.find((item) => item.id === id);
    localized.selected[id] = Array.from(new Set(values.map((value) => translateOption(value, question, language))));
  }
  return localized;
}

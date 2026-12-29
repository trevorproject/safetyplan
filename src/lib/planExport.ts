import { writtenAnswers } from '../data/defaultConfig';
import type { useCompletedPlanContent } from '../data/completedPlanContent';
import type { QuestionType, SafetyPlanData, WizardStepConfig } from '../types/app';

export type CompletedPlanContent = ReturnType<typeof useCompletedPlanContent>;
export type FinishedPlanContent = CompletedPlanContent['finishedPlanContent'];

export interface PlanSection {
  /** The question's id. */
  id: string;
  label: string;
  /** `list` sections are bullet points; a `text` section is the user's own paragraph(s), in `items[0]`. */
  type: QuestionType;
  items: string[];
}

export type DownloadFormat = 'pdf' | 'txt';

/** A short explanation of each question, keyed by question id: the text of the wizard's info tooltip. */
export type QuestionHints = Record<string, string>;

/** Turns the wizard's per-question help into hints for the PDF, skipping any that are blank. */
export function questionHintsFor(steps: { stepId: string; text: string }[]): QuestionHints {
  return Object.fromEntries(steps.filter(({ text }) => text.trim()).map(({ stepId, text }) => [stepId, text.trim()]));
}

/**
 * One section per wizard question, in the wizard's order. In a list section
 * what the user wrote comes first, then the suggestions they picked; empty
 * sections are left out.
 */
export function planSectionsFor(plan: SafetyPlanData | null, steps: WizardStepConfig[]): PlanSection[] {
  if (!plan) return [];
  return steps
    .map((step) => {
      const text = (plan.texts[step.id] ?? '').trim();
      const items = step.type === 'list' ? [...writtenAnswers(plan, step.id), ...(plan.selected[step.id] ?? [])] : text ? [text] : [];
      return { id: step.id, label: step.planLabel, type: step.type, items };
    })
    .filter((section) => section.items.length > 0);
}

/** The plan as plain text: the body of the share message and of the .txt download. */
export function buildPlanText(plan: SafetyPlanData | null, finishedPlanContent: FinishedPlanContent, steps: WizardStepConfig[]) {
  if (!plan) return '';
  const lines = [finishedPlanContent.shareSubject, ''];
  for (const { label, type, items } of planSectionsFor(plan, steps)) {
    lines.push(`${label}:`, ...(type === 'list' ? items.map((item) => `- ${item}`) : items), '');
  }
  return lines.join('\n').trimEnd();
}

/**
 * The .txt download: the plan plus the crisis reminder from the plan page.
 * Starts with a byte-order mark so Notepad and phone viewers read accents correctly.
 */
export function buildPlanTextFile(plan: SafetyPlanData, content: CompletedPlanContent, steps: WizardStepConfig[]) {
  const { reminderCardContent } = content;
  const text = [buildPlanText(plan, content.finishedPlanContent, steps), '', reminderCardContent.heading, reminderCardContent.body, ''].join('\n');
  return new Blob(['﻿', text], { type: 'text/plain;charset=utf-8' });
}

/** Hands a generated file to the browser so it lands in the device's usual downloads location. */
export function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some mobile browsers read the blob after click() returns, so keep it alive for a while.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Builds the file in the chosen format and saves it. The PDF renderer (jsPDF and
 * the embedded fonts) is only loaded the first time someone asks for a PDF.
 * Throws if anything goes wrong so the page can offer a retry.
 */
export async function downloadPlan(
  format: DownloadFormat,
  plan: SafetyPlanData,
  content: CompletedPlanContent,
  language: string,
  steps: WizardStepConfig[],
  hints: QuestionHints = {},
) {
  const { fileName } = content.finishedPlanContent.download;
  if (format === 'pdf') {
    const { buildPlanPdf } = await import('./planPdf');
    saveFile(await buildPlanPdf(plan, content, language, steps, hints), `${fileName}.pdf`);
  } else {
    saveFile(buildPlanTextFile(plan, content, steps), `${fileName}.txt`);
  }
}

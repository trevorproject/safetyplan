
import { useMemo } from 'react';
import { useLanguage } from '../context/language';
import type { Region } from '../context/region';
import { useSiteConfig } from '../context/siteConfig';
import { applyTextOverrides } from '../lib/siteConfig';

export const navLinks = [
  { label: 'Home', to: '/' },
  { label: 'Resources', to: '/resources' },
  { label: 'Create plan', to: '/wizard' },
];

export const navActions = {
  primary: { label: 'Get Help', to: '/resources' },
  secondary: { label: 'Donate', to: 'https://www.thetrevorproject.org/donate/' },
};

export const navLanguageLabel = 'Language';
export const navRegionLabel = 'Region';
export const regionOptions: { code: Region; label: string }[] = [
  { code: 'us', label: 'United States' },
  { code: 'mx', label: 'Mexico' },
  { code: 'global', label: 'Global' },
];
export const primaryNavAriaLabel = 'Primary';
export const toggleMenuAriaLabel = 'Toggle menu';

export const introContent = {
  heading: 'Why we believe a safety plan is the right move',
  headingEmphasis: 'safety plan',
  body: 'A plan is a light in the dark. Watch to see how we help you find your own steady ground when the world gets rough.',
  cta: { label: 'Build your plan', to: '/wizard#build-plan' },
};

/** Accessible name of the purpose video player (the link itself is set on the admin page). */
export const purposeVideoLabel = 'Video: how a safety plan helps';

export const heroContent = {
  heading: "Let's plan together",
  body: 'You are not alone in this. Build your own safety plan now or find immediate help.',
  cta: { label: 'Build Safety Plan', to: '/wizard#build-plan' },
};

export const featureContent = {
  intro:
    'We believe every young person deserves a safe place to rely on. Our work is to make sure you have the tools to cope with any crisis.',
  items: [
    {
      heading: 'Always there to help',
      text: "We're dedicated to ensuring LGBTQ+ young people never feel alone. Our passionate and empathetic counselors are there to provide unconditional support all day, every day - no exceptions. And, we offer a variety of ways for young people to find help so they can chose the method that's best for them.",
    },
    {
      heading: 'All are welcome',
      text: "We embrace uniqueness and welcome every person who reaches out with open ears and open hearts - regardlesss of what they're struggling with.",
    },
  ],
};

export const footerNavLinks = [
  { label: 'Get Help', to: '/resources' },
  { label: 'Home', to: '/' },
  { label: 'Resources', to: '/resources' },
  { label: 'Create plan', to: '/wizard#build-plan' },
  { label: 'Donate', to: 'https://www.thetrevorproject.org/donate/' },
];

export const footerLegalLinks = [
  { label: 'Privacy policy', to: '/privacy' },
  { label: 'Terms of service', to: '/terms' },
];

export const footerCredit = { label: 'The Trevor Project', to: 'https://www.thetrevorproject.org' };
export const footerNavAriaLabel = 'Footer';

const en = {
  navLinks,
  navActions,
  navLanguageLabel,
  navRegionLabel,
  regionOptions,
  primaryNavAriaLabel,
  toggleMenuAriaLabel,
  introContent,
  purposeVideoLabel,
  heroContent,
  featureContent,
  footerNavLinks,
  footerLegalLinks,
  footerCredit,
  footerNavAriaLabel,
};

const es: typeof en = {
  navLinks: [
    { label: 'Inicio', to: '/' },
    { label: 'Recursos', to: '/resources' },
    { label: 'Crear plan', to: '/wizard' },
  ],
  navActions: {
    primary: { label: 'Obtener ayuda', to: '/resources' },
    secondary: { label: 'Donar', to: 'https://www.thetrevorproject.org/donate/' },
  },
  navLanguageLabel: 'Idioma',
  navRegionLabel: 'Región',
  regionOptions: [
    { code: 'us', label: 'Estados Unidos' },
    { code: 'mx', label: 'México' },
    { code: 'global', label: 'Global' },
  ],
  primaryNavAriaLabel: 'Principal',
  toggleMenuAriaLabel: 'Alternar menú',
  introContent: {
    heading: 'Creemos que un plan de seguridad es la decisión correcta',
    headingEmphasis: 'plan de seguridad',
    body: 'Un plan es una luz en la oscuridad. Descubre cómo te ayudamos a encontrar tu propio equilibrio cuando el mundo se pone difícil.',
    cta: { label: 'Crea tu plan', to: '/wizard#build-plan' },
  },
  purposeVideoLabel: 'Video: cómo te ayuda un plan de seguridad',
  heroContent: {
    heading: 'Planeemos juntos',
    body: 'No estás por tu cuenta. Crea tu propio plan de seguridad ahora o encuentra ayuda inmediata.',
    cta: { label: 'Crear plan de seguridad', to: '/wizard#build-plan' },
  },
  featureContent: {
    intro:
      'Creemos que cada joven merece un lugar seguro en el cual apoyarse. Nuestro trabajo es asegurarnos de que tengas las herramientas para afrontar cualquier crisis.',
    items: [
      {
        heading: 'Siempre aquí para ayudar',
        text: 'Nos dedicamos a garantizar que las personas jóvenes LGBTQ+ nunca se sientan solas. Nuestro personal de consejería, apasionado y empático, brinda apoyo incondicional todo el día, todos los días, sin excepciones. Además, ofrecemos distintas formas de encontrar ayuda para que puedas elegir el método que mejor te funcione.',
      },
      {
        heading: 'Todas las personas son bienvenidas',
        text: 'Celebramos la individualidad y recibimos con oídos y corazones abiertos a cada persona que se acerca, sin importar por lo que esté pasando.',
      },
    ],
  },
  footerNavLinks: [
    { label: 'Obtener ayuda', to: '/resources' },
    { label: 'Inicio', to: '/' },
    { label: 'Recursos', to: '/resources' },
    { label: 'Crear plan', to: '/wizard#build-plan' },
    { label: 'Donar', to: 'https://www.thetrevorproject.org/donate/' },
  ],
  footerLegalLinks: [
    { label: 'Política de privacidad', to: '/privacy' },
    { label: 'Términos de servicio', to: '/terms' },
  ],
  footerCredit: { label: 'The Trevor Project', to: 'https://www.thetrevorproject.org' },
  footerNavAriaLabel: 'Pie de página',
};

/** The main page texts written in the code, per language. */
export const welcomeContentByLanguage = { en, es };

/**
 * The parts of the home page admins can change from the admin page: the intro,
 * the photo section and the features section. The navbar, the footer and the
 * region names always come from the code.
 */
export const EDITABLE_WELCOME_SECTIONS = ['introContent', 'heroContent', 'featureContent'] as const;

/** The editable sections of the home page texts in one language (what the admin page lists). */
export function editableWelcomeContent(language: keyof typeof welcomeContentByLanguage) {
  const content = welcomeContentByLanguage[language];
  return Object.fromEntries(EDITABLE_WELCOME_SECTIONS.map((section) => [section, content[section]]));
}

/** Whether a text path (e.g. `heroContent.cta.label`) belongs to a section admins can change. */
export function isEditableWelcomePath(path: string): boolean {
  return EDITABLE_WELCOME_SECTIONS.some((section) => path.startsWith(`${section}.`));
}

/** Only the changes to editable sections, so a change saved to any other text is never shown. */
function editableOverrides(overrides: Record<string, string> | undefined) {
  if (!overrides) return undefined;
  return Object.fromEntries(Object.entries(overrides).filter(([path]) => isEditableWelcomePath(path)));
}

/**
 * The main page texts (navbar, welcome sections, footer) in the active
 * language, with the changes admins saved for the intro, photo and features
 * sections put in. Routes, URLs and codes (`to`, `code`) always come from the code.
 */
export function useWelcomeContent() {
  const { language } = useLanguage();
  const { texts } = useSiteConfig();
  const overrides = texts[language];
  return useMemo(() => applyTextOverrides(welcomeContentByLanguage[language], editableOverrides(overrides)), [language, overrides]);
}

# Safety Plan Web App - Development Context

## Project Overview
A trauma-informed, privacy-first web application for LGBT+ youth to create a personalized safety plan during mental health emergencies. The app is designed to feel calm, non-judgmental, and supportive while giving users full control over their information.

## Product Direction
This project is being built as a frontend-first experience with a simple, browser-based admin panel. The first version prioritizes:
- privacy and autonomy
- accessibility and readability
- clear, supportive guidance
- a calm mobile-first experience
- content (main page texts, crisis resources, wizard questions) that authorized admins can update from the admin page, stored in Firestore
- crisis resources that match the user's region, read from a Firestore database (see "Region identification for resources (MPI-216)")

## Core Values
- Privacy first: no accounts, no persistent user tracking, no analytics
- Accessibility: WCAG 2.1 AA minimum target
- Trauma-informed: non-clinical, non-shaming language and no forced interactions
- Autonomy: users control their plan and can choose what to share
- Safety-minded: clear crisis resources and calm, supportive UX

## Current Technical Stack
- Frontend: React with TypeScript
- Build tool: Vite
- Styling: Tailwind CSS
- Routing: React Router
- Persistence:
  - safety plan data: sessionStorage
  - admin configuration: Firestore (`siteConfig`, `resources`), cached in localStorage for visitors
- Hosting target: Vercel
- Backend: none of our own; admins sign in with Firebase Authentication and write to Firestore directly, protected by the security rules
- Database: Firebase Firestore: visitors only read (crisis resources and the site configuration); admins write. Configured in [firebase.ts](src/firebase.ts) from `VITE_FIREBASE_*` env vars (`.env`, see "Firebase setup"); security rules in [firestore.rules](firestore.rules); Firebase Analytics is intentionally **not** initialised

## Current Implementation Status
The initial version now includes:
- a welcome page with an introduction to safety planning
- a resources page with crisis support links and community resources
- a six-step wizard for building a personalized safety plan
- a completed plan view that can be printed
- an admin configuration page behind Firebase Authentication (see "Admin configuration page (MPI-218)")
- browser-based persistence for the plan; editable content saved in Firestore
- the whole site in English and Spanish, switchable at any time from the navbar (see "Multilanguage (English / Spanish)")
- a region preference (United States / Mexico / Global) in the navbar, with regional date and phone formats (see "Localization (region: United States / Mexico / Global)")
- crisis resources from Firestore filtered by that region, with international resources as a fallback (see "Region identification for resources (MPI-216)")

## Core Experience

### 1. Welcome Page
- warm, clear introduction to what a safety plan is
- prominent call to action to start the wizard
- link to resources
- calm, low-pressure language

### 2. Resources Page
- crisis hotlines and supportive resources
- resources for the selected region first, then international ones
- links open in new tabs
- easy to read, accessible layout
- designed for quick access during difficult moments

### 3. Safety Plan Wizard
The wizard is structured as a six-step flow:
1. Warning signs and triggers
2. Coping strategies
3. Support people
4. Professional resources
5. Environment changes
6. Reason for living

UX expectations:
- progress indicator throughout the flow
- each list section (warning signs, coping, supports, environment) is answered in the user's own words in a list of input fields (one to start, `DEFAULT_ANSWER_FIELDS`). An "Add another …" button adds a field and each field can be removed (one always stays). The field placeholder and the add button text come from each step's `placeholder` and `addLabel` in [defaultConfig.ts](src/data/defaultConfig.ts). The preset options are shown underneath only as optional suggestion chips. A section can be continued with written entries, picked suggestions, or both. Entries are stored per question in `SafetyPlanData.answers[<question id>]` (one string per field) and are never translated on a language switch; picked suggestions still are
- with more than one field, the user can rank their written entries (MPI-228, see "Ranking answers (MPI-228)")
- the completed plan and the share text list each section as bullet points: the written entries in the order the user ranked them (blank fields skipped) followed by any picked suggestions
- links into the wizard from anywhere except the navbar (welcome page CTAs, footer, "How the plan works" cards) use a hash (`/wizard#build-plan`, or `#<step id>` to open that step), which scrolls to the "Build your plan" form and moves focus to its heading. The navbar "Create plan" link has no hash and lands at the top of the page
- simple save/continue behavior using browser storage; the current section is saved too, so a reload resumes where the user left off
- supportive language at each step
- no forced interaction or alarming animation

### Ranking answers (MPI-228)
Users put the written entries of a list section in order of what matters most to them. All of it lives in [SectionAnswerField.tsx](src/components/wizard/SectionAnswerField.tsx) and only shows when the section has two or more fields:
- **Scope:** only the written entries, within one section. Picked suggestion chips are not ranked and still come after the written entries in the plan. Nothing moves between sections.
- **Drag:** each row has a `⠿` handle on the left. It uses Pointer Events, so mouse, touch and pen all work with no library. The handle has `touch-none`, so a touch drag doesn't scroll the page. The list reorders live as the pointer passes the middle of another row, and the row being dragged gets `border-brand-purple`. The handle is `aria-hidden`; keyboard and screen-reader users use the buttons below.
- **Accessible alternative:** each row has ↑ / ↓ buttons (styled like the × remove button). ↑ is disabled on the first row and ↓ on the last. Focus follows the moved answer to its new row and switches to the other button when the answer reaches an end.
- **Screen readers:** a polite `aria-live` region announces `movedAnnouncement` ("{answer} moved to position {position} of {total}"; a blank entry is named by the field placeholder). The `reorderHint` text is shown above the fields and is also the answers group's `aria-describedby`.
- **Saving:** a move calls `onChange` with the new array, so it is saved to `SafetyPlanData.answers` (sessionStorage) the same way typing is. `writtenAnswers()` keeps that order for the completed plan and the share text. No data model change.
- **Copy:** `reorderHint`, `moveUpLabel`, `moveDownLabel` and `movedAnnouncement` in `buildPlanContent` ([wizardContent.ts](src/data/wizardContent.ts)), in English and Spanish. The button labels follow the remove button pattern ("Move up warning sign 2").
- **Tests:** [SectionAnswerField.test.tsx](src/components/wizard/SectionAnswerField.test.tsx) checks that the controls only show with 2+ fields, up/down moves and disabled ends, focus following, the announcements, live reordering while dragging (mouse and touch, down and back up, by faking row rects since jsdom has no layout), cancel, ignored stray or non-primary pointers, and `touch-none`. [WizardPage.test.tsx](src/pages/WizardPage.test.tsx) checks that the ranked order is saved.

### 4. Completed Plan Page
- full plan displayed in a clean, printable format, inside its own card (an `<article>` titled "My Safety Plan" / "Mi plan de seguridad" with a white background, black border and a thin divider between sections) so it reads as a separate document from the page. The card is left out when the plan has no entries
- print action for paper use
- restart action for creating a new plan: "Make a new plan" / "Hacer un nuevo plan" asks for confirmation, erases the saved plan and section from sessionStorage, and reopens the wizard at the first section (`/wizard#build-plan`)
- gentle reminder about getting support if needed
- layout (MPI-233): on wide screens (`lg`) the plan and the "A gentle reminder" card sit side by side in a grid, the card on the left and the plan with its buttons on the right. On smaller screens they stack, with the card after the plan at the bottom of the page. The card comes after the plan in the DOM (so screen readers and the mobile layout read the plan first) and is moved into the first column with `lg:col-start-1 lg:row-start-1`
- the "print, save as PDF or share" text is a tooltip on an info icon next to "Keep it close to you and don't forget to ask for help if you need it" (`completedPlanHeroContent.tip` / `tipLabel`). The tooltip is the reusable [InfoTooltip](src/components/common/InfoTooltip.tsx): opens on mouse hover and on tap/click/Enter/Space, closes with Escape, a second click or a tap elsewhere, is announced through a polite live region, and is hidden when printing

### 5. Admin Configuration Page (MPI-218)
See "Admin configuration page (MPI-218)" below for how it works. In short, at `/admin` an admin signs in with their Firebase account and can:
- change any text on the main page (home sections, navbar, footer) in English and Spanish
- set the home page's purpose video (MPI-250)
- add, edit, deactivate and delete crisis resources for any region and language
- add, edit, reorder and delete wizard questions
- everything is saved to Firestore and shows for every visitor
- designed to feel like part of the main website rather than a separate admin backend

## Admin configuration page (MPI-218)

### Access
- Firebase Authentication with **Google** (`signInWithPopup` + `GoogleAuthProvider`, always showing the account chooser) in [useAdminAuth.ts](src/hooks/useAdminAuth.ts); there are no passwords. An account is an admin only if its email is verified, **and** is at `thetrevorproject.org` or a subdomain (`ADMIN_DOMAINS` / `isAdminDomainEmail()`, mirrored by `isAdminDomain()` in the rules and in the add-admin script), **and** `admins/{email in lowercase}` exists in Firestore (`adminDocId()`); the page checks it after sign-in and **the Firestore rules check the same thing on every write** (`request.auth.token.email.lower()`, `email_verified` and `sign_in_provider == 'google.com'`), so hiding the editor is not the only protection. Closing the Google window shows no error; a blocked pop-up or an unauthorized domain gets its own message.
- Admins are managed with `npm run add-admin -- person@example.org` ([scripts/addAdmin.cjs](scripts/addAdmin.cjs), uses `serviceAccountKey.json`): it only writes `admins/{email}`, so a person can be added before they ever sign in. `--remove` takes access away, `--list` lists admins. Entries from the earlier email/password version were keyed by uid and no longer work; `--list` flags them and re-adding the email removes them.
- One-time Firebase console setup: **Authentication → Sign-in method → Google → Enable**, the site's domain in **Authentication → Settings → Authorized domains**, then deploy the rules (`npm run deploy:rules`).
- The admin page and Firebase Auth are lazy-loaded ([App.tsx](src/App.tsx), [firebaseAuth.ts](src/firebaseAuth.ts)): visitors never download or start Firebase Auth.

### Layout
- Same look as the rest of the site ([AdminPage.tsx](src/pages/AdminPage.tsx)): `WelcomeNavbar` and `WelcomeFooter` (logos, orange bar), `font-body`, content on `brand-gray`, black-bordered `rounded-3xl` cards, `brand-purple` pill buttons and tabs, `brand-orange` for problems. Shared classes are in [adminStyles.ts](src/components/admin/adminStyles.ts). `/admin` no longer uses `AppShell` (which is now unused).
- **Main card:** title, who is signed in, "Sign out", and the section tabs: Main page texts / Purpose video / Resources / Wizard questions.
- **Under it, the scope tabs:** **Language** (English / Español) and **Region** (Global / United States / Mexico), plus a line saying what is being edited ("Editing the Spanish content for Mexico."). They start at the site language and Global. They only change what the editors show, not the site's own language or region (the navbar dropdowns still do that). All tab rows use [TabList.tsx](src/components/admin/TabList.tsx) (WAI-ARIA tabs: arrow keys, Home, End).
- **Edits survive switching tabs.** Each editor keeps one draft for every language × region and all three editors stay mounted (hidden when not selected), so an admin can go through every combination and publish everything with one Save.

### Regions: Global is the base
Every region (`us`, `mx`) shows what it changed and otherwise falls back to Global; Global falls back to the code.
- **Main page texts** ([MainTextsEditor.tsx](src/components/admin/MainTextsEditor.tsx)): only the home page's **intro, photo and features sections** (`EDITABLE_WELCOME_SECTIONS` in [welcomeContent.ts](src/data/welcomeContent.ts)); the navbar, footer and region names are not editable. One field per text, in the picked language. A change stored earlier for any other text is ignored by the site and dropped on the next save. In a region, an untouched field shows (and has as placeholder) the Global text, including unsaved Global edits. Only texts that differ from what the region would otherwise show are stored, in `siteConfig/content` as `{ texts: { global: { en: { "<path>": "text" }, es: {...} }, us: {...}, mx: {...} } }` (paths like `heroContent.cta.label`; the first version's `{ texts: { en, es } }` is read as Global). Badges say "Changed" (Global) or "Changed for Mexico", and the reset button is "Use original text" in Global, "Use Global text" in a region. Routes, URLs and codes are never editable. Visitors get `textsForRegion()`: the region's texts on top of Global's.
- **Purpose video** (MPI-250, [PurposeVideoEditor.tsx](src/components/admin/PurposeVideoEditor.tsx), [purposeVideo.ts](src/lib/purposeVideo.ts)): one link per language and region; a region with no link of its own uses Global's for that language (no fallback across languages: paste the same link in both to show it to everyone). Accepted links (`parseVideoUrl()`): https YouTube (`watch`, `youtu.be`, `embed`, `shorts`, `live`; the `t`/`start` time is kept), Vimeo (`vimeo.com/<id>[/<hash>]`, `player.vimeo.com/video/<id>`), or a direct link to an `.mp4`, `.m4v`, `.webm`, `.ogg`/`.ogv` file. YouTube plays from `youtube-nocookie.com` and Vimeo with `dnt=1`, so watching sets no tracking cookies; nothing autoplays. The editor flags links that can't be played (and blocks Save, listing which language · region has one), says when there is no video or the region uses Global's, and previews a playable one. Stored in `siteConfig/video` as `{ urls: { global: { en, es }, us: {...}, mx: {...} } }`; `saveVideoUrls()` refuses unplayable links and `parseVideoUrls()` drops any when reading.
- **Resources** ([ResourcesEditor.tsx](src/components/admin/ResourcesEditor.tsx), [adminResources.ts](src/lib/adminResources.ts)): the Region tab picks the list (`US`, `MX`, `GLOBAL`; inactive ones included); "Add resource" starts in that region (the form can still move it). The form edits name and description in the picked language and stays open with its changes when the tabs change. Same validation as `toRegionResource`; fields the form doesn't show (`type`, `hours`, `languages`) are kept; new ids are `<region>-<name>`. `npm run seed-resources` still **replaces** the documents listed in `scripts/resources.json`, overwriting admin edits to those.
- **Wizard questions** ([QuestionsEditor.tsx](src/components/admin/QuestionsEditor.tsx)): Global's list is edited directly. A region shows "Mexico uses the Global questions" until the admin clicks "Customize questions for Mexico", which copies Global's list (from then on Global changes don't reach it); "Use the Global questions for Mexico" goes back. Each question's texts are edited in the picked language; type, order and suggestions count are shared (the hint shows the suggestion count per language). Saving writes only the regions that changed: `siteConfig/wizard` (Global), `siteConfig/wizard-us`, `siteConfig/wizard-mx` (`{ questions: WizardQuestion[] }`); a region going back to Global, or Global equal to the defaults ("Restore original questions"), deletes its document. `validateQuestions()` blocks saving with no questions, a title missing in a language (named in the message), or suggestion lists of different lengths. A new question's id comes from its English title. The info-icon explanations (`questionHelpContent` in `wizardContent.ts`) exist only for the original question ids.

### How the site uses it
- [SiteConfigContext.tsx](src/context/SiteConfigContext.tsx) (inside `RegionProvider` in [App.tsx](src/App.tsx)) reads `siteConfig/content` and the three wizard documents once, caches them in localStorage (`safety-plan-site-config`; public content, not user data), and gives every page the version for the visitor's region: `questionsForRegion()` (region → Global → `defaultQuestions`) and `textsForRegion()`. Unusable saved lists are ignored. The admin page pushes its saves into the same context, so changes show immediately.
- The home page intro ([IntroSection.tsx](src/components/welcome/IntroSection.tsx)) uses `usePurposeVideo()`: with a playable link for the visitor's region and language it shows [PurposeVideo.tsx](src/components/welcome/PurposeVideo.tsx) (embedded player, or `<video controls>` for files, full width at 16:9, rounded); **without one there is no video area at all** (the old gray image placeholder is gone). A video file that fails to load hides itself. The video document is read separately, so if it can't be read (e.g. rules not deployed yet) the texts and questions still load.
- `useWizardSteps()` ([siteConfig.ts](src/context/siteConfig.ts)) gives the questions in the active language; the wizard, the completed plan, the PDF and the .txt all use it. If a visitor changes region mid-wizard, the questions follow the new region; answers are kept by question id.

### Plan data model (changed in MPI-218)
`SafetyPlanData` is now keyed by question id instead of fixed fields: `answers[id]` (written entries), `selected[id]` (picked suggestions), `texts[id]` (free-text answers). `normalizePlan()` in [defaultConfig.ts](src/data/defaultConfig.ts) converts plans saved by older versions (`warningSigns`, `answers.warningSigns`, `message`…) when they are loaded. The completed plan shows one section per question in wizard order, headed by its `planLabel`; answers to deleted questions stay in the session but are not shown.

## Privacy and Data Model
- No user accounts
- No database storage for user plans
- The only database is Firestore. Visitors only **read** public content from it (crisis resources, main page texts, wizard questions); nothing about the user is sent or stored there. Only admins, signed in with Firebase Authentication, write to it
- No analytics or third-party trackers (Firebase Analytics is not used)
- The safety plan is stored only in the browser session
- Admin content is stored in Firestore (`siteConfig`, `resources`); who is an admin is in `admins`
- This is intentionally simple and privacy-preserving, not production-grade security

## Accessibility and Design Principles
- mobile-first responsive layout
- semantic HTML and clear heading structure
- large touch targets for mobile use
- readable typography and high contrast
- visible focus states
- no shame-based or overly clinical language
- calm visual design informed by the Figma prototype

### Typography and Free Resources readability (MPI-249)
- **Script words inside regular text** (Caveat next to Manrope, e.g. "Create *your* safety plan") use the `font-script-inline` utility from [index.css](src/index.css): `font-size: 1.45em`, `line-height: 1`. Caveat's x-height is 0.40em against Manrope's 0.54em, so at the same size it looks tiny; 1.45em evens it out, and being relative it scales with the surrounding text at every breakpoint. Never give these spans their own `text-*` size. Standalone script text (feature headings, the script `PillButton`) keeps `font-script`. The PDF uses the same ratio (Caveat 41pt in a 28pt heading).
- **Free Resources** ([FreeResources.tsx](src/components/resources/FreeResources.tsx)): black on `brand-purple` was 4.45:1 (fails AA), so the section heading and lead are white (4.72:1) and every resource (Trevor, 988, Firestore ones) sits on its own card: `brand-ink` on white (17.6:1) or white on `neutral-900` in dark mode. Card links are underlined and use `brand-purple-dark` (`#4b2fd6`, 7.85:1 on white) or `brand-purple-light` in dark mode (6.28:1 on neutral-900), with a visible focus outline. Cards are as tall as their own content (`items-start` on the card row and grid, no `flex-1`/`mt-auto`), so a short resource doesn't leave empty space. The script words on the cards set `[--script-inline-boost:2px]`, making them 2px bigger than the shared 1.45em. Every card image uses `CARD_IMAGE_CLASS` (`h-[200px] sm:h-[240px] object-cover`), so cards line up whatever each picture's proportions (the 988 logo stays whole at every width), and a Firestore resource without `imageUrl` gets a decorative placeholder of the same height (white Trevor avatar on `brand-purple-light`).

## Multilanguage (English / Spanish)
Every page, including the accessibility panel and the admin page, is available in English (`en`) and Spanish (`es`). The user can switch at any moment from the **Language / Idioma** dropdown in the desktop navbar or from the mobile menu, and the admin page has its own language toggle that also selects which language's content is being edited.

### How the language is chosen
- The active language lives in `LanguageProvider` ([LanguageContext.tsx](src/context/LanguageContext.tsx)), mounted in [App.tsx](src/App.tsx) around the routes and the accessibility provider.
- On first load, `loadStoredLanguage()` ([language.ts](src/context/language.ts)) uses a previously saved choice if there is one, otherwise the browser language (`es-*` → Spanish, anything else → English).
- The choice is saved in `localStorage` under `safety-plan-language`. Like the theme, this is a preference, not user data.
- When the language changes, the provider also updates `<html lang>`, the browser tab title and the meta description, so screen readers and the browser use the right language.
- Read-aloud (accessibility panel) uses a voice in the active language, and the panel's section names update after a switch.

### Where the text lives
All user-facing copy lives in `src/data/`, never directly in components. Each content file follows the same pattern:

```ts
export const thingContent = { heading: 'English text', ... };  // English
const en = thingContent;
const es: typeof en = { heading: 'Texto en español', ... };     // Spanish
export function useThingContent() {
  const { language } = useLanguage();
  return language === 'es' ? es : en;
}
```

- `const es: typeof en` makes TypeScript reject a Spanish version that is missing a key or has an extra one.
- Components call the hook (`const { heroContent } = useWelcomeContent();`) and never import text in a specific language.
- Routes, URLs and ids (`to`, `url`, `id`, `stepId`, `field`, `category`) must be identical in both languages; only the text is translated.
- The English exports (`thingContent`) are still exported so existing tests can reference the default copy.

| File | Used by |
| --- | --- |
| `welcomeContent.ts` | navbar, footer, welcome page |
| `resourcesContent.ts` | resources page, "Get help" tab of the accessibility panel |
| `wizardContent.ts` | wizard page and its components |
| `defaultConfig.ts` | default wizard questions (`defaultQuestions`, EN and ES in each question; admins can replace them), plan helpers |
| `completedPlanContent.ts` | completed plan page |
| `accessibilityContent.ts` | accessibility widget and panels |
| `adminContent.ts` | admin page |
| `appShellContent.ts` | admin layout (`AppShell`) |
| `themeToggleContent.ts` | dark / light mode button |

### Wizard answers and the language switch
The plan stores the text of the options the user picked (e.g. `"Crying"`). So that answers are not left in the old language, `localizePlan()` in [defaultConfig.ts](src/data/defaultConfig.ts) translates them:
- preset options are matched by their **position** in the question's option list (the admins' version when there is one), so `options.en[i]` must mean the same as `options.es[i]`;
- anything the user typed and the free-text answers are kept exactly as written;
- the wizard re-translates its saved plan when the language changes, and the completed plan page translates on display.

### Adding or changing text
1. Edit the English value and the Spanish value in the same `src/data/*Content.ts` file. Both are required.
2. For wizard options, keep both lists in the same order and the same length.
3. Run `npm test`. `src/data/translations.test.tsx` fails if the two languages stop matching.

### Adding another language
1. Add the code to `Language` and `LANGUAGE_OPTIONS` in [language.ts](src/context/language.ts), and update the checks in `loadStoredLanguage()`.
2. Add its title and description to `DOCUMENT_META` in [LanguageContext.tsx](src/context/LanguageContext.tsx).
3. Add a translated object to each file in `src/data/` and return it from that file's hook.
4. Add it to every question in `defaultQuestions` ([defaultConfig.ts](src/data/defaultConfig.ts)); `Localized<T>` in [app.ts](src/types/app.ts) then requires it everywhere, and the admin page shows a column for it.
5. Add the language to the tests (see "Multilanguage tests" below).

## Localization (region: United States / Mexico / Global)
Separate from the language, the user can say where they are from the **Region / Región** dropdown in the desktop navbar or from the mobile menu: **United States**, **Mexico**, or **Global** for the rest of the world. Language and region are independent (e.g. Spanish in the United States is valid). The region decides which crisis resources are shown on the resources page (see "Region identification for resources (MPI-216)").

### How the region is chosen
- The active region lives in `RegionProvider` ([RegionContext.tsx](src/context/RegionContext.tsx)), mounted in [App.tsx](src/App.tsx) inside `LanguageProvider`.
- On first load, `loadStoredRegion()` ([region.ts](src/context/region.ts)) uses a previously saved choice, otherwise `DEFAULT_REGION` (`us`, the original market). The region is **not detected yet** from the browser or IP; consented auto-detection is planned in MPI-216 (see below).
- The choice is saved in `localStorage` under `safety-plan-region`. Like the language and theme, it is a preference, not user data.
- `useRegion()` without a provider returns `us` with a no-op setter, so components render in isolation.
- The option labels live in `welcomeContent.ts` (`navRegionLabel`, `regionOptions`), in both languages; the codes (`us`, `mx`, `global`) are the same in both. "Global" is the label in both languages.

### Regional formats
[locale.ts](src/lib/locale.ts) holds the formatting helpers. Components should use the `useLocale()` hook, which binds them to the current language + region (locale tag `en-US`, `es-MX`, `es-US`, `en-MX`; for `global` only the language, `en` / `es`):
- `formatDate` / `formatTime`: `Intl.DateTimeFormat` with the locale (US `3/5/2026`, MX `5/3/2026`).
- `formatPhoneNumber`: US `(866) 488-7386`; MX `55 1234 5678` (Mexico City, Guadalajara, Monterrey) or `222 123 4567`. A leading `+1` / `+52` is accepted. Short codes (`988`, `911`) and anything that is not a 10-digit national number are returned unchanged, so a number is never broken. In `global` numbers are always shown as written, since no single format applies.
- `toTelHref`: international `tel:` link (`tel:+525512345678`); short codes stay as they are. In `global` no country code is added and a leading `+` is kept.

### Adding another region
1. Add the code to `Region`, `REGION_CODES` and `isRegion()` in [region.ts](src/context/region.ts).
2. Add its label to `regionOptions` in both languages in `welcomeContent.ts`.
3. Add its country code (and phone format, if different) in [locale.ts](src/lib/locale.ts). A region without a country, like `global`, needs no country code; handle it like `global` in `toLocaleTag`, `formatPhoneNumber` and `toTelHref`.
4. Add it to the tests below.

### Region tests
| Test file | What it checks |
| --- | --- |
| [region.test.ts](src/context/region.test.ts) | saved region (including `global`), default `us`, no detection from the browser locale, invalid saved values, no-provider default |
| [RegionContext.test.tsx](src/context/RegionContext.test.tsx) | switching from the desktop dropdown and the mobile menu, saving and restoring the choice, Spanish labels, independence from the language dropdown |
| [locale.test.tsx](src/lib/locale.test.tsx) | locale tags (language only for `global`), date/time formats per locale, US/MX phone formats and fallbacks, numbers unchanged in `global`, `tel:` links, `useLocale()` following both selectors |

To start a test in a region, set `localStorage.setItem(REGION_STORAGE_KEY, 'mx')` before rendering; `renderResponsive` already wraps the UI in `RegionProvider`.

## Region identification for resources (MPI-216)
Branch: `mpi-216-region-identification` (created from `mpi-215-localization`, which holds the region selector).

### User story
As a user who is visiting the page from a particular location, I want to be shown the right resources that apply for me, so that I can actually contact anyone I need.

### Feature description
Detect (with user consent/control) or allow manual selection of the user's region, and surface crisis resources, hotlines and support services that are actually relevant and reachable from that location.

### Why
- Business value: a crisis hotline number that doesn't work in a user's country is worse than unhelpful — it can waste critical time during a crisis. Region-relevant resources directly support the app's core safety mission.
- Success metrics: 95%+ of users in supported regions are shown at least one working, region-appropriate crisis resource; near-zero "non-functional resource" reports from users.
- Permissions needed: any IP-based geolocation service/API used for auto-detection.

### Acceptance criteria
1. GIVEN a user opens the crisis resources section WHEN their region can be detected THEN resources relevant to that region are shown first, clearly labelled by region.
2. GIVEN a user does not want their location auto-detected, or auto-detection fails, WHEN they view the crisis resources section THEN they are given a manual way to select their region/country.
3. GIVEN a user's region has no dedicated resources in the database WHEN they view the crisis resources section THEN they are shown clearly labelled international/general resources as a fallback, rather than an empty or broken page.
4. GIVEN a user selects or is shown a region-specific resource WHEN they attempt to use it THEN the resource is verified as currently active and correctly formatted for that region.
5. GIVEN a user is concerned about privacy WHEN their region is being detected THEN it is done transparently, with a visible note about what is used to determine their location and no more precise than necessary.

Out of scope: real-time verification/monitoring of third-party hotline uptime, and precise GPS-based location detection.

### Status
| Criterion | Status |
| --- | --- |
| 1. Region resources first, labelled | Region first: done for the **selected** region (detection pending). Region headings were removed at the user's request; the selected region is shown in the navbar Region dropdown |
| 2. Manual selection | Done — the Region dropdown from MPI-215 (navbar + mobile menu) |
| 3. International fallback | Done — `GLOBAL` resources always shown after the regional ones; The Trevor Project card is always shown, even when Firestore is unreachable |
| 4. Active + correctly formatted | Done — only `isActive: true` documents with a valid contact are shown; phones use the resource region's format and an international `tel:` link |
| 5. Transparent detection note | Pending — needs the auto-detection, plus the note's copy and design from the user |

Pending (needs user decisions before building): which IP geolocation service to use (it is a third-party call, so it must be opt-in and country-level only), the consent UI, and the privacy note text. Until then the region stays a manual preference.

### Firebase setup (config and security rules)
- **Web config via env vars.** [firebase.ts](src/firebase.ts) reads `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` and `VITE_FIREBASE_APP_ID` (typed in [vite-env.d.ts](src/vite-env.d.ts)). Copy [.env.example](.env.example) to `.env` and fill it from Firebase Console → Project settings → Your apps. `.env` / `.env.*` are git-ignored; only `.env.example` is committed. On Vercel, set the same variables in the project's Environment Variables.
- These values are **not secrets**: Vite embeds them in the built bundle, so anyone can read them from the live site. Keeping them out of the repo just avoids publishing the project's details in the open-source code; the data is protected by the rules below. Restrict the API key to the site's domains in Google Cloud → APIs & Services → Credentials.
- If any variable is missing, `db` is `null`, an error is logged, and `useResources` reports an error: the page still renders the static Trevor (and 988 in the US) cards instead of crashing.
- **Security rules** live in [firestore.rules](firestore.rules) (wired in [firebase.json](firebase.json)): anyone can read `resources` documents whose `isActive` is `true` (so queries must filter `isActive == true`, as `useResources` does) and the `siteConfig` documents (`content`, `wizard`, `wizard-us`, `wizard-mx`). Admins (verified Google email with an `admins/{email}` entry) can read every resource and create, update (shape-checked) and delete resources and the `siteConfig` documents (`content`, `wizard`, `wizard-us`, `wizard-mx`). A signed-in user can read only the `admins` entry of their own verified email; `admins` is never written from the browser. Every other path is closed. The scripts use the Admin SDK, which bypasses the rules. **Deploy the rules after merging this**, or admin saves will be rejected.
- **Deploying the rules:** install the Firebase CLI (`npm install -g firebase-tools`), `firebase login`, then `firebase use --add` once to pick the project (writes `.firebaserc`, git-ignored), and run `npm run deploy:rules` (`firebase deploy --only firestore:rules`).

### Firestore data model
Collection `resources`, one document per resource (flat, no subcollections):

| Field | Type | Notes |
| --- | --- | --- |
| `region` | `"US"` \| `"MX"` \| `"GLOBAL"` | required; maps to the app regions `us` / `mx` / `global` |
| `isActive` | boolean | required; only `true` is shown (the "verified as active" switch for admins) |
| `name` | string or `{ en, es }` | required |
| `description` | string or `{ en, es }` | optional |
| `phone` | string | optional; digits, spaces and `+ ( ) . -` only. Formatted with `formatPhoneNumber` for the resource's region; `GLOBAL` numbers are shown as written |
| `url` | string | optional; must start with `https://` |
| `order` | number | optional, default `99`; order inside its region group |
| `imageUrl` | string | optional; `https://` URL of the card image (e.g. a Firebase Storage download URL). Cards without it render without the picture |
| `type`, `hours`, `languages` | string, string, string[] | optional; stored but not shown yet (e.g. `"hotline"`, `"24/7"`, `["es"]`) |

A document needs a `name` and at least one of `phone` / `url`; anything else (unknown region, `http://` links, text in `phone`…) is skipped, never shown broken. With `{ en, es }` text, the active language is used and the other one is the fallback.

The Firestore security rules ([firestore.rules](firestore.rules)) allow reading active `resources/{id}` documents only. The query is `isActive == true` + `region in [<region>, "GLOBAL"]` (only `["GLOBAL"]` when the region is Global).

### Adding resources (seed script)
Resources are listed in [scripts/resources.json](scripts/resources.json), one object per organization, with the fields of the table above, plus two optional keys:
- `id`: the document id. Without it the id is built from the region and name (`mx-safe-space-hotline`), so running the script again **updates** the same documents instead of duplicating them. Give an `id` to keep an existing document (e.g. one created from the console).
- `image`: a local image (`.png`, `.jpg`, `.jpeg`, `.webp`) relative to the JSON file, e.g. `"resource-images/hotline.png"` (folder [scripts/resource-images/](scripts/resource-images/)). It is uploaded to Firebase Storage at `resources/<id>.<ext>` and its download URL is saved as `imageUrl`. Use `imageUrl` instead when the image is already online. Firebase Storage must be enabled in the project for this.

Commands (from the project root, needs `serviceAccountKey.json`):
- `npm run seed-resources -- --dry-run` — validates the file and prints the document ids; writes nothing.
- `npm run seed-resources` — writes every resource in `scripts/resources.json`.
- `npm run seed-resources -- path/to/other.json` — uses another file.

Rules: the whole file is validated first and nothing is written if any entry is invalid (same rules the app uses: valid region, a name, an `https://` url and/or a valid phone, `https://` image URLs, no duplicate ids). Each listed document is **replaced** by what the file says (the JSON is the source of truth); documents not in the file are not touched or deleted. `isActive` defaults to `true` and `order` to `99`. To hide a resource, set `"isActive": false` and run the script again.

`npm run add-resource` ([scripts/addResource.cjs](scripts/addResource.cjs)) is the first one-off example; prefer the seed script.

### How it works in the code
- [firebase.ts](src/firebase.ts) initialises the app and exports `db` (Firestore only).
- [useResources.ts](src/hooks/useResources.ts): `useResources(region)` returns `{ resources, loading, error }`, re-querying when the region changes and ignoring stale answers. Pure helpers, all unit-tested: `regionsToQuery`, `toRegionResource` (validation), `sortResources` (region first, then `GLOBAL`, each by `order`), `pickText` (language), `toAppRegion` / `toDbRegion`.
- [FreeResources.tsx](src/components/resources/FreeResources.tsx): The Trevor Project card is always shown; the 988 Lifeline card only in `us` (988 does not work elsewhere); below them, a single responsive grid of cards with no region headings (the user's region first, then `GLOBAL`) (`grid-cols-1` → `sm:grid-cols-2` → `xl:grid-cols-3`). Each card follows The Trevor Project card style: image (`aspect-[608/405]`, `rounded-[40px]`, `object-cover`, only if `imageUrl`), centred name, description, then the "Go to the website" link and/or the phone link. While loading or on error only the static cards are shown.
- [HelpResourcesPanel.tsx](src/components/accessibility/HelpResourcesPanel.tsx) also hides the 988 card outside `us`.

### Tests
- [src/test/setup.ts](src/test/setup.ts) mocks `../firebase` and `firebase/firestore` for every test, so no test hits the network. `getDocs` returns no documents by default; set data with `vi.mocked(getDocs).mockResolvedValue({ docs: [{ id, data: () => ({...}) }] } as never)`.
- [useResources.test.ts](src/hooks/useResources.test.ts): validation, language fallback, query regions, sorting, reload on region change, error handling.
- [FreeResources.test.tsx](src/components/resources/FreeResources.test.tsx): 988 only in the US, regional resources before Global ones and no region headings, Global fallback, MX/US phone formats and `tel:` links, Spanish labels/text, card order (image → centred name → description → link) and grid classes, cards without image, Trevor card still shown when Firestore fails.
- [HelpResourcesPanel.test.tsx](src/components/accessibility/HelpResourcesPanel.test.tsx): 988 hidden in Mexico.

## Design Direction
The visual language should remain:
- warm and comforting
- polished but not overly clinical
- simple and easy to read
- trauma-informed and supportive
- consistent with the Figma reference

## Responsive Grid & Layout Rules
These rules define how ANY page adapts across screen sizes. They are the baseline for every layout; a page-specific mobile design (planned separately, per page) becomes the base/mobile layer and these rules govern how it scales up to tablet and desktop, unless a specific design overrides them.

### Breakpoints (Tailwind v4 defaults, mobile-first)
- Base (no prefix): < 640px — phones
- `sm:` ≥ 640px — large phones / small tablets
- `md:` ≥ 768px — tablets
- `lg:` ≥ 1024px — small laptops / desktop (nav switches from mobile menu to full nav, per [WelcomeNavbar.tsx](src/components/welcome/WelcomeNavbar.tsx))
- `xl:` ≥ 1280px — desktop
- `2xl:` ≥ 1536px — large desktop
- Always write base styles for mobile first, then layer `sm:`/`md:`/`lg:`/`xl:` overrides only where the layout structurally changes. Never write desktop-first styles that get undone at smaller sizes.
- Minimum supported width is 320px (see `body { min-width: 320px }` in [index.css](src/index.css)); no layout should ever require horizontal scrolling below that.

### Grid columns
- Mobile (< 640px): 4-column grid, 16px gutters, 24px outer margin (`px-6`)
- Tablet (640–1023px): 8-column grid, 24px gutters, 32–48px outer margin
- Desktop (≥ 1024px): 12-column grid, 32px gutters, up to 64px outer margin (`lg:px-16`)
- Implement with Tailwind `grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8`, or with `flex flex-wrap` + fractional basis utilities when a CSS grid isn't a natural fit (e.g. nav items, pill buttons).
- Content spans should be expressed in column fractions (`col-span-4`, `sm:col-span-4`, `lg:col-span-6`) rather than fixed pixel widths, so sections reflow predictably instead of being redesigned per breakpoint.

### Page container
- Max content width: `1312px`, centered (`mx-auto`) — this is the existing convention from [WelcomeNavbar.tsx](src/components/welcome/WelcomeNavbar.tsx) and should be reused for every page, not reinvented per page.
- Outer horizontal padding scales with breakpoint: `px-6` (mobile) → `px-8` (tablet) → `lg:px-16` (desktop).
- Full-bleed sections (hero backgrounds, color bands) may extend edge-to-edge, but their inner content still sits inside the `max-w-[1312px]` container.

### Spacing
- Use Tailwind's default 4px-based spacing scale exclusively (`gap-4`, `p-6`, `py-12`, etc.). Only drop to an arbitrary value (`px-[…]`) when matching a specific Figma measurement exactly, as already done for the `1312px` container.
- Vertical rhythm between major page sections: `py-12` mobile → `py-16` tablet → `py-24` desktop, unless a specific page design says otherwise.

### Typography
- Body copy line-height stays at ~150–160% at every breakpoint (matches `leading-[160%]` already used for nav/body text).
- Headings may step up one Tailwind text size per breakpoint (e.g. `text-3xl sm:text-4xl lg:text-5xl`) rather than using one fixed size everywhere.

### Touch targets & interaction
- Minimum 44×44px hit area for any interactive element on mobile/tablet (buttons, links, form controls), consistent with the existing accessibility principles.
- Elements that are click/hover-based on desktop (e.g. the language dropdown in the navbar) need a tap-friendly equivalent on touch/mobile — don't rely on `:hover` alone.

### Media & Image Responsiveness
- Images and illustrations scale with `w-full h-auto` or `object-cover`/`object-contain` inside a constrained container; never set fixed pixel `width`/`height` in CSS/inline styles, except for small fixed assets like logos and icons (e.g. the Trevor Project logo in [FeatureShowcase.tsx](src/components/welcome/FeatureShowcase.tsx)).
- Every image sits inside a parent with a `max-w-[…]` or grid/flex constraint (per the Grid columns and Page container rules above) so it can never overflow its column on any breakpoint.
- Use `object-cover` when an image must fill a fixed-aspect box (e.g. a rounded hero image) and `object-contain` when the whole image must stay visible without cropping (e.g. a logo on a colored background).
- Where an image's proportions must stay consistent across breakpoints, set an explicit `aspect-[w/h]` (or `aspect-square`) on the container instead of a fixed height, so it reflows fluidly instead of jumping.
- Swap art direction per breakpoint (e.g. cropped hero image on mobile vs. full illustration on desktop) using `hidden`/responsive `block` pairs only when a page's design explicitly calls for different imagery, not as a default.
- `<img>` tags still need real `width`/`height` attributes (not CSS) matching the source asset's intrinsic ratio, so the browser can reserve space and avoid layout shift — the Tailwind sizing classes then override the rendered size responsively.
- Do not introduce new image assets, crops, or art direction on your own — per the Design & Content Rules above, new images/illustrations must come from the user; this rule only governs how existing/provided images are made responsive.

### How this interacts with page-specific mobile designs
When a mobile design is provided for a given page, treat it as the base (unprefixed) Tailwind classes. Then apply the column/container/spacing rules above to derive the `sm:`/`md:`/`lg:` layers, unless the page design specifies a different tablet/desktop treatment. This keeps every page consistent without requiring a full bespoke design at every breakpoint.

## Unit Tests (Responsiveness)

Every component and page has a co-located `*.test.tsx` unit test whose job is to
prove the component still adapts correctly across screen sizes. The suite is the
executable counterpart of the "Responsive Grid & Layout Rules" above.

### Stack
- Runner: [Vitest](https://vitest.dev) (`vitest.config.ts`, kept separate from
  `vite.config.ts` so the build's `tsc -b` never type-checks it).
- DOM: `jsdom` + React Testing Library + `@testing-library/user-event`.
- Global setup: [src/test/setup.ts](src/test/setup.ts) — jest-dom matchers,
  `matchMedia` / `ResizeObserver` / `scrollTo` polyfills, per-test cleanup.

### Commands
- `npm test` — run the whole suite once (CI mode).
- `npm run test:watch` — watch mode while developing.
- `npm run test:types` — type-check the test files (and app source) against
  `tsconfig.vitest.json`.

### How "responsiveness" is verified
jsdom does not apply CSS or run a layout engine, so the tests cannot measure
rendered pixels. Instead they assert on the responsive **Tailwind utilities**
each component declares — which is where every layout decision in this project
actually lives. The shared helpers are in
[src/test/responsive.tsx](src/test/responsive.tsx):
- `BREAKPOINTS` / `BREAKPOINT_LIST` — 320, 375, 640, 768, 1024, 1280, 1536px
  (the Tailwind v4 defaults plus the two narrowest supported phones).
- `renderResponsive(ui, width, { route })` — render inside a `MemoryRouter` at a
  simulated viewport width.
- `atEachBreakpoint(ui, assert)` — re-render and run an assertion once per
  breakpoint (used for the "renders at every screen width" smoke check).
- `setViewport(width)` — sets `innerWidth` and installs a real `(min|max)-width`
  `matchMedia` evaluator, for any component with JS-driven breakpoints.
- `expectAdaptsAt(container, ['sm','lg', …])` — asserts the subtree declares at
  least one utility at each of those breakpoint prefixes (i.e. it structurally
  changes, not one fixed layout).
- `expectClass(container, 'lg:grid-cols-4')` — assert a specific responsive
  utility is present.
- `expectResponsiveHorizontalPadding` — base `px-*` that scales up at a
  breakpoint (`px-6 → lg:px-16`).
- `expectHasMaxWidthContainer` — a centered `max-w-*` container exists.
- `expectResponsiveBaseline` — bundle of: no pixel-locked `<img>` (`style`
  width/height), every `<img>` carries a sizing utility, and no fixed
  `w-[Npx]` wider than 320px without a fluid cap (proxy for "no horizontal
  scroll at 320px").

### Convention for new components
When you add a component, add `ComponentName.test.tsx` next to it that:
1. renders it with `atEachBreakpoint` and asserts its key text/roles are present
   at every width;
2. calls `expectAdaptsAt` for the breakpoints where its layout changes, plus
   `expectClass` for the specific grid/flex/size utilities that implement that
   change (e.g. `grid-cols-1` → `sm:grid-cols-2` → `lg:grid-cols-4`);
3. calls `expectResponsiveBaseline` (and `expectResponsiveHorizontalPadding` /
   `expectHasMaxWidthContainer` for full-width sections);
4. exercises any tap-to-toggle behaviour that replaces a hover interaction on
   mobile (menus, dropdowns, "Other…" fields).

## Multilanguage tests
These tests check that switching language works and that English and Spanish stay in sync. Like the rest of the suite they run with `npm test`.

| Test file | What it checks |
| --- | --- |
| [language.test.ts](src/context/language.test.ts) | initial language (saved choice, then browser locale, then English), the language options, and the safe default when there is no provider |
| [LanguageContext.test.tsx](src/context/LanguageContext.test.tsx) | switching from the desktop dropdown and the mobile menu, `<html lang>`, tab title and meta description, saving the choice, every page rendered in Spanish, wizard answers carried across a switch, and the read-aloud voice language |
| [translations.test.tsx](src/data/translations.test.tsx) | for every `src/data` content hook: Spanish has exactly the same structure as English, routes/URLs/ids are identical, and no text is empty |
| [defaultConfig.test.ts](src/data/defaultConfig.test.ts) | wizard steps and option counts match across languages, and `localizePlan()` (translation, round trip, custom answers, duplicates, old partial data) |
| [ThemeToggle.test.tsx](src/components/common/ThemeToggle.test.tsx), [SpeakableSection.test.tsx](src/components/accessibility/SpeakableSection.test.tsx), [AdminPage.test.tsx](src/pages/AdminPage.test.tsx) | each component's own Spanish labels, and the admin editor editing each language separately |

Notes for writing more of these tests:
- The chosen language is saved in `localStorage`, so clear it in `beforeEach` to keep tests independent. To start a test in Spanish, set `localStorage.setItem(LANGUAGE_STORAGE_KEY, 'es')` before rendering.
- `renderResponsive` already wraps the UI in `LanguageProvider`.
- Use `fireEvent` (not `userEvent`) to pick a language from the desktop dropdown: the dropdown closes on `mouseleave`, and `userEvent`'s simulated pointer movement triggers that in jsdom.

## Design & Content Rules
- Any changes to design must be confirmed with the user before they are made — do not make design changes unilaterally.
- Do not invent CSS values (colors, spacing, fonts, etc.). If a CSS element/value is needed, ask the user and they will provide it.
- Do not create new elements or text (copy/content) on your own — this must come from the user.

## Current Content Approach
The app uses a default configuration object for core content so content can be edited centrally from the admin screen. This keeps the first version lightweight and easy to maintain while still supporting customization. All content exists in English and Spanish (see "Multilanguage (English / Spanish)"), and the admin screen edits each language separately.

## Planned Next Steps
- refine the UI to match the Figma more closely
- add the safety warning modal and confirmation-before-print experience
- improve the printable plan layout and export experience
- strengthen admin editing flows and content validation
- consider a future serverless setup if admin configuration needs to be shared across devices
- MPI-216: consented, country-level auto-detection of the region and its privacy note (see "Region identification for resources (MPI-216)")
- fill the Firestore `resources` collection with real resources: edit `scripts/resources.json` and run `npm run seed-resources` (see "Adding resources (seed script)"); `serviceAccountKey.json` is git-ignored and must never be committed
- make the pages read the content saved from the admin screen (today they use the defaults in `src/data/defaultConfig.ts`, in both languages)

## Deployment Notes
- The app is being prepared for Vercel-style deployment
- HTTPS is required for production readiness
- No third-party scripts or external trackers should be introduced

## References
- The Trevor Project
- Crisis Text Line
- 988 Suicide & Crisis Lifeline
- Trauma-informed care principles
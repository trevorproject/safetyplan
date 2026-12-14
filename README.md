# Safety Plan Web App

A privacy-first, trauma-informed web app for LGBT+ youth to create a personalized safety plan during mental health emergencies.

## Overview

This project is a frontend-first React application designed to help users build a safety plan in a calm, accessible, and non-judgmental way. The experience is structured around privacy, autonomy, and clarity, with the content easy to update through a simple browser-based admin screen.

## Current Status

The current implementation includes:
- a welcome page introducing the concept of a safety plan
- a resources page with crisis and support links
- a six-step wizard for building a plan
- a completed plan page that can be printed
- an admin page (Google sign-in) for editing the main page texts, resources and wizard questions
- the whole site in English and Spanish, switchable at any time

## Core Principles

- Privacy first: no accounts, no analytics, no persistent user tracking
- Trauma-informed: supportive, low-pressure language
- Accessibility: mobile-first, readable, keyboard-friendly, and focused on clarity
- Autonomy: users stay in control of what they write and what they share

## Tech Stack

- React + TypeScript
- Vite
- Tailwind CSS
- React Router
- Browser-based persistence using sessionStorage and localStorage

## Run Locally

### Prerequisites
- Node.js 18 or newer

### Install dependencies

```bash
npm install
```

### Start the development server

```bash
npm run dev
```

Then open:

```text
http://localhost:5173/
```

## Run Tests

```bash
npm test            # run the whole suite once
npm run test:watch  # watch mode while developing
npm run test:types  # type-check the test files
```

## Build for Production

```bash
npm run build
```

## Project Structure

- src/pages: page-level views for the experience
- src/components: reusable UI elements and layout
- src/context: app-wide state (language, theme, accessibility)
- src/data: all user-facing text, in English and Spanish, and config defaults
- src/lib: local persistence helpers
- src/types: shared TypeScript types

## Languages (English / Spanish)

The site is available in English and Spanish. Users switch from the **Language / Idioma** menu in the navbar (desktop dropdown or mobile menu). On the first visit the app follows the browser language, and after that it remembers the user's choice in `localStorage`. Switching also updates the page `lang`, the tab title, the read-aloud voice and any wizard answers already selected.

All text lives in `src/data/`: each file has an English and a Spanish version and a `useXContent()` hook that returns the active one. To change any text, edit **both** versions in the same file. `npm test` fails if the two languages stop matching. See the "Multilanguage" section in [context.md](context.md) for how it works, how to add text, and how to add another language.

## Admin Configuration

The admin page lives at `/admin`. Admins sign in with their **Google account** (there are no passwords) and can edit:
- the main page texts (intro, photo and features sections)
- the resources for each language and region
- the wizard questions (add, change or delete)

Tabs at the top of the page switch between languages (English / Spanish) and regions (Global, United States, Mexico). Changes are saved to Firestore and show up on the site for every visitor.

### Adding an admin

**Everyone with a `@thetrevorproject.org` Google account is an admin automatically**, including subdomains such as `@contractor.thetrevorproject.org`. They just open `/admin` and click **Sign in with Google**; nobody needs to add them. The allowed domains are `ADMIN_DOMAINS` in `src/hooks/useAdminAuth.ts` and `isAdminDomain()` in `firestore.rules`: change both together, then run `npm run deploy:rules`.

To give access to someone **outside** those domains, list their email in the Firestore `admins` collection (one document per email, in lowercase), as described below. Anyone can sign in with Google, but only those accounts can open the editor, and the Firestore rules only let them make changes. The person doesn't need to have signed in before you add them.

**One-time setup** (once per Firebase project):

1. In the [Firebase console](https://console.firebase.google.com/), open the project and go to **Authentication → Sign-in method**. Enable **Google** and choose a support email.
2. In **Authentication → Settings → Authorized domains**, make sure the site's domain is listed (for example the Vercel URL). `localhost` is there by default.
3. Publish the Firestore rules: `npm run deploy:rules` (needs the Firebase CLI and `firebase login`).

**One-time setup** (once per computer that runs the script):

1. In the Firebase console, go to **Project settings → Service accounts** and click **Generate new private key**.
2. Save the downloaded file as `serviceAccountKey.json` in the project root (next to `package.json`).

   ⚠️ This key gives full access to the project. It is already in `.gitignore`: never commit it or share it.
3. Run `npm install` if you haven't already. The script uses the `firebase-admin` package.

**Add an admin from outside the domain:**

```bash
npm run add-admin -- person@gmail.com
```

Then tell the person to open `/admin` and click **Sign in with Google**, choosing that same account. Any Google account works, including Gmail and Google Workspace (school or work) accounts.

**Other commands:**

```bash
npm run add-admin -- --list                     # list current admins
npm run add-admin -- person@gmail.com --remove  # remove admin access
```

**Without the script** (from the Firebase console): in **Firestore Database**, open the `admins` collection and add a document whose **Document ID is the email address in lowercase** (for example `person@gmail.com`). It can be empty or have an `email` field. Delete the document to remove access.

**Firestore rules:** whenever `firestore.rules` changes, publish it again with `npm run deploy:rules`.

## Privacy Notes

- User safety plan data is stored only in the browser session
- Admin content (texts, resources, wizard questions) is stored in Firestore; only admins can change it
- Visitors don't need an account, and their safety plans are never sent to the database

## Deployment Notes

The app is intended for deployment on Vercel-style hosting. The current design assumes HTTPS and avoids third-party tracking.

### Deploy to Vercel

1. Push the project to a GitHub repository.
2. Create a new Vercel project and import the repository.
3. Vercel will detect the Vite app automatically.
4. Use the default build settings:
   - Build Command: npm run build
   - Output Directory: dist
5. Deploy the project.

After deployment, the app will be available from the Vercel URL.

## Important Note

This app is a supportive tool and is not a substitute for professional crisis help. If someone is in immediate danger, they should contact emergency services or a crisis hotline right away.

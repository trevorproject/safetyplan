import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { deleteDoc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { resetViewport } from './responsive';

// No test talks to the real Firestore. `getDocs` answers with no documents by
// default; a test that needs resources sets them with
// `vi.mocked(getDocs).mockResolvedValue(...)` (see useResources.test.ts).
//
// `getDoc` answers "no such document" by default (no admin changes to the site
// configuration, and nobody is an admin); `setDoc` / `deleteDoc` succeed.
// Firebase Auth reports nobody signed in; a test signs someone in with
// `signInAs()` from src/test/firebaseAuth.ts.
vi.mock('../firebase', () => ({ db: {}, app: {} }));
vi.mock('../firebaseAuth', () => ({ auth: {} }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, path: string) => ({ path })),
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
  where: vi.fn((field: string, op: string, value: unknown) => ({ field, op, value })),
  query: vi.fn((ref: unknown, ...constraints: unknown[]) => ({ ref, constraints })),
  getDocs: vi.fn(async () => ({ docs: [] })),
  getDoc: vi.fn(async () => ({ exists: () => false, data: () => undefined })),
  setDoc: vi.fn(async () => {}),
  deleteDoc: vi.fn(async () => {}),
  serverTimestamp: vi.fn(() => 'SERVER_TIMESTAMP'),
}));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((_auth: unknown, callback: (user: null) => void) => {
    callback(null);
    return () => {};
  }),
  GoogleAuthProvider: vi.fn(function GoogleAuthProvider(this: { setCustomParameters: (params: unknown) => void }) {
    this.setCustomParameters = vi.fn();
  }),
  signInWithPopup: vi.fn(async () => ({})),
  signOut: vi.fn(async () => {}),
}));

// jsdom ships no layout engine and no matchMedia. The helpers below give the
// components enough of a browser that render + the responsive-class assertions
// in src/test/responsive.tsx can run at any simulated screen width.

if (!window.matchMedia) {
  // Real implementation is installed per-test by setViewport(); this stub keeps
  // any component that calls matchMedia at import/mount time from throwing.
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

if (!window.scrollTo) {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
}

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver ??= ResizeObserverStub as unknown as typeof window.ResizeObserver;

// jsdom has no speech synthesis engine; the accessibility panel's read-aloud
// controls just need something to call so tests can assert on the calls.
if (!window.speechSynthesis) {
  window.speechSynthesis = {
    speak: () => {},
    cancel: () => {},
    pause: () => {},
    resume: () => {},
  } as unknown as SpeechSynthesis;
}
if (!window.SpeechSynthesisUtterance) {
  window.SpeechSynthesisUtterance = class {
    text: string;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  } as unknown as typeof SpeechSynthesisUtterance;
}

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

afterEach(() => {
  cleanup();
  resetViewport();
  vi.restoreAllMocks();
  vi.mocked(getDocs).mockReset();
  vi.mocked(getDocs).mockImplementation(async () => ({ docs: [] }) as never);
  vi.mocked(getDoc).mockReset();
  vi.mocked(getDoc).mockImplementation(async () => ({ exists: () => false, data: () => undefined }) as never);
  vi.mocked(setDoc).mockReset();
  vi.mocked(setDoc).mockImplementation(async () => {});
  vi.mocked(deleteDoc).mockReset();
  vi.mocked(deleteDoc).mockImplementation(async () => {});
  vi.mocked(onAuthStateChanged).mockReset();
  vi.mocked(onAuthStateChanged).mockImplementation(((_auth: unknown, callback: (user: null) => void) => {
    callback(null);
    return () => {};
  }) as never);
  vi.mocked(signInWithPopup).mockReset();
  vi.mocked(signInWithPopup).mockImplementation(async () => ({}) as never);
  vi.mocked(signOut).mockReset();
  vi.mocked(signOut).mockImplementation(async () => {});
});

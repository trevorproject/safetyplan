import { describe, it, expect } from 'vitest';
import { adminDocId, isAdminDomainEmail, signInErrorCode } from './useAdminAuth';

describe('signInErrorCode', () => {
  it('groups the Firebase errors into the messages the form shows', () => {
    expect(signInErrorCode({ code: 'auth/popup-closed-by-user' })).toBe('cancelled');
    expect(signInErrorCode({ code: 'auth/cancelled-popup-request' })).toBe('cancelled');
    expect(signInErrorCode({ code: 'auth/popup-blocked' })).toBe('popupBlocked');
    expect(signInErrorCode({ code: 'auth/unauthorized-domain' })).toBe('unauthorizedDomain');
    expect(signInErrorCode({ code: 'auth/too-many-requests' })).toBe('tooManyAttempts');
    expect(signInErrorCode({ code: 'auth/network-request-failed' })).toBe('network');
    expect(signInErrorCode(new Error('boom'))).toBe('unknown');
    expect(signInErrorCode(null)).toBe('unknown');
  });
});

describe('adminDocId', () => {
  it('uses the email in lowercase, as the Firestore rules look it up', () => {
    expect(adminDocId(' Person@Example.ORG ')).toBe('person@example.org');
  });
});

describe('isAdminDomainEmail', () => {
  it('accepts thetrevorproject.org and its subdomains only', () => {
    expect(isAdminDomainEmail('Person@TheTrevorProject.org')).toBe(true);
    expect(isAdminDomainEmail('fer.amez@contractor.thetrevorproject.org')).toBe(true);
    expect(isAdminDomainEmail('person@gmail.com')).toBe(false);
    expect(isAdminDomainEmail('person@notthetrevorproject.org')).toBe(false);
    expect(isAdminDomainEmail('person@thetrevorproject.org.evil.com')).toBe(false);
  });
});

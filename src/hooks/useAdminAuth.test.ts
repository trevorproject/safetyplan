import { describe, it, expect } from 'vitest';
import { signInErrorCode } from './useAdminAuth';

describe('signInErrorCode', () => {
  it('groups the Firebase errors into the messages the form shows', () => {
    expect(signInErrorCode({ code: 'auth/invalid-credential' })).toBe('credentials');
    expect(signInErrorCode({ code: 'auth/wrong-password' })).toBe('credentials');
    expect(signInErrorCode({ code: 'auth/too-many-requests' })).toBe('tooManyAttempts');
    expect(signInErrorCode({ code: 'auth/network-request-failed' })).toBe('network');
    expect(signInErrorCode(new Error('boom'))).toBe('unknown');
    expect(signInErrorCode(null)).toBe('unknown');
  });
});

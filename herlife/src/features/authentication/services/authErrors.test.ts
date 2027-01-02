import { describe, expect, it } from 'vitest';
import { authErrorMessage, normalizeAuthError } from './authErrors';

describe('auth error normalization', () => {
  it('uses the Supabase message instead of object stringification', () => {
    expect(authErrorMessage({ message: 'Email provider is unavailable', code: 'x', status: 503 }))
      .toBe('Email provider is unavailable');
  });

  it('maps invalid credentials and network failures', () => {
    expect(authErrorMessage({ code: 'invalid_credentials' })).toContain('Incorrect email');
    expect(authErrorMessage({ status: 0 })).toContain('network error');
  });

  it('normalizes thrown primitives and preserves Error instances', () => {
    expect(normalizeAuthError({ code: 'unknown' }).message).toContain('could not complete');
    const error = new Error('already useful');
    expect(normalizeAuthError(error)).toBe(error);
  });
});

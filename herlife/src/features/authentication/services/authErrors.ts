type AuthErrorLike = {
  message?: unknown;
  code?: unknown;
  status?: unknown;
  name?: unknown;
};

const hasText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;

/** Converts Supabase errors and unknown thrown values into safe, user-facing Errors. */
export function normalizeAuthError(error: unknown, fallback = 'We could not complete sign-in. Please try again.') {
  if (error instanceof Error && error.message.trim()) return error;

  const value = (error && typeof error === 'object' ? error : {}) as AuthErrorLike;
  const message = hasText(value.message) ? value.message.trim() : '';
  const code = hasText(value.code) ? value.code.trim().toLowerCase() : '';
  const status = typeof value.status === 'number' ? value.status : undefined;
  const lowerMessage = message.toLowerCase();

  if (code === 'invalid_credentials' || lowerMessage.includes('invalid login credentials')) {
    return new Error('Incorrect email or password. Please try again.');
  }
  if (code === 'user_not_found' || lowerMessage.includes('user not found')) {
    return new Error('No account was found for that email address.');
  }
  if (status === 429 || code === 'over_request_rate_limit') {
    return new Error('Too many sign-in attempts. Please wait a moment and try again.');
  }
  if (status === 0 || code === 'network_error' || lowerMessage.includes('network')) {
    return new Error('A network error interrupted sign-in. Check your connection and try again.');
  }
  if (message) return new Error(message);
  return new Error(fallback);
}

export function authErrorMessage(error: unknown, fallback?: string) {
  return normalizeAuthError(error, fallback).message;
}

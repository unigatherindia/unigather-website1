'use client';

import { useEffect } from 'react';

/**
 * Supabase's default recovery email redirects to the project's Site URL. On the
 * free tier the email template cannot be customized, so forward recovery
 * tokens from the home page to the dedicated password reset form.
 */
export default function RecoveryRedirect() {
  useEffect(() => {
    if (window.location.pathname !== '/') return;

    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const search = new URLSearchParams(window.location.search);
    const type = hash.get('type') ?? search.get('type');

    const isRecoveryLink =
      type === 'recovery' ||
      (Boolean(search.get('token_hash')) && !type) ||
      (Boolean(hash.get('access_token') && hash.get('refresh_token')) && !type);

    if (!isRecoveryLink) return;

    window.location.replace(
      `/reset-password${window.location.search}${window.location.hash}`
    );
  }, []);

  return null;
}

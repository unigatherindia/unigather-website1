'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import type { EmailOtpType, Session } from '@supabase/supabase-js';
import Layout from '@/components/Layout';
import { getSupabaseBrowserClient } from '@/lib/supabase';

type PageState = 'checking' | 'ready' | 'invalid' | 'success';

const INVALID_LINK_MESSAGE =
  'This password reset link is invalid or has expired. Request a new reset link from the Unigather app and try again.';

function getRecoveryParams() {
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));

  return {
    tokenHash: search.get('token_hash'),
    type: (search.get('type') ?? hash.get('type')) as EmailOtpType | null,
    code: search.get('code'),
    accessToken: hash.get('access_token') ?? search.get('access_token'),
    refreshToken: hash.get('refresh_token') ?? search.get('refresh_token'),
    error:
      search.get('error_description') ??
      hash.get('error_description') ??
      search.get('error') ??
      hash.get('error'),
  };
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [pageState, setPageState] = useState<PageState>('checking');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;

    const prepareRecoverySession = async () => {
      const supabase = getSupabaseBrowserClient();

      if (!supabase) {
        setMessage(
          'Password reset is temporarily unavailable. Please contact Unigather support.'
        );
        setPageState('invalid');
        return;
      }

      const {
        tokenHash,
        type,
        code,
        accessToken,
        refreshToken,
        error,
      } = getRecoveryParams();

      // Remove the one-time token from the address bar as soon as it has been
      // read. The token stays in memory for the Supabase request below.
      window.history.replaceState({}, document.title, '/reset-password');

      if (error) {
        if (!cancelled) {
          setMessage(INVALID_LINK_MESSAGE);
          setPageState('invalid');
        }
        return;
      }

      const hasRecoveryContext = Boolean(
        tokenHash || code || (accessToken && refreshToken) || type === 'recovery'
      );

      if (!hasRecoveryContext) {
        if (!cancelled) {
          setMessage(INVALID_LINK_MESSAGE);
          setPageState('invalid');
        }
        return;
      }

      let recoverySession: Session | null = null;
      let recoveryError: string | null = null;

      try {
        if (tokenHash) {
          if (type && type !== 'recovery') {
            recoveryError = 'This link is not a password recovery link.';
          } else {
            const { data, error: verifyError } = await supabase.auth.verifyOtp({
              type: 'recovery',
              token_hash: tokenHash,
            });
            recoveryError = verifyError?.message ?? null;
            recoverySession = data.session ?? null;
          }
        } else if (code) {
          const { data, error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);
          recoveryError = exchangeError?.message ?? null;
          recoverySession = data.session ?? null;
        } else if (accessToken && refreshToken) {
          const { data, error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          recoveryError = sessionError?.message ?? null;
          recoverySession = data.session ?? null;
        } else {
          recoveryError = 'The reset link is missing its recovery token.';
        }
      } catch {
        recoveryError = 'We could not verify this reset link.';
      }

      if (cancelled) return;

      if (recoveryError || !recoverySession) {
        console.error('Password recovery verification failed:', recoveryError);
        setMessage(INVALID_LINK_MESSAGE);
        setPageState('invalid');
        return;
      }

      setEmail(recoverySession.user.email ?? '');
      setPageState('ready');
    };

    prepareRecoverySession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (pageState !== 'success') return;

    const timer = window.setTimeout(() => {
      router.replace('/');
    }, 6000);

    return () => window.clearTimeout(timer);
  }, [pageState, router]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage('');

    if (password.length < 8) {
      setMessage('Your new password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setMessage('The passwords do not match.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setMessage('Password reset is temporarily unavailable. Please try again later.');
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setMessage(
          /session|expired|jwt/i.test(error.message)
            ? INVALID_LINK_MESSAGE
            : error.message || 'We could not update your password. Please try again.'
        );
        return;
      }

      // The recovery session has served its purpose. End it locally so the
      // user signs in again with the new password.
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);

      setPassword('');
      setConfirmPassword('');
      setPageState('success');
    } catch {
      setMessage('We could not update your password. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Layout>
      <section className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-dark-900 via-dark-800 to-dark-900 overflow-hidden pt-20">
        <div className="absolute inset-0" aria-hidden="true">
          <div className="absolute top-10 left-10 w-72 h-72 bg-primary-500/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-primary-400/5 rounded-full blur-3xl animate-pulse" />
        </div>

        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 relative z-10">
          <div className="max-w-md mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="text-center mb-8"
            >
              <div className="w-16 h-16 bg-gradient-to-r from-primary-500 to-primary-400 rounded-full flex items-center justify-center mx-auto mb-6">
                <KeyRound className="w-8 h-8 text-white" />
              </div>
              <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">
                Reset Password
              </h1>
              <p className="text-gray-300">
                Choose a new password for your Unigather account.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.15 }}
              className="bg-dark-800 rounded-3xl border border-gray-700/50 p-6 sm:p-8 shadow-xl"
            >
              {pageState === 'checking' && (
                <div className="py-10 text-center" role="status">
                  <div className="w-9 h-9 border-2 border-primary-400 border-t-transparent rounded-full animate-spin mx-auto mb-5" />
                  <p className="text-gray-300">Verifying your reset link...</p>
                </div>
              )}

              {pageState === 'invalid' && (
                <div className="text-center py-4">
                  <div className="w-14 h-14 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto mb-5">
                    <AlertCircle className="w-7 h-7 text-red-400" />
                  </div>
                  <h2 className="text-xl font-semibold text-white mb-3">
                    Link Not Valid
                  </h2>
                  <p className="text-gray-300 text-sm leading-6 mb-6">{message}</p>
                  <Link
                    href="/"
                    className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-r from-primary-500 to-primary-400 text-white py-3 rounded-xl font-semibold hover:from-primary-600 hover:to-primary-500 transition-all"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Unigather
                  </Link>
                </div>
              )}

              {pageState === 'ready' && (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {email && (
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Account Email
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                          type="email"
                          value={email}
                          readOnly
                          className="w-full pl-11 pr-4 py-3 bg-dark-900/60 border border-gray-700 rounded-xl text-gray-300 cursor-not-allowed"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="new-password"
                      className="block text-sm font-medium text-gray-300 mb-2"
                    >
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="new-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="new-password"
                        minLength={8}
                        required
                        className="w-full pl-11 pr-12 py-3 bg-dark-700 border border-gray-600 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all"
                        placeholder="At least 8 characters"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-primary-400 transition-colors"
                        aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                      >
                        {showPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="confirm-password"
                      className="block text-sm font-medium text-gray-300 mb-2"
                    >
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <ShieldCheck className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        id="confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        autoComplete="new-password"
                        minLength={8}
                        required
                        className="w-full pl-11 pr-12 py-3 bg-dark-700 border border-gray-600 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all"
                        placeholder="Re-enter your new password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((value) => !value)}
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-gray-400 hover:text-primary-400 transition-colors"
                        aria-label={
                          showConfirmPassword
                            ? 'Hide confirmed password'
                            : 'Show confirmed password'
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-5 h-5" />
                        ) : (
                          <Eye className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {message && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300"
                    >
                      <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                      <span>{message}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full bg-gradient-to-r from-primary-500 to-primary-400 text-white py-3 rounded-xl font-semibold hover:from-primary-600 hover:to-primary-500 transition-all duration-300 flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Updating password...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-5 h-5" />
                        <span>Update Password</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {pageState === 'success' && (
                <div className="text-center py-4">
                  <div className="w-14 h-14 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center mx-auto mb-5">
                    <CheckCircle2 className="w-7 h-7 text-green-400" />
                  </div>
                  <h2 className="text-xl font-semibold text-white mb-3">
                    Password Updated
                  </h2>
                  <p className="text-gray-300 text-sm leading-6 mb-2">
                    Your password has been changed successfully. Open the Unigather app and
                    sign in with your new password.
                  </p>
                  <p className="text-gray-500 text-xs mb-6">
                    Redirecting to Unigather in a few seconds...
                  </p>
                  <Link
                    href="/"
                    className="inline-flex items-center justify-center gap-2 w-full bg-gradient-to-r from-primary-500 to-primary-400 text-white py-3 rounded-xl font-semibold hover:from-primary-600 hover:to-primary-500 transition-all"
                  >
                    Continue to Unigather
                  </Link>
                </div>
              )}

              {pageState !== 'success' && (
                <div className="mt-6 text-center">
                  <Link
                    href="/"
                    className="inline-flex items-center text-primary-400 hover:text-primary-300 text-sm"
                  >
                    <ArrowLeft className="w-4 h-4 mr-1" />
                    Back to Home
                  </Link>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      </section>
    </Layout>
  );
}

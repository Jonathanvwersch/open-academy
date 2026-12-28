import { useQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { BrandLockup } from '../../components/brand-lockup.js';
import { Button } from '../../components/ui/button.js';
import { homeUrl } from '../../lib/site-origins.js';
import googleButtonArtwork from './assets/google-sign-in.png';
import { loadGoogleIdentity } from './google-identity.js';
import { authQueryOptions } from './queries.js';
import { SignInIllustration } from './sign-in-illustration.js';

const Route = getRouteApi('/login');
const googleButtonWidth = 216;
function safeRedirectDestination(path: string | undefined): string {
  if (!path?.startsWith('/') || path.startsWith('//')) return '/';
  try {
    const url = new URL(path, window.location.origin);
    return url.origin === window.location.origin && url.pathname.replace(/\/$/, '') !== '/login'
      ? url.href
      : '/';
  } catch {
    return '/';
  }
}

export function LoginPage() {
  const { redirect, intent, lesson } = Route.useSearch();
  const { data: auth, isError, refetch } = useQuery(authQueryOptions());
  const retrySignIn = useRef<() => void>(undefined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [signedInDestination, setSignedInDestination] = useState<string>();
  const [ready, setReady] = useState(false);
  const [existing, setExisting] = useState(false);
  const [lessonExpired, setLessonExpired] = useState(false);
  const [requestedSignIn, setRequestedSignIn] = useState(false);
  const [overGoogle, setOverGoogle] = useState(false);
  const [googleFrameFocused, setGoogleFrameFocused] = useState(false);
  const destination = lessonExpired ? '/' : safeRedirectDestination(redirect);
  const save = intent === 'save' && !lessonExpired;
  const button = useRef<HTMLDivElement>(null);
  const openExisting = useRef<() => void>(undefined);

  useEffect(() => {
    if (!signedInDestination) return;
    // Also finish when a background tab or disabled animations suppress animationend.
    const timer = window.setTimeout(() => window.location.replace(signedInDestination), 1100);
    return () => window.clearTimeout(timer);
  }, [signedInDestination]);

  useEffect(() => {
    // Focus inside Google's iframe belongs to another document.
    let frame = 0;
    function syncFrameFocus() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setGoogleFrameFocused(button.current?.contains(document.activeElement) === true);
      });
    }
    window.addEventListener('blur', syncFrameFocus);
    window.addEventListener('focus', syncFrameFocus);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('blur', syncFrameFocus);
      window.removeEventListener('focus', syncFrameFocus);
    };
  }, []);

  useEffect(() => {
    if (auth?.authenticated) {
      window.location.replace(destination);
      return;
    }
    if (!auth?.googleSignIn || !button.current) return;
    const target = button.current;
    const controller = new AbortController();
    const { signal } = controller;
    let submitting = false;
    async function setup() {
      const google = await loadGoogleIdentity();
      if (signal.aborted) return;
      const challenge = await fetch('/api/auth/google/challenge', { method: 'POST', signal });
      if (!challenge.ok) throw new Error('Could not start Google sign-in. Please try again.');
      const { clientId, nonce } = (await challenge.json()) as { clientId: string; nonce: string };
      if (signal.aborted) return;
      async function submit(credential: string, intent: 'save' | 'signin') {
        if (signal.aborted || submitting) return;
        submitting = true;
        setBusy(true);
        setError('');
        try {
          const response = await apiFetch(
            '/api/auth/google',
            {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                credential,
                intent,
                nonce,
                lessonId: intent === 'save' ? lesson : undefined,
              }),
              signal,
            },
            'account',
          );
          const result = (await response.json()) as {
            code?: string;
            error?: string;
            switchedLearner?: boolean;
          };
          if (response.status === 409 && result.code === 'existing_account') {
            openExisting.current = () => void submit(credential, 'signin');
            setExisting(true);
          } else if (response.status === 410) {
            setLessonExpired(true);
          } else if (!response.ok) {
            throw new Error(result.error ?? 'Could not sign in. Please try again.');
          } else {
            const returningToConsent =
              new URL(destination, window.location.origin).pathname === '/api/mcp/oauth/authorize';
            const next = result.switchedLearner && !returningToConsent ? '/' : destination;
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
              window.location.replace(next);
            } else {
              setSignedInDestination(next);
            }
            return;
          }
        } catch (cause) {
          if (!signal.aborted) {
            setExisting(false);
            setError(cause instanceof Error ? cause.message : 'Could not reach Open Academy.');
          }
        }
        submitting = false;
        if (!signal.aborted) setBusy(false);
      }
      google.initialize({
        client_id: clientId,
        nonce,
        callback: ({ credential }) => void submit(credential, save ? 'save' : 'signin'),
      });
      google.renderButton(target, {
        theme: 'outline',
        size: 'large',
        text: 'signin_with',
        shape: 'pill',
        width: googleButtonWidth,
        click_listener: () => setRequestedSignIn(true),
      });
      setReady(true);
    }
    function start() {
      setError('');
      setReady(false);
      target?.replaceChildren();
      void setup().catch((cause) => {
        if (!signal.aborted)
          setError(cause instanceof Error ? cause.message : 'Could not start Google sign-in.');
      });
    }
    retrySignIn.current = start;
    start();
    return () => {
      controller.abort();
      retrySignIn.current = undefined;
      openExisting.current = undefined;
      target.replaceChildren();
    };
  }, [auth?.authenticated, auth?.googleSignIn, destination, save, lesson]);

  const googleReady = auth?.googleSignIn && ready && !error && !isError;
  const loading = !isError && !error && (!auth || (auth.googleSignIn && !ready));
  const pressedOnTouch = requestedSignIn && window.matchMedia('(hover: none)').matches;
  function requestGoogleSignIn() {
    setRequestedSignIn(true);
    if (auth?.googleSignIn && !isError) {
      retrySignIn.current?.();
    } else {
      void refetch();
    }
  }
  return (
    <main
      data-entering={signedInDestination ? true : undefined}
      onAnimationEnd={(event) => {
        if (signedInDestination && event.animationName === 'sign-in-door-shut') {
          window.location.replace(signedInDestination);
        }
      }}
      data-door-open={
        overGoogle ||
        (googleReady && googleFrameFocused) ||
        pressedOnTouch ||
        busy ||
        existing ||
        undefined
      }
      className="sign-in-page grid min-h-svh grid-rows-[auto_minmax(14rem,1fr)] bg-background md:grid-cols-[46%_1fr] md:grid-rows-[auto]"
    >
      <div className="flex min-w-0 flex-col px-6 pt-5 sm:px-10 sm:pt-7 md:px-[clamp(2rem,4.5vw,6rem)] md:py-[clamp(2rem,5vh,4.5rem)]">
        <a
          href={homeUrl()}
          aria-label="Open Academy home"
          className="inline-flex min-h-11 w-fit items-center rounded-sm"
        >
          <BrandLockup />
        </a>
        <section
          aria-labelledby="sign-in-title"
          className="my-auto w-full max-w-lg pt-11 pb-10 sm:pt-14 sm:pb-12 md:pt-12 md:pb-24"
        >
          <h1
            id="sign-in-title"
            className="font-heading text-[clamp(2.75rem,5.2vw,5.25rem)] leading-[0.98] font-normal tracking-[-0.045em] text-balance"
          >
            {save ? (
              'Save your progress'
            ) : (
              <>
                Sign in to <span className="block">Open Academy</span>
              </>
            )}
          </h1>
          <div className="mt-6 flex max-w-[38ch] flex-col items-start gap-5 text-[1.0625rem] leading-snug sm:text-lg md:mt-8">
            {!save ? (
              <p className="text-muted-foreground">
                Open Academy teaches any subject in your AI chat.
              </p>
            ) : null}
            {existing ? (
              <>
                <p className="text-muted-foreground">
                  This Google account already has a learner profile. Opening it will take you to its
                  saved progress. Your guest lesson will stay in this browser until the demo
                  expires.
                </p>
                <Button
                  className="h-11 rounded-full px-5 text-base"
                  loading={busy}
                  onClick={() => openExisting.current?.()}
                >
                  Open my saved account
                </Button>
              </>
            ) : null}
            {lessonExpired ? (
              <p role="status" className="text-muted-foreground">
                This guest lesson is no longer available to save.
              </p>
            ) : null}
            {save && !existing && auth?.googleSignIn ? (
              <p className="text-muted-foreground">
                Keep your completed lessons and reviews on any device.
              </p>
            ) : null}
            <div
              hidden={existing}
              onPointerEnter={() => setOverGoogle(true)}
              onPointerLeave={() => setOverGoogle(false)}
              className="google-sign-in-control grid min-h-12 w-[216px] items-center"
            >
              <div
                ref={button}
                inert={busy || !googleReady}
                style={{ visibility: busy || !googleReady ? 'hidden' : undefined }}
                hidden={!auth?.googleSignIn || isError || Boolean(error)}
                className="col-start-1 row-start-1"
              />
              {busy ? (
                <Button
                  loading
                  variant="outline"
                  className="col-start-1 row-start-1 h-10 w-full rounded-full border-[#747775] bg-white text-[#1f1f1f]"
                >
                  Signing in…
                </Button>
              ) : null}
              {!googleReady && !busy ? (
                <button
                  type="button"
                  disabled={loading}
                  onClick={requestGoogleSignIn}
                  className="col-start-1 row-start-1 rounded-full hover:brightness-95 disabled:cursor-wait"
                >
                  <img
                    src={googleButtonArtwork}
                    width={googleButtonWidth}
                    height={48}
                    alt="Sign in with Google"
                  />
                </button>
              ) : null}
            </div>
            {auth?.demo && !save ? (
              <a href="/demo" className="w-fit text-sm font-medium underline underline-offset-4">
                Try the demo as a guest
              </a>
            ) : null}
            {!save ? (
              <a
                href="https://openacademy.dev/#connect"
                className="w-fit text-sm font-medium underline underline-offset-4"
              >
                Connect your AI
              </a>
            ) : null}
            {requestedSignIn && auth && !auth.googleSignIn && !isError ? (
              <p role="status" className="text-muted-foreground">
                Google sign-in isn’t connected yet.
              </p>
            ) : null}
            {isError || error ? (
              <p role="alert" className="text-destructive">
                {error || 'Could not check sign-in availability. Please try again.'}
              </p>
            ) : null}
            {loading || busy ? (
              <p role="status" className="sr-only">
                {busy ? 'Signing in…' : 'Loading sign-in…'}
              </p>
            ) : null}
          </div>
        </section>
      </div>
      <SignInIllustration />
    </main>
  );
}

import { useQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { BrandLockup } from '../../components/brand-lockup.js';
import { Button } from '../../components/ui/button.js';
import { siteUrl } from '../../lib/site-origins.js';
import portrait from './assets/tortoise-portrait.webp';
import smallPortrait from './assets/tortoise-portrait-640.webp';
import { loadGoogleIdentity } from './google-identity.js';
import { authQueryOptions } from './queries.js';

const Route = getRouteApi('/login');
function safeRedirectPath(path: string | undefined): string {
  if (!path?.startsWith('/') || path.startsWith('//')) return '/';
  try {
    const url = new URL(path, window.location.origin);
    return url.origin === window.location.origin && url.pathname.replace(/\/$/, '') !== '/login'
      ? url.pathname + url.search + url.hash
      : '/';
  } catch {
    return '/';
  }
}

export function LoginPage() {
  const { redirect, intent, lesson } = Route.useSearch();
  const { data: auth, isError, refetch } = useQuery(authQueryOptions());
  const destination = safeRedirectPath(redirect);
  const save = intent === 'save';
  const retrySignIn = useRef<() => void>(undefined);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [existing, setExisting] = useState(false);
  const [lessonExpired, setLessonExpired] = useState(false);
  const button = useRef<HTMLDivElement>(null);
  const openExisting = useRef<() => void>(undefined);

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
            window.location.replace(result.switchedLearner ? '/' : destination);
          }
        } catch (cause) {
          if (!signal.aborted) {
            setExisting(false);
            setError(cause instanceof Error ? cause.message : 'Could not reach Open Academy.');
          }
        } finally {
          submitting = false;
          if (!signal.aborted) setBusy(false);
        }
      }
      google.initialize({
        client_id: clientId,
        nonce,
        callback: ({ credential }) => void submit(credential, save ? 'save' : 'signin'),
      });
      google.renderButton(target, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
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

  const guestIsPrimary = !auth?.googleSignIn || lessonExpired || Boolean(error);
  return (
    <main className="grid min-h-svh grid-rows-[auto_minmax(14rem,1fr)] bg-background md:grid-cols-[46%_1fr] md:grid-rows-[auto]">
      <div className="flex min-w-0 flex-col px-6 pt-5 sm:px-10 sm:pt-7 md:px-[clamp(2rem,4.5vw,6rem)] md:py-[clamp(2rem,5vh,4.5rem)]">
        <a
          href={siteUrl('/')}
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
            {save && !existing && !lessonExpired && auth?.googleSignIn ? (
              <p className="text-muted-foreground">
                Keep your completed lessons and reviews on any device.
              </p>
            ) : null}
            {auth && !auth.googleSignIn ? (
              <p role="status" className="text-muted-foreground">
                Google sign-in isn’t available here yet.
              </p>
            ) : null}
            {isError || error ? (
              <div className="space-y-3">
                <p role="alert" className="text-destructive">
                  {error || 'Could not check sign-in availability.'}
                </p>
                <Button
                  variant="outline"
                  className="h-11 rounded-full px-5 text-base"
                  onClick={() => {
                    if (isError) void refetch();
                    else retrySignIn.current?.();
                  }}
                >
                  Try again
                </Button>
              </div>
            ) : null}
            <div
              hidden={existing || lessonExpired || Boolean(error) || !auth?.googleSignIn}
              ref={button}
            />
            {(!auth && !isError) || (auth?.googleSignIn && !ready && !error) || busy ? (
              <p role="status" className="text-muted-foreground">
                {busy ? 'Signing in…' : 'Loading sign-in…'}
              </p>
            ) : null}
            {auth?.demo ? (
              <Button
                asChild
                variant={guestIsPrimary ? 'default' : 'link'}
                className={
                  guestIsPrimary
                    ? 'h-12 gap-3 rounded-full px-6 text-base'
                    : 'h-11 gap-2 px-0 text-base'
                }
              >
                <a href={lessonExpired ? '/' : destination}>
                  Keep learning as a guest
                  <ArrowRight aria-hidden="true" className="size-4" />
                </a>
              </Button>
            ) : auth || isError ? (
              <Link
                className="inline-flex min-h-11 items-center gap-2 rounded-sm text-base font-medium text-primary underline-offset-4 hover:underline"
                to="/ai"
              >
                Back to AI Academy
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            ) : null}
          </div>
        </section>
      </div>
      <div aria-hidden="true" className="relative min-w-0 overflow-hidden bg-[#384326]">
        <img
          alt=""
          src={portrait}
          srcSet={`${smallPortrait} 640w, ${portrait} 1254w`}
          sizes="(min-width: 48rem) max(54vw, 100svh), 100vw"
          width={1254}
          height={1254}
          decoding="async"
          className="absolute inset-0 size-full object-cover object-[6%_32%]"
        />
      </div>
    </main>
  );
}

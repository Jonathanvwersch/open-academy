import { useQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../api/authenticated-fetch.js';
import { BrandLockup } from '../../components/brand-lockup.js';
import { Button } from '../../components/ui/button.js';
import { Card, CardContent, CardHeader } from '../../components/ui/card.js';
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

  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-sm gap-5">
        <CardHeader className="gap-4">
          <BrandLockup />
          <h1 className="font-heading text-2xl">
            {save ? 'Save your progress' : 'Sign in to Open Academy'}
          </h1>
        </CardHeader>
        <CardContent className="space-y-4">
          {existing ? (
            <>
              <p className="text-sm">
                This Google account already has a learner profile. Opening it will take you to its
                saved progress. Your guest lesson will stay in this browser until the demo expires.
              </p>
              <Button loading={busy} onClick={() => openExisting.current?.()}>
                Open my saved account
              </Button>
            </>
          ) : null}
          {lessonExpired ? (
            <p role="status" className="text-sm text-muted-foreground">
              This guest lesson is no longer available to save.
            </p>
          ) : null}
          {save && !existing && !lessonExpired && auth?.googleSignIn ? (
            <p className="text-sm text-muted-foreground">
              Keep your completed lessons and reviews on any device.
            </p>
          ) : null}
          {auth && !auth.googleSignIn ? (
            <p role="status" className="text-sm text-muted-foreground">
              Google sign-in hasn’t been set up for this site yet.
            </p>
          ) : null}
          {isError || error ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive">
                {error || 'Could not check sign-in availability.'}
              </p>
              <Button
                variant="outline"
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
            <p role="status" className="text-sm text-muted-foreground">
              {busy ? 'Signing in…' : 'Loading sign-in…'}
            </p>
          ) : null}
          {auth?.demo ? (
            <a
              className="inline-block text-sm underline underline-offset-4"
              href={lessonExpired ? '/' : destination}
            >
              Keep learning as a guest
            </a>
          ) : (
            <Link className="text-sm underline underline-offset-4" to="/ai">
              Back to AI Academy
            </Link>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

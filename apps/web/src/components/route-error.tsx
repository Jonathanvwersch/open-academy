import { Link, useRouter } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { AcademyMascot } from './academy-mascot.js';
import { Button } from './ui/button.js';
import { Card, CardContent } from './ui/card.js';

export function PageNotFound() {
  return (
    <StatusPage
      title="Page not found"
      message="The page may have moved or the address may be incorrect."
      illustration={
        <div
          aria-hidden="true"
          className="flex items-center gap-1 font-heading text-[5.5rem] leading-none sm:gap-3 sm:text-[8rem]"
        >
          <span className="translate-y-[0.1em]">4</span>
          <div className="flex h-24 w-20 items-center rounded-[50%] bg-[#e3e6cf] sm:h-36 sm:w-28">
            <AcademyMascot decorative className="w-full" />
          </div>
          <span className="translate-y-[0.1em]">4</span>
        </div>
      }
      action={
        <Button asChild size="lg" className={statusActionClass}>
          <Link to="/">Back to Learn</Link>
        </Button>
      }
    />
  );
}

export function RouteLoadError({
  message,
  className,
  role,
}: {
  message: string;
  className?: string;
  role?: 'alert';
}) {
  const { retry, retrying } = useRouteRetry();
  return (
    <Card data-layout-error>
      <CardContent className="flex flex-col items-start gap-4">
        <p className={`text-sm ${className ?? ''}`} role={role}>
          {message}
        </p>
        <Button variant="outline" size="sm" type="button" loading={retrying} onClick={retry}>
          Retry
        </Button>
      </CardContent>
    </Card>
  );
}

export function PageLoadError() {
  const { retry, retrying } = useRouteRetry();
  return (
    <StatusPage
      title="Something went wrong"
      message="We couldn’t load this page."
      illustration={
        <div className="grid h-36 w-36 place-items-end rounded-t-full bg-[#e3e6cf] sm:h-44 sm:w-44">
          <AcademyMascot decorative className="w-full" />
        </div>
      }
      action={
        <Button
          size="lg"
          type="button"
          className={statusActionClass}
          loading={retrying}
          onClick={retry}
        >
          Try again
        </Button>
      }
    />
  );
}

const statusActionClass =
  'mt-6 h-11 rounded-full bg-[#f4f1e8] px-6 text-[#2b3127] hover:bg-[#e3e6cf] focus-visible:ring-[#f4f1e8]';

function StatusPage({
  title,
  message,
  illustration,
  action,
}: {
  title: string;
  message: string;
  illustration: ReactNode;
  action: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center bg-[#3c4939] px-6 py-10 text-[#f4f1e8]">
      <section className="flex max-w-lg flex-col items-center text-center" data-layout-error>
        {illustration}
        <h1 className="mt-8 font-heading text-4xl leading-tight sm:text-5xl">{title}</h1>
        <p className="mt-3 text-lg text-[#d8ddcc]">{message}</p>
        {action}
      </section>
    </main>
  );
}

function useRouteRetry() {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    setRetrying(true);
    try {
      await router.invalidate();
    } finally {
      setRetrying(false);
    }
  };
  return { retry, retrying };
}

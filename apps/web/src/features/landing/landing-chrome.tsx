import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Menu, Star, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button.js';
import { Logo } from '@/components/ui/logo.js';
import { demoUrl, hostRole, signInUrl } from '@/lib/site-origins.js';
import { authQueryOptions } from '../auth/queries.js';
import { PUBLIC_PATHS } from './public-paths.js';
import { siteDescription, siteOrigin } from './site-meta.js';

const repository = 'Jonathanvwersch/open-academy';
export const repositoryUrl = `https://github.com/${repository}`;
const starCountFormat = new Intl.NumberFormat('en');

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  const selector = `meta[${attribute}="${key}"]`;
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export function useDocumentTitle(title: string, path = '/') {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title;
    const canonical = new URL(path, siteOrigin).href;
    const existing = document.head.querySelector('link[rel="canonical"]');
    const link = existing instanceof HTMLLinkElement ? existing : document.createElement('link');
    if (!existing) document.head.appendChild(link);
    link.rel = 'canonical';
    link.href = canonical;
    for (const [key, content] of [
      ['description', siteDescription],
      ['twitter:title', title],
      ['twitter:description', siteDescription],
    ] as const) {
      setMeta('name', key, content);
    }
    for (const [key, content] of [
      ['og:title', title],
      ['og:description', siteDescription],
      ['og:url', canonical],
    ] as const) {
      setMeta('property', key, content);
    }
    return () => {
      document.title = previousTitle;
    };
  }, [title, path]);
}

export function SkipLink() {
  return (
    <a
      className="sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:not-sr-only focus:rounded-full focus:bg-(--landing-ivory) focus:px-4 focus:py-3 focus:text-(--landing-ink) focus-visible:ring-2 focus-visible:ring-(--landing-deep)"
      href="#main-content"
    >
      Skip to content
    </a>
  );
}

export function LearningEntryLink({ tone }: { tone: 'light' | 'dark' }) {
  const role = hostRole();
  const { data: auth } = useQuery({ ...authQueryOptions(), enabled: role === 'combined' });
  const canStudyHere = role === 'combined' && (auth?.authenticated || auth?.authRequired === false);
  const hasDemo = (role === 'combined' && auth?.demo) || (!canStudyHere && demoUrl());
  const toneClasses =
    tone === 'light'
      ? 'bg-(--landing-bone) text-(--landing-button-text) hover:bg-(--landing-ivory) focus-visible:border-(--landing-shell) focus-visible:ring-(--landing-bone) focus-visible:ring-offset-(--landing-deep)'
      : 'bg-(--landing-deep) text-(--landing-bone) hover:bg-(--landing-ink) focus-visible:border-(--landing-deep) focus-visible:ring-(--landing-deep) focus-visible:ring-offset-(--landing-bone)';

  return (
    <Button asChild className={`h-12 rounded-full px-6 text-base font-semibold ${toneClasses}`}>
      {hasDemo ? (
        <a href={PUBLIC_PATHS.demo}>Start the first lesson</a>
      ) : canStudyHere ? (
        <Link to="/">Start learning</Link>
      ) : role === 'site' ? (
        <a href={signInUrl()}>Sign in</a>
      ) : (
        <Link to="/login">Sign in</Link>
      )}
    </Button>
  );
}

const headerFocusClasses =
  'rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--landing-bone) focus-visible:ring-offset-2 focus-visible:ring-offset-(--landing-deep)';
const headerIconClasses = `${headerFocusClasses} size-11 text-(--landing-bone) hover:bg-(--landing-bone)/10 hover:text-(--landing-bone)`;
const headerBrandClasses =
  'inline-flex shrink-0 items-center gap-2 font-heading text-[21px] font-medium tracking-tight sm:gap-3 sm:text-2xl';

function GitHubStarLink({ onClick }: { onClick?: () => void }) {
  const { data: count } = useQuery({
    queryKey: ['github-stars', repository],
    queryFn: async () => {
      const response = await fetch(`https://api.github.com/repos/${repository}`, {
        credentials: 'omit',
      });
      if (!response.ok) return null;
      const { stargazers_count: stars } = (await response.json()) as { stargazers_count?: unknown };
      return typeof stars === 'number' && Number.isSafeInteger(stars) && stars >= 0 ? stars : null;
    },
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  const stars = count == null ? null : starCountFormat.format(count);

  return (
    <Button
      asChild
      variant="outline"
      className="h-10 shrink-0 gap-2 rounded-full border-(--landing-subline)/40 bg-transparent px-3 text-sm text-(--landing-bone) hover:bg-(--landing-bone)/10 hover:text-(--landing-bone) focus-visible:border-(--landing-bone) focus-visible:ring-(--landing-bone)"
    >
      <a
        href={repositoryUrl}
        aria-label={stars === null ? 'Star on GitHub' : `Star on GitHub, ${stars} stars`}
        rel="noreferrer"
        target="_blank"
        onClick={onClick}
      >
        <Star aria-hidden="true" />
        <span>GitHub</span>
        {stars !== null ? <span className="tabular-nums">{stars}</span> : null}
      </a>
    </Button>
  );
}

export function ConnectButton({ hero = false, onClick }: { hero?: boolean; onClick?: () => void }) {
  const size = hero ? 'h-11 px-3 text-[15px] sm:px-5 sm:text-base' : 'h-10 px-4 text-sm';
  return (
    <Button
      asChild
      className={`rounded-full bg-(--landing-bone) font-semibold text-(--landing-ink) hover:bg-(--landing-ivory) focus-visible:ring-(--landing-bone) ${size}`}
    >
      <Link to={PUBLIC_PATHS.home} hash="connect" onClick={onClick}>
        Connect your AI
      </Link>
    </Button>
  );
}

const sectionLinks = [
  { label: 'How it works', hash: 'how-it-works' },
  { label: 'Courses and flashcards', hash: 'how-learning-works' },
] as const;

function LandingPageLinks({ onSelect }: { onSelect?: () => void }) {
  const navLinkClasses = `${headerFocusClasses} flex min-h-14 items-center font-heading text-3xl lg:min-h-10 lg:font-sans lg:text-base`;
  const inactiveClasses = 'text-(--landing-subline) hover:text-(--landing-bone)';

  return (
    <>
      {sectionLinks.map((item) => (
        <Link
          key={item.hash}
          to={PUBLIC_PATHS.home}
          hash={item.hash}
          className={`${navLinkClasses} ${inactiveClasses}`}
          onClick={onSelect}
        >
          {item.label}
        </Link>
      ))}
    </>
  );
}

export function LandingHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const signInHref = signInUrl();
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="sticky top-0 z-40 bg-(--landing-deep) text-(--landing-bone)">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-x-3 px-6 py-3 sm:px-8 lg:py-7 xl:grid xl:grid-cols-[1fr_auto_1fr] xl:px-20">
        <Link
          to="/"
          aria-label="Open Academy home"
          className={`${headerFocusClasses} ${headerBrandClasses} justify-self-start`}
        >
          <Logo className="h-[23px] w-[26px] shrink-0 sm:h-[27px] sm:w-[30px]" />
          <span>Open Academy</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex xl:gap-9">
          <LandingPageLinks />
        </nav>
        <div className="hidden items-center gap-4 justify-self-end whitespace-nowrap lg:flex">
          <a className={headerFocusClasses} href={signInHref}>
            Sign in
          </a>
          <GitHubStarLink />
          <ConnectButton />
        </div>
        <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <Dialog.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              className={`${headerIconClasses} lg:hidden`}
            >
              <Menu className="size-6" aria-hidden="true" />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50" />
            <Dialog.Content
              aria-describedby={undefined}
              className="landing landing-menu fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-(--landing-deep) px-6 pb-6 text-(--landing-bone) antialiased"
            >
              <div className="flex items-center justify-between gap-3 border-b border-(--landing-bone)/20 py-3">
                <Dialog.Title className={headerBrandClasses}>
                  <Logo className="h-[23px] w-[26px] shrink-0" />
                  Open Academy<span className="sr-only"> menu</span>
                </Dialog.Title>
                <Dialog.Close asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close menu"
                    className={headerIconClasses}
                  >
                    <X className="size-6" aria-hidden="true" />
                  </Button>
                </Dialog.Close>
              </div>
              <nav aria-label="Main" className="flex flex-col items-start gap-2 pt-5">
                <ConnectButton onClick={closeMenu} />
                <LandingPageLinks onSelect={closeMenu} />
                <a
                  className={`${headerFocusClasses} flex min-h-14 items-center font-heading text-3xl`}
                  href={signInHref}
                  onClick={closeMenu}
                >
                  Sign in
                </a>
                <GitHubStarLink onClick={closeMenu} />
              </nav>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </header>
  );
}

export function LandingFinalCta() {
  return (
    <div className="mx-auto max-w-[1440px] px-6 pb-12 sm:px-8 lg:px-20 lg:pb-16">
      <section
        aria-labelledby="start-heading"
        className="flex flex-col items-start gap-6 rounded-2xl bg-(--landing-deep) px-6 py-8 text-(--landing-bone) sm:p-10 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:p-12"
      >
        <div>
          <h2
            className="text-[40px] leading-[1.08] font-medium tracking-[-0.02em] text-balance sm:text-[44px] lg:text-[48px]"
            id="start-heading"
          >
            What is machine learning?
          </h2>
          <p className="mt-3 text-lg text-(--landing-subline)">
            The first lesson in Machine Learning Foundations.
          </p>
        </div>
        <LearningEntryLink tone="light" />
      </section>
    </div>
  );
}

export function LandingFooter() {
  const footerLinkClasses =
    'rounded-sm text-[15px] leading-6 text-(--landing-muted) transition-colors hover:text-(--landing-deep) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--landing-deep) focus-visible:ring-offset-2 focus-visible:ring-offset-(--landing-bone)';

  return (
    <footer className="border-t border-(--landing-footer-border)">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start gap-4 px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-20 lg:py-8">
        <div className="flex items-center gap-2.5 text-[15px] leading-6 text-(--landing-muted)">
          <Logo className="h-[18px] w-5 shrink-0 text-(--landing-deep)" />
          <span>© 2026 Open Academy</span>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link className={footerLinkClasses} to={PUBLIC_PATHS.catalog}>
            Courses
          </Link>
          <a className={footerLinkClasses} href="/privacy-policy">
            Privacy
          </a>
          <a className={footerLinkClasses} href={repositoryUrl} rel="noreferrer" target="_blank">
            GitHub
          </a>
          <a
            className={footerLinkClasses}
            href="https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy"
            rel="noreferrer"
            target="_blank"
          >
            Glama
          </a>
        </nav>
      </div>
    </footer>
  );
}

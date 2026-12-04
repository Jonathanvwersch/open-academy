import { Link } from '@tanstack/react-router';
import { AcademyMascot } from '@/components/academy-mascot.js';
import { Button } from '@/components/ui/button.js';
import { LandingHeader, repositoryUrl, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { PUBLIC_PATHS } from './public-paths.js';
import './landing.css';

export function OpenAcademyPage() {
  useDocumentTitle('Open Academy');

  return (
    <div className="landing flex min-h-svh flex-col bg-(--landing-deep) text-(--landing-bone) antialiased">
      <SkipLink />
      <LandingHeader />
      <main
        className="mx-auto grid w-full max-w-[1440px] flex-1 content-center gap-10 px-6 py-9 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)] sm:items-center sm:px-8 sm:py-14 lg:gap-16 lg:px-20"
        id="main-content"
      >
        <div>
          <h1 className="font-heading text-[clamp(48px,7vw,104px)] leading-[0.94] font-medium tracking-[-0.045em]">
            Open Academy
          </h1>
          <p className="mt-5 max-w-[54ch] text-lg leading-snug text-(--landing-subline) text-pretty sm:text-xl lg:mt-7 lg:text-[22px]">
            A free, open-source engine for building interactive courses on any subject. Our first
            course is <strong className="font-semibold text-(--landing-bone)">AI Academy</strong>, a
            free six-course curriculum in artificial intelligence.
          </p>
          <div className="mt-7 flex flex-wrap gap-2 sm:gap-3 lg:mt-9">
            <Button
              asChild
              className="h-11 rounded-full bg-(--landing-bone) px-3 text-[15px] font-semibold text-(--landing-ink) hover:bg-(--landing-ivory) focus-visible:ring-(--landing-bone) sm:px-5 sm:text-base"
            >
              <Link to={PUBLIC_PATHS.ai}>Explore AI Academy</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-11 rounded-full border-(--landing-subline)/50 bg-transparent px-3 text-[15px] font-semibold text-(--landing-bone) hover:bg-(--landing-bone)/10 hover:text-(--landing-bone) focus-visible:ring-(--landing-bone) sm:px-5 sm:text-base"
            >
              <a href={`${repositoryUrl}/blob/main/docs/first-course.md`}>Build your own course</a>
            </Button>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="relative isolate mx-auto flex h-48 w-full max-w-[420px] items-end justify-center sm:aspect-[5/6] sm:h-auto"
        >
          <div className="absolute inset-0 -z-10 rounded-t-full rounded-b-2xl border border-(--landing-tagline)/40" />
          <div className="absolute inset-4 -z-10 rounded-t-full rounded-b-xl bg-(--landing-shell) sm:inset-6" />
          <AcademyMascot decorative className="mb-7 w-40 sm:mb-[16%] sm:w-[80%]" />
        </div>
      </main>
    </div>
  );
}

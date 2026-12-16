import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button.js';
import { ConnectionSetup } from './docs-pages.js';
import { HeroLesson } from './hero-lesson.js';
import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { landingSubline, landingTagline } from './landing-copy.js';
import { PUBLIC_PATHS } from './public-paths.js';
import './landing.css';

export function OpenAcademyPage() {
  useDocumentTitle('Open Academy');

  return (
    <div className="landing flex min-h-svh flex-col bg-(--landing-deep) text-(--landing-bone) antialiased">
      <SkipLink />
      <LandingHeader />
      <main id="main-content">
        <section
          aria-labelledby="hero-heading"
          className="mx-auto grid w-full max-w-[1440px]  content-center gap-10 px-6 py-9 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)] sm:items-center sm:px-8 sm:py-14 lg:gap-16 lg:px-20"
        >
          <div>
            <h1
              id="hero-heading"
              className="font-heading text-[clamp(48px,7vw,104px)] leading-[0.94] font-medium tracking-[-0.045em] text-balance"
            >
              {landingTagline}
            </h1>
            <p className="mt-5 max-w-[54ch] text-lg leading-snug text-(--landing-subline) text-pretty sm:text-xl lg:mt-7 lg:text-[22px]">
              {landingSubline}
            </p>
            <div className="mt-7 flex flex-wrap gap-2 sm:gap-3 lg:mt-9">
              <Button
                asChild
                className="h-11 rounded-full bg-(--landing-bone) px-3 text-[15px] font-semibold text-(--landing-ink) hover:bg-(--landing-ivory) focus-visible:ring-(--landing-bone) sm:px-5 sm:text-base"
              >
                <Link to={PUBLIC_PATHS.home} hash="connect">
                  Connect your AI
                </Link>
              </Button>
            </div>
          </div>
          <HeroLesson />
        </section>
        <div className="bg-(--landing-bone) text-(--landing-ink)">
          <section
            id="how-learning-works"
            aria-labelledby="methods-heading"
            className="border-t border-(--landing-border) bg-(--landing-ivory)"
          >
            <div className="mx-auto max-w-[1440px] px-6 py-14 sm:px-8 lg:px-20 lg:py-20">
              <h2 id="methods-heading" className="font-heading text-4xl tracking-tight lg:text-5xl">
                How learning works
              </h2>
              <p className="mt-8 max-w-[66ch] text-lg leading-relaxed text-(--landing-muted)">
                You ask to learn something. It checks your level with a short diagnostic and a 0–5
                skill map, then you learn in the chat, save the lessons, or turn it into a course.
                Reviews come back later so it sticks.
              </p>
            </div>
          </section>
          <div className="mx-auto max-w-[1440px] px-6 py-12 sm:px-8 lg:px-20 lg:py-16">
            <ConnectionSetup />
          </div>
        </div>
      </main>
      <div className="bg-(--landing-bone) text-(--landing-ink)">
        <LandingFooter />
      </div>
    </div>
  );
}

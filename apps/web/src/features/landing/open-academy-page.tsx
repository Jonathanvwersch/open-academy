import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button.js';
import { CourseWalkthrough } from './course-walkthrough.js';
import { ConnectionSetup } from './docs-pages.js';
import { HeroLesson } from './hero-lesson.js';
import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { landingSubline, landingTagline } from './landing-copy.js';
import { PUBLIC_PATHS } from './public-paths.js';
import './landing.css';

const outlineButton =
  'h-11 rounded-full border-(--landing-subline)/50 bg-transparent px-3 text-[15px] font-semibold text-(--landing-bone) hover:bg-(--landing-bone)/10 hover:text-(--landing-bone) focus-visible:ring-(--landing-bone) sm:px-5 sm:text-base';

export function OpenAcademyPage() {
  useDocumentTitle('Open Academy', '/');

  return (
    <div className="landing flex min-h-svh flex-col bg-(--landing-deep) text-(--landing-bone) antialiased">
      <SkipLink />
      <LandingHeader />
      <main id="main-content">
        <section
          aria-labelledby="hero-heading"
          className="mx-auto grid w-full max-w-[1440px] content-center gap-10 px-6 py-9 sm:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.58fr)] sm:items-center sm:px-8 sm:py-14 lg:gap-16 lg:px-20"
        >
          <div>
            <h1
              id="hero-heading"
              className="max-w-[14ch] text-balance font-heading text-[clamp(40px,5.6vw,88px)] leading-[0.96] font-medium tracking-[-0.045em] sm:max-w-none"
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
              <Button asChild variant="outline" className={outlineButton}>
                <Link to={PUBLIC_PATHS.catalog}>Browse courses</Link>
              </Button>
            </div>
            <p className="mt-4 text-balance text-sm text-(--landing-subline)">
              Free and open source. Start as a guest without signing up.
            </p>
          </div>
          <HeroLesson />
        </section>
        <div className="bg-(--landing-bone) text-(--landing-ink)">
          <CourseWalkthrough />
          <section
            id="how-learning-works"
            aria-labelledby="methods-heading"
            className="scroll-mt-24 border-t border-(--landing-border) bg-(--landing-ivory) lg:scroll-mt-32"
          >
            <div className="mx-auto max-w-[1440px] px-6 py-14 sm:px-8 lg:px-20 lg:py-20">
              <h2 id="methods-heading" className="font-heading text-4xl tracking-tight lg:text-5xl">
                What you can do here
              </h2>
              <div className="mt-8 grid gap-7 md:grid-cols-3 lg:gap-12">
                {[
                  [
                    'Take a course',
                    'Study short lessons, worked examples and quizzes in your browser or with your AI. Start at the beginning or take a placement check to skip what you already know.',
                  ],
                  [
                    'Practice with flashcards',
                    'There are 25 language decks with 1,100 cards each, from A1 to B1, and you can make your own decks too. Study flashcards in your AI chat, even as a guest. Sign in if you want to export a deck to Anki.',
                  ],
                  [
                    'Remember what you learn',
                    'Reviews are scheduled automatically as you study, for both courses and flashcards. Your answers determine when each one comes back. You can pause reviews anytime.',
                  ],
                ].map(([title, description]) => (
                  <div key={title}>
                    <h3 className="font-heading text-2xl">{title}</h3>
                    <p className="mt-2 text-lg leading-relaxed text-(--landing-muted)">
                      {description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
          <div className="mx-auto max-w-[1440px] px-6 py-14 sm:px-8 lg:px-20 lg:py-20">
            <ConnectionSetup spaced={false} />
          </div>
        </div>
      </main>
      <div className="bg-(--landing-bone) text-(--landing-ink)">
        <LandingFooter />
      </div>
    </div>
  );
}

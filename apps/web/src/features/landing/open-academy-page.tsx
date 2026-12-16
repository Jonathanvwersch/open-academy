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
              <Button asChild variant="outline" className={outlineButton}>
                <Link to={PUBLIC_PATHS.catalog}>Browse courses</Link>
              </Button>
              <Button asChild variant="outline" className={outlineButton}>
                <Link to={PUBLIC_PATHS.docs} hash="build">
                  Build your own course
                </Link>
              </Button>
            </div>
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
                How learning works
              </h2>
              <div className="mt-10 grid gap-10 md:grid-cols-3 lg:mt-14 lg:gap-16">
                {[
                  ['Topics in order', 'You learn a topic before the ones that depend on it.'],
                  ['Then you practice', 'See a worked example, then try a similar problem.'],
                  ['Reviews come back', 'Old questions return later so you still remember them.'],
                ].map(([title, description]) => (
                  <div key={title}>
                    <h3 className="font-heading text-3xl leading-tight lg:text-4xl">{title}</h3>
                    <p className="mt-3 max-w-[28ch] text-lg leading-snug text-(--landing-ink)">
                      {description}
                    </p>
                  </div>
                ))}
              </div>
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

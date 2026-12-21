import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button.js';
import { CourseWalkthrough } from './course-walkthrough.js';
import { ConnectionSetup } from './docs-pages.js';
import { HeroLesson } from './hero-lesson.js';
import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { landingSubline, landingTagline } from './landing-copy.js';
import { cursorInstallUrl, hostedStudyUrl } from './mcp-install.js';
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
              className="max-w-[14ch] font-heading text-[clamp(40px,5.6vw,88px)] leading-[0.96] font-medium tracking-[-0.045em] sm:max-w-none"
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
                <a
                  href={cursorInstallUrl(hostedStudyUrl)}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Add to Cursor
                </a>
              </Button>
              <Button asChild variant="outline" className={outlineButton}>
                <Link to={PUBLIC_PATHS.catalog}>Browse courses</Link>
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
              <div className="mt-8 grid gap-7 md:grid-cols-3 lg:gap-12">
                {[
                  [
                    'Learn topics in order',
                    'Each course maps out which topics depend on others. You can start at the beginning or take a placement check to skip what you already know. As you master a topic, the lessons that need it open up.',
                  ],
                  [
                    'Lessons and practice',
                    'Study a worked example, then solve a similar problem and get feedback. A quiz checks whether you can apply the same idea on your own.',
                  ],
                  [
                    'Spaced repetition reviews',
                    'Reviews mix questions from earlier topics so you practice choosing the right approach. Your answers determine when each topic comes back, helping you remember it over time.',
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

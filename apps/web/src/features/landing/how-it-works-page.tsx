import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button.js';
import homeScreenshot from './assets/landing-home.webp';
import lessonScreenshot from './assets/landing-lesson.webp';
import placementScreenshot from './assets/landing-placement.webp';
import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { PUBLIC_PATHS } from './public-paths.js';
import './landing.css';

const steps = [
  {
    title: 'Mastery learning',
    summary: 'Build on topics you’ve mastered.',
    description:
      'A new topic opens once you’ve passed its prerequisites. The placement check gives you credit for material you already know.',
    image: placementScreenshot,
    alt: 'Course page with the placement check',
  },
  {
    title: 'Worked examples and practice',
    summary: 'Study a worked example, then solve a problem yourself.',
    description:
      'Each step starts with a worked example. Then you solve similar problems and get feedback on your answers. A quiz at the end checks whether you can use what you’ve learned on your own.',
    image: lessonScreenshot,
    alt: 'Lesson: Dot product and cosine similarity',
  },
  {
    title: 'Spaced repetition',
    summary: 'Review earlier topics with spaced repetition.',
    description:
      'How well you do on a review determines when the topic comes back. Reviews mix questions from different topics so you practise choosing which method to use.',
    image: homeScreenshot,
    alt: 'The Learn page with a study plan and upcoming reviews',
  },
];

export function HowItWorksPage() {
  useDocumentTitle('How learning works · Open Academy');

  return (
    <div className="landing min-h-screen bg-(--landing-bone) text-(--landing-ink) antialiased">
      <SkipLink />
      <LandingHeader />
      <main id="main-content">
        <section
          aria-labelledby="how-it-works-title"
          className="bg-(--landing-deep) text-(--landing-bone)"
        >
          <div className="mx-auto max-w-[1440px] px-6 pb-16 pt-10 lg:px-20 lg:pb-20 lg:pt-16">
            <h1
              className="max-w-[900px] text-[48px] leading-[1.05] font-medium tracking-[-0.03em] text-balance lg:text-[72px]"
              id="how-it-works-title"
            >
              How learning works
            </h1>
            <p className="mt-5 max-w-[640px] text-[18px] leading-[1.5] text-(--landing-subline) text-pretty lg:text-[20px]">
              Open Academy draws on three methods from learning science.
            </p>
            <ul className="mt-3 list-disc space-y-1 ps-6 text-lg leading-relaxed text-(--landing-subline) marker:text-(--landing-tagline)">
              {steps.map((step, index) => (
                <li key={step.title}>
                  <a
                    className="rounded-sm underline decoration-(--landing-tagline)/60 underline-offset-4 hover:text-(--landing-bone) focus-visible:outline-2 focus-visible:outline-offset-4"
                    href={`#how-step-${index + 1}`}
                  >
                    {step.summary}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="mx-auto max-w-[1440px] px-6 lg:px-20">
          {steps.map((step, index) => (
            <section
              aria-labelledby={`how-step-${index + 1}`}
              className={`flex flex-col gap-8 py-16 lg:items-center lg:justify-between ${index % 2 === 1 ? 'lg:flex-row-reverse' : 'lg:flex-row'}`}
              key={step.title}
            >
              <div className="w-full lg:max-w-[480px]">
                <h2
                  className="text-[32px] leading-[1.12] font-medium tracking-[-0.02em] text-balance lg:text-[40px]"
                  id={`how-step-${index + 1}`}
                >
                  {step.title}
                </h2>
                <p className="mt-4 max-w-[480px] text-[18px] leading-[1.5] text-(--landing-muted) text-pretty">
                  {step.description}
                </p>
              </div>
              <div className="aspect-[820/560] w-full overflow-hidden rounded-2xl border border-(--landing-border) bg-(--landing-ivory) lg:max-w-[720px]">
                <img
                  alt={step.alt}
                  className="h-full w-full object-cover object-top"
                  height="560"
                  loading="lazy"
                  src={step.image}
                  width="820"
                />
              </div>
            </section>
          ))}
          <Button
            asChild
            className="mb-16 h-12 rounded-full bg-(--landing-deep) px-6 text-base font-semibold text-(--landing-bone) hover:bg-(--landing-ink) focus-visible:ring-(--landing-deep)"
          >
            <Link to={PUBLIC_PATHS.catalog}>Browse courses</Link>
          </Button>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}

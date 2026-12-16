import { Link } from '@tanstack/react-router';
import { PUBLIC_PATHS } from './public-paths.js';

const steps = [
  [
    'Ask to learn anything, or build a course',
    'Tell your AI “Teach me about large language models.” It checks what you already know, builds a skill map, and teaches you from there. Want something to come back to? It can build a full course on any topic by itself, or from a textbook chapter or your notes. You can also pick one from our library.',
  ],
  [
    'Start studying',
    'It breaks the topic into short lessons. Work through each one and answer questions in our app or in your favorite AI chat app, where you can ask your agent for a hint.',
  ],
  [
    'Come back for the next lesson',
    'Your study plan keeps your place. Alongside your lessons, you’ll get quizzes and reviews to help you remember what you’ve already learned.',
  ],
] as const;

export function CourseWalkthrough() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="mx-auto grid scroll-mt-24 max-w-[1440px] gap-8 px-6 py-14 sm:px-8 md:grid-cols-[2fr_3fr] lg:scroll-mt-32 lg:px-20 lg:py-20"
    >
      <h2 id="how-heading" className="font-heading text-4xl tracking-tight lg:text-5xl">
        How it works
      </h2>
      <div className="divide-y divide-(--landing-border) border-y border-(--landing-border)">
        {steps.map(([title, text], index) => (
          <div key={title} className="py-5 lg:py-6">
            <h3 className="font-heading text-2xl lg:text-3xl">{title}</h3>
            <p className="mt-2 max-w-[57ch] text-lg leading-relaxed text-(--landing-muted)">
              {text}
              {index === 0 && (
                <>
                  {' '}
                  <Link
                    className="underline underline-offset-4"
                    to={PUBLIC_PATHS.docs}
                    hash="build"
                  >
                    See how to build a course.
                  </Link>
                </>
              )}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

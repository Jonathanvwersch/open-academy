import { Link } from '@tanstack/react-router';
import { PUBLIC_PATHS } from './public-paths.js';

const laterSteps = [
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
      className="mx-auto max-w-[1440px] scroll-mt-24 px-6 py-14 sm:px-8 lg:scroll-mt-32 lg:px-20 lg:py-20"
    >
      <h2 id="how-heading" className="font-heading text-4xl tracking-tight lg:text-5xl">
        How it works
      </h2>
      <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-12">
        <div>
          <h3 className="font-heading text-2xl lg:text-3xl">Just ask to learn something</h3>
          <p className="mt-2 max-w-[48ch] text-lg leading-relaxed text-(--landing-muted)">
            “Teach me about large language models.” Your AI checks what you already know, builds a
            skill map, and quizzes you until it sticks. No course needed.
          </p>
        </div>
        <div className="border-t border-(--landing-border) pt-8 md:border-t-0 md:border-l md:pt-0 md:pl-12">
          <h3 className="font-heading text-2xl lg:text-3xl">Or turn it into a course</h3>
          <p className="mt-2 max-w-[48ch] text-lg leading-relaxed text-(--landing-muted)">
            Your AI can build a full course on any topic by itself, or from a textbook chapter or
            your notes if you have them. You can also pick one from our library.{' '}
            <Link className="underline underline-offset-4" to={PUBLIC_PATHS.docs} hash="build">
              See how to build a course.
            </Link>
          </p>
        </div>
      </div>
      <div className="mt-8 divide-y divide-(--landing-border) border-y border-(--landing-border)">
        {laterSteps.map(([title, text]) => (
          <div key={title} className="py-5 lg:py-6">
            <h3 className="font-heading text-2xl lg:text-3xl">{title}</h3>
            <p className="mt-2 max-w-[57ch] text-lg leading-relaxed text-(--landing-muted)">
              {text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

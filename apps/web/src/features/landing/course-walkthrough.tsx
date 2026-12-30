const steps = [
  [
    'Connect your AI',
    'Add Open Academy to Claude, ChatGPT, Cursor or another supported AI app. You can start as a guest.',
  ],
  [
    'Pick a topic, course or deck',
    'Tell your AI “Teach me backpropagation with Open Academy” and it starts with a short explanation and one question. You can also ask for a full course or a language flashcard deck.',
  ],
  [
    'Learn a little at a time',
    "Work through short lessons or practice flashcards in your AI chat. Your answers get checked as you go, and you can ask for a hint when you're stuck.",
  ],
  [
    'Come back for reviews',
    "Open Academy schedules reviews as you study. Next time you come back, your AI tells you what's due and helps you pick up where you left off.",
  ],
  [
    'Build and share your own course',
    'Give your AI a subject, your notes or a textbook, and it can turn that into a course. Keep it private, or sign in to publish a link with downloadable course files.',
  ],
] as const;

export function CourseWalkthrough() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="mx-auto grid w-full max-w-[1440px] scroll-mt-24 gap-8 px-6 py-14 sm:px-8 md:grid-cols-[2fr_3fr] lg:scroll-mt-32 lg:px-20 lg:py-20"
    >
      <h2 id="how-heading" className="font-heading text-4xl tracking-tight lg:text-5xl">
        How it works
      </h2>
      <div className="divide-y divide-(--landing-border) border-y border-(--landing-border)">
        {steps.map(([title, text]) => (
          <div key={title} className="py-5 lg:py-6">
            <h3 className="font-heading text-2xl lg:text-3xl">{title}</h3>
            <p className="mt-2 text-lg leading-relaxed text-(--landing-muted)">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

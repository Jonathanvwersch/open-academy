const steps = [
  [
    'Connect your AI',
    'Add Open Academy to Claude, ChatGPT, Cursor or VS Code. Your AI will teach you right there in your chat.',
  ],
  [
    'Start learning',
    "Tell your AI what you want to learn. Name a topic and you'll get a short explanation and a first question.",
  ],
  [
    'Come back for reviews',
    "We save your progress and schedule reviews as you study. When you come back, your AI tells you what's due.",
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

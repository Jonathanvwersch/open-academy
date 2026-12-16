const steps = [
  ['Ask your AI', 'Tell it what you want to learn.'],
  ['See where you are', 'A short diagnostic and a 0–5 skill map show what you already know.'],
  [
    'Then learn',
    'Stay in the chat, save the lesson, or turn it into a course from the library or one you build.',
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
      <ol className="mt-8 grid gap-4 md:grid-cols-3 lg:mt-10 lg:gap-6">
        {steps.map(([title, text], index) => (
          <li
            key={title}
            className="rounded-2xl border border-(--landing-border) bg-(--landing-ivory) p-6 sm:p-7"
          >
            <p className="font-heading text-4xl leading-none text-(--landing-deep)">{index + 1}</p>
            <h3 className="mt-4 font-heading text-2xl lg:text-3xl">{title}</h3>
            <p className="mt-2 text-lg leading-relaxed text-(--landing-muted)">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

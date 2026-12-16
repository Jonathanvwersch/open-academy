import { useEffect, useState } from 'react';

const examples = [
  {
    title: 'Matrix multiplication',
    visual: MatrixProduct,
    question: (
      <>
        Multiply the matrices <i>A</i> and <i>B</i>. What is the resulting matrix <i>AB</i>?
      </>
    ),
  },
  {
    title: 'Entropy',
    visual: () => <Scenario items={['Hot block', 'Cold block']} />,
    question:
      'Two metal blocks at different temperatures touch inside an insulated box. As they reach the same temperature, what happens to their total entropy?',
  },
  {
    title: 'Jevons paradox',
    visual: () => <Scenario items={['Half the energy per query', 'Triple the queries']} />,
    question:
      'A more efficient AI model halves the energy used per query. If the cheaper service triples the number of queries, how does total energy use change?',
  },
  {
    title: 'When accuracy misleads',
    visual: () => <Scenario items={['1,000 transactions', '10 are fraudulent']} />,
    question:
      'A fraud detector is 99% accurate on these transactions. How could it still miss every fraudulent one?',
  },
  {
    title: 'Read and write quorums',
    visual: () => <Scenario items={['5 replicas', '2 needed to read', '4 needed to write']} />,
    question:
      'Two replicas go offline. Which operations can still complete, and how does that affect a user trying to update a record and then read it?',
  },
] as const;

const leftMatrix = [
  [2, -1, 3],
  [0, 4, 1],
];
const rightMatrix = [
  [1, 2],
  [3, 0],
  [-2, 1],
];

export function HeroLesson() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timer = window.setInterval(() => {
      if (!motion.matches && !document.hidden) setActive((index) => (index + 1) % examples.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section
      aria-label="Example lessons"
      className="@container mx-auto w-full max-w-[470px] rounded-2xl border border-(--landing-border) bg-(--landing-ivory) p-5 text-(--landing-ink) shadow-xl shadow-black/10 lg:p-8"
    >
      <div className="grid">
        {examples.map(({ title, visual: Visual, question }, index) => (
          <div
            key={title}
            className={
              active === index
                ? 'col-start-1 row-start-1 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-500'
                : 'invisible col-start-1 row-start-1'
            }
          >
            <h2 className="font-heading text-xl leading-tight tracking-tight">{title}</h2>
            <Visual />
            <p className="mt-4 leading-relaxed">{question}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Scenario({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-4 flex min-h-24 flex-wrap content-center justify-center gap-2 rounded-lg border border-(--landing-border) bg-(--landing-bone) p-3">
      {items.map((item) => (
        <li
          key={item}
          className="rounded-md border border-(--landing-border) bg-(--landing-ivory) px-2.5 py-1 text-center text-sm font-medium"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

function MatrixProduct() {
  return (
    <div className="mt-4 grid grid-cols-[max-content_auto_max-content] grid-rows-[auto_1fr] items-center justify-center gap-x-2 gap-y-2 rounded-lg border border-(--landing-border) bg-(--landing-bone) px-2 py-4 font-serif text-base @min-[300px]:gap-x-4 @min-[300px]:px-3 @min-[300px]:py-6 @min-[300px]:text-xl">
      <Matrix label="A" values={leftMatrix} />
      <span aria-hidden="true" className="col-start-2 row-start-2 text-(--landing-muted)">
        ×
      </span>
      <Matrix label="B" values={rightMatrix} />
    </div>
  );
}

function Matrix({ label, values }: { label: string; values: number[][] }) {
  return (
    <div className="row-span-2 row-start-1 grid grid-rows-subgrid items-center justify-items-center first:col-start-1 last:col-start-3">
      <i aria-hidden="true">{label}</i>
      <div className="rounded-[3px] border-x border-(--landing-muted) px-0.5 @min-[300px]:px-1">
        <table
          aria-label={`Matrix ${label}`}
          className="border-separate border-spacing-x-0.5 tabular-nums @min-[300px]:border-spacing-x-1"
        >
          <tbody>
            {values.map((row) => (
              <tr key={row.join(',')}>
                {row.map((number) => (
                  <td key={number} className="min-w-4 py-0.5 text-center @min-[300px]:min-w-6">
                    {String(number).replace('-', '−')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

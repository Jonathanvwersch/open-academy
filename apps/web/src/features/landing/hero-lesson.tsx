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
  return (
    <section
      aria-labelledby="hero-lesson-heading"
      className="@container mx-auto w-full max-w-[470px] rounded-2xl border border-(--landing-border) bg-(--landing-ivory) p-5 text-(--landing-ink) shadow-xl shadow-black/10 lg:p-8"
    >
      <p className="text-sm text-(--landing-muted)">Example lesson · Linear algebra</p>
      <h2
        id="hero-lesson-heading"
        className="mt-2 font-heading text-xl leading-tight tracking-tight"
      >
        Matrix multiplication
      </h2>

      <div className="mt-4 grid grid-cols-[max-content_auto_max-content] grid-rows-[auto_1fr] items-center justify-center gap-x-2 gap-y-2 rounded-lg border border-(--landing-border) bg-(--landing-bone) px-2 py-4 font-serif text-base @min-[300px]:gap-x-4 @min-[300px]:px-3 @min-[300px]:py-6 @min-[300px]:text-xl">
        <Matrix label="A" values={leftMatrix} />
        <span aria-hidden="true" className="col-start-2 row-start-2 text-(--landing-muted)">
          ×
        </span>
        <Matrix label="B" values={rightMatrix} />
      </div>
      <p className="mt-5 leading-relaxed">
        Multiply the matrices <i>A</i> and <i>B</i>. What is the resulting matrix <i>AB</i>?
      </p>
    </section>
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

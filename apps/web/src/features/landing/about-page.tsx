import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { PageTitle } from './page-title.js';
import './landing.css';

export function AboutPage() {
  useDocumentTitle('About · Open Academy');
  return (
    <div className="landing flex min-h-svh flex-col bg-(--landing-bone) text-(--landing-ink)">
      <SkipLink />
      <LandingHeader />
      <main id="main-content" className="grow">
        <PageTitle title="Why Open Academy?" />
        <article className="mx-auto max-w-[1440px] px-6 py-12 sm:px-8 lg:px-20 lg:py-16">
          <div className="max-w-[58ch] space-y-5 text-xl leading-relaxed">
            <p>
              As AI gets more capable, it’s tempting to ask why we should spend years learning
              something a model can do in seconds. But working well with AI takes judgement. Knowing
              your field helps you ask a better question, spot a mistake in a convincing answer, and
              decide what’s worth pursuing.
            </p>
            <p>
              AI is also an extraordinary tool for learning. You can bring it a textbook, ask it to
              explain a difficult passage, and keep asking questions until the idea makes sense. The
              harder part is knowing what to study next and whether you could use that idea on your
              own a week later.
            </p>
            <p>
              We built Open Academy to give that learning a structure. Choose what you want to
              understand. Work through the ideas in order, try problems yourself, and return to them
              over time. The aim is to come away with expertise you can bring to your work,
              including the work you do with AI.
            </p>
          </div>
        </article>
      </main>
      <LandingFooter />
    </div>
  );
}

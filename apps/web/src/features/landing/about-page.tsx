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
              something a model can do in seconds. I still want to be able to think things through
              for myself. And working well with AI takes judgment. The more you understand a
              subject, the better you can tell when an answer holds up, what’s missing, and what to
              ask next.
            </p>
            <p>
              AI is also an extraordinary tool for learning. You can bring it a textbook, ask it to
              explain a difficult passage, and keep asking questions until the idea makes sense. A
              good conversation can get you unstuck. It’s harder to know what to study next, whether
              you can apply the idea on your own, or what you’ll still remember a week later.
            </p>
            <p>
              That’s why I built Open Academy. You can connect an AI app through MCP and ask it to
              build a course on a topic you want to learn. Open Academy gives you a sequence of
              lessons to work through, quizzes to test your understanding, and reviews to help you
              remember what you learn. You can study in your AI chat app or on the Open Academy
              website.
            </p>
            <p>I want AI to help us learn hard things and build knowledge we can use ourselves.</p>
          </div>
        </article>
      </main>
      <LandingFooter />
    </div>
  );
}

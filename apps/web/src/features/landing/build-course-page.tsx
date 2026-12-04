import { type ReactNode, useRef } from 'react';
import Markdown, { defaultUrlTransform } from 'react-markdown';
import { CopyTextButton } from '../../components/copy-text-button.js';
import {
  LandingFooter,
  LandingHeader,
  repositoryUrl,
  SkipLink,
  useDocumentTitle,
} from './landing-chrome.js';
import './landing.css';

const markdownUrl =
  'https://raw.githubusercontent.com/Jonathanvwersch/open-academy/main/docs/first-course.md';

function StarterPrompt({ children }: { children?: ReactNode }) {
  const quote = useRef<HTMLQuoteElement>(null);
  return (
    <div className="my-5 space-y-4 rounded-xl border border-(--landing-border) bg-(--landing-ivory) p-5 sm:p-6">
      <blockquote ref={quote} className="text-lg leading-relaxed">
        {children}
      </blockquote>
      <CopyTextButton
        label="Copy prompt and guide link"
        getText={() => `${quote.current?.textContent?.trim()}\n\n${markdownUrl}`}
      />
    </div>
  );
}

export function BuildCoursePage({ guide }: { guide: string }) {
  useDocumentTitle('Build your own course · Open Academy');
  return (
    <div className="landing min-h-svh bg-(--landing-bone) text-(--landing-ink)">
      <SkipLink />
      <LandingHeader />
      <main id="main-content" className="mx-auto max-w-3xl px-6 py-12 sm:px-10 sm:py-16">
        <article className="space-y-4 text-base leading-relaxed sm:text-lg [&_a]:underline [&_a]:underline-offset-4 [&_code]:break-words [&_code]:text-[0.86em] [&_h1]:font-heading [&_h1]:text-[clamp(3rem,6vw,4.75rem)] [&_h1]:leading-none [&_h1]:tracking-tight [&_h2]:mt-10 [&_h2]:font-heading [&_h2]:text-3xl [&_h2]:leading-tight [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-(--landing-ivory) [&_pre]:p-4">
          <Markdown
            components={{ blockquote: StarterPrompt }}
            urlTransform={(url) => {
              const safe = defaultUrlTransform(url);
              if (safe === markdownUrl) return '/docs/first-course.md';
              return safe && !safe.startsWith('#') && !safe.includes(':')
                ? new URL(safe, `${repositoryUrl}/blob/main/docs/`).href
                : safe;
            }}
          >
            {guide}
          </Markdown>
        </article>
      </main>
      <LandingFooter />
    </div>
  );
}

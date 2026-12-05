import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui/card.js';
import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { PageTitle } from './page-title.js';
import { PUBLIC_PATHS } from './public-paths.js';
import './landing.css';

export function PublicCatalogPage() {
  useDocumentTitle('Courses · Open Academy');

  return (
    <div className="landing flex min-h-screen flex-col bg-(--landing-bone) text-(--landing-ink) antialiased">
      <SkipLink />
      <LandingHeader />
      <main className="flex-1" id="main-content">
        <PageTitle title="Courses" description="More courses coming soon." />
        <div className="mx-auto grid max-w-[1440px] gap-5 md:grid-cols-2 px-6 py-9 sm:px-8 lg:px-20 lg:py-14">
          <Link
            to={PUBLIC_PATHS.ai}
            aria-labelledby="ai-academy-title"
            aria-describedby="ai-academy-description"
            className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--landing-deep)"
          >
            <Card className="bg-(--landing-ivory) text-(--landing-ink) ring-(--landing-border) transition-colors group-hover:bg-(--landing-shell)">
              <CardContent className="flex items-center justify-between gap-4 sm:px-8 sm:py-7">
                <div>
                  <CardTitle
                    id="ai-academy-title"
                    className="text-3xl leading-tight tracking-tight"
                  >
                    AI Academy
                  </CardTitle>
                  <p id="ai-academy-description" className="mt-1 text-base text-(--landing-muted)">
                    Six courses in artificial intelligence.
                  </p>
                </div>
                <ChevronRight
                  className="size-5 shrink-0 text-(--landing-muted)"
                  aria-hidden="true"
                />
              </CardContent>
            </Card>
          </Link>
          <Link
            to={PUBLIC_PATHS.docs}
            hash="build"
            className="flex min-h-24 items-center justify-between gap-4 rounded-xl border-2 border-dashed border-(--landing-border) px-6 py-5 font-heading text-2xl text-(--landing-deep) hover:bg-(--landing-shell) focus-visible:outline-2 focus-visible:outline-offset-4 sm:px-8"
          >
            Build your own course <ChevronRight aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}

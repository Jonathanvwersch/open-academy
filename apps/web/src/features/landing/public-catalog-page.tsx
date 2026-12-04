import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import { Card, CardContent, CardTitle } from '@/components/ui/card.js';
import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { PUBLIC_PATHS } from './public-paths.js';
import './landing.css';

export function PublicCatalogPage() {
  useDocumentTitle('Courses · Open Academy');

  return (
    <div className="landing flex min-h-screen flex-col bg-(--landing-bone) text-(--landing-ink) antialiased">
      <SkipLink />
      <LandingHeader />
      <main className="flex-1" id="main-content">
        <div className="bg-(--landing-deep) text-(--landing-bone)">
          <div className="mx-auto max-w-[1440px] px-6 pt-8 pb-12 sm:px-8 lg:px-20 lg:pt-12 lg:pb-16">
            <h1 className="font-heading text-5xl leading-none tracking-tight lg:text-7xl">
              Courses
            </h1>
          </div>
        </div>
        <div className="mx-auto max-w-[1440px] px-6 py-9 sm:px-8 lg:px-20 lg:py-14">
          <Link
            to={PUBLIC_PATHS.ai}
            aria-labelledby="ai-academy-title"
            aria-describedby="ai-academy-description"
            className="group block max-w-xl rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--landing-deep)"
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
                    Learn AI from the ground up.
                  </p>
                </div>
                <ChevronRight
                  className="size-5 shrink-0 text-(--landing-muted)"
                  aria-hidden="true"
                />
              </CardContent>
            </Card>
          </Link>
          <p className="mt-6 text-base text-(--landing-muted)">More courses coming soon.</p>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}

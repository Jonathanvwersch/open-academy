import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { PageTitle } from './page-title.js';
import './landing.css';

export function PrivacyPage() {
  useDocumentTitle('Privacy · Open Academy', '/privacy-policy');
  return (
    <div className="landing min-h-svh bg-(--landing-bone) text-(--landing-ink)">
      <SkipLink />
      <LandingHeader />
      <main id="main-content">
        <PageTitle title="Privacy" />
        <div className="mx-auto max-w-4xl px-6 pb-12 pt-2 sm:px-10 sm:pb-20">
          <article className="max-w-[66ch] text-lg leading-relaxed [&_h2]:mt-10 [&_h2]:font-heading [&_h2]:text-3xl [&_p]:mt-4">
            <h2>Your study record</h2>
            <p>
              Open Academy stores your answers, quiz results, review dates, notes, and study
              settings so you can pick up where you left off. These records live on the server that
              runs the Academy site you use.
            </p>
            <p>
              As a guest, your browser remembers which study record is yours. Clearing browser data
              or switching devices can cut off your access. If you sign in with Google, Open Academy
              stores your Google account identifier and display name so you can return to your saved
              account.
            </p>
            <h2>When you connect an AI app</h2>
            <p>
              An AI app can read public lessons without access to your study record. Open Academy
              receives the lesson IDs, searches, or other tool inputs it sends. The server uses IP
              addresses to limit requests.
            </p>
            <p>
              If you approve a study connection, that app can read progress across your courses,
              submit answers, start quizzes, change study settings, and save private lessons and
              notes. Connected apps share your saved tutoring preferences, feedback on teaching
              approaches, and notes about where to resume. Your AI provider handles your
              conversation under its own privacy policy.
            </p>
            <p>
              An app connected to a signed-in account can read, edit and export your course drafts.
              Publishing requires your approval in Open Academy. Anyone with the link can read a
              published version.
            </p>
            <h2>Your controls</h2>
            <p>
              Open <strong>Settings → Learner memory</strong> to review your teaching preferences or
              clear learner memory. You can ask a connected AI app to show or forget individual
              study notes. Clearing learner memory preserves your course progress.
            </p>
            <p>
              In the learner app, open <strong>Settings → Use your own AI</strong> and choose{' '}
              <strong>Disconnect</strong> to end an app’s access. Your study record stays in Open
              Academy. A connection also expires after 90 days without renewal. Disconnecting leaves
              previously published courses and information already shared with your AI provider in
              place.
            </p>
            <p>
              Saved accounts keep their study records. Guest records are eligible for expiry after
              their last study connection ends, according to the site’s retention settings.
            </p>
            <h2>Retention and deletion</h2>
            <p>
              Open Academy keeps account and study data while your account remains active, or until
              deletion is requested.
            </p>
            <p>
              On the hosted Open Academy service at openacademy.dev, request deletion of your
              account and study data by emailing{' '}
              <a href="mailto:team@openacademy.dev">team@openacademy.dev</a>. On a self-hosted Open
              Academy site, contact the operator of the Open Academy site where you study. That
              operator keeps the records in their own database.
            </p>
            <h2>Contact</h2>
            <p>
              For privacy questions about the hosted Open Academy service at openacademy.dev, email{' '}
              <a href="mailto:team@openacademy.dev">team@openacademy.dev</a>. For privacy or
              deletion requests on a self-hosted site, contact the operator of the Open Academy site
              where you study.
            </p>
          </article>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}

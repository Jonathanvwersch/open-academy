import { Link } from '@tanstack/react-router';
import { Copy, Plug } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button.js';
import { signInUrl } from '@/lib/site-origins.js';
import claudeIcon from './assets/ai-apps/claude.svg';
import claudeCodeIcon from './assets/ai-apps/claude-code.svg';
import codexIcon from './assets/ai-apps/codex.svg';
import cursorIcon from './assets/ai-apps/cursor.svg';
import geminiIcon from './assets/ai-apps/gemini.svg';
import grokIcon from './assets/ai-apps/grok.svg';
import instinctIcon from './assets/ai-apps/instinct.svg';
import openAiIcon from './assets/ai-apps/openai.svg';
import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import { cursorInstallUrl, hostedStudyUrl } from './mcp-install.js';
import { PageTitle } from './page-title.js';
import { PUBLIC_PATHS } from './public-paths.js';
import { siteOrigin } from './site-meta.js';
import './landing.css';

const instinctMessage = `Connect to Open Academy's MCP server at ${hostedStudyUrl} and send me the sign-in link`;
const geminiCommand = `gemini mcp add --transport http open-academy ${hostedStudyUrl}`;
const claudeDirectoryUrl = 'https://claude.ai/directory/connectors/open-academy';

const appSetup: ReadonlyArray<{
  name: string;
  settings: string;
  icon?: string;
  command?: string;
  commandUrl?: boolean;
  install?: 'cursor' | 'claude';
  pasteLink?: boolean;
  followUp?: string;
  approve?: string | false;
}> = [
  { name: 'ChatGPT', icon: openAiIcon, settings: 'Open Plugins → Add custom MCP server.' },
  {
    name: 'Claude',
    icon: claudeIcon,
    settings: 'Open Open Academy in the Claude Connectors Directory and choose Connect.',
    install: 'claude',
    pasteLink: false,
    followUp:
      'Prefer manual setup? Open Settings → Connectors → Add custom connector and paste the connection link.',
  },
  {
    name: 'Grok Bot',
    icon: grokIcon,
    settings:
      'In Grok Bot desktop, open Connect apps → Add a custom connector and choose Remote HTTPS.',
    followUp: 'Choose Add plugin, then Authenticate.',
  },
  {
    name: 'Instinct',
    icon: instinctIcon,
    settings: 'Open Connected Apps at app.instinct.com and add the server URL.',
    followUp: `Or text Instinct "${instinctMessage}".`,
    pasteLink: false,
    approve: 'Sign in and approve access.',
  },
  {
    name: 'Gemini',
    icon: geminiIcon,
    settings: 'Run this command in Gemini CLI.',
    command: geminiCommand,
    commandUrl: false,
    followUp: 'Complete browser sign-in when prompted.',
    approve: false,
  },
  {
    name: 'Cursor',
    icon: cursorIcon,
    settings: 'Choose Add to Cursor.',
    install: 'cursor',
  },
  {
    name: 'Claude Code',
    icon: claudeCodeIcon,
    settings: 'Run this command in your terminal.',
    command: 'claude mcp add --transport http open-academy',
    followUp: 'In Claude Code, run /mcp and choose Open Academy to sign in.',
  },
  {
    name: 'Codex',
    icon: codexIcon,
    settings: 'Run this command in your terminal.',
    command: 'codex mcp add open-academy --url',
  },
  {
    name: 'Another app',
    settings: 'Open your app’s integration settings and add a remote MCP server.',
  },
];

export function DocsIndex() {
  useDocumentTitle('Study in AI Chat · Open Academy', '/docs');
  return (
    <div className="landing min-h-svh bg-(--landing-bone) text-(--landing-ink)">
      <SkipLink />
      <LandingHeader />
      <main id="main-content">
        <div className="max-sm:[&_h1]:text-4xl">
          <PageTitle
            title="Learn with Open Academy right from your AI chat."
            description="Take a course, practice flashcards or build a course on a subject you want to learn."
          />
        </div>
        <div className="mx-auto max-w-[1440px] px-6 py-12 sm:px-8 lg:px-20 lg:py-16">
          <div className="grid gap-5 md:grid-cols-2 lg:gap-7">
            <section
              id="build"
              aria-labelledby="build-heading"
              className="rounded-2xl border border-(--landing-border) bg-(--landing-ivory) p-6 sm:p-8"
            >
              <h2 id="build-heading" className="font-heading text-3xl tracking-tight sm:text-4xl">
                Build your own course
              </h2>
              <p className="mt-3 max-w-[48ch] text-lg text-(--landing-muted)">
                Start with a subject, a textbook, or your notes. Your AI asks what you already know
                and what you want to learn, then helps you plan a course.
              </p>
            </section>
            <section
              id="study"
              aria-labelledby="study-heading"
              className="rounded-2xl border border-(--landing-border) bg-(--landing-ivory) p-6 sm:p-8"
            >
              <h2 id="study-heading" className="font-heading text-3xl tracking-tight sm:text-4xl">
                Study a prebuilt course
              </h2>
              <p className="mt-3 max-w-[48ch] text-lg text-(--landing-muted)">
                AI Academy is a free set of six courses in artificial intelligence. Study in chat
                and pick up where you left off.
              </p>
              <Link
                to={PUBLIC_PATHS.ai}
                className="mt-4 inline-block font-semibold underline underline-offset-4"
              >
                Explore AI Academy
              </Link>
            </section>
          </div>
          <ConnectionSetup />
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}

export function ConnectionSetup({
  spaced = true,
  initialApp,
}: {
  spaced?: boolean;
  initialApp?: string;
}) {
  const [selected, setSelected] = useState(initialApp);
  const origin = typeof window === 'undefined' ? siteOrigin : window.location.origin;
  const endpoint = new URL(signInUrl('/api/mcp/study'), origin);
  const setup = appSetup.find((entry) => entry.name === selected);
  const app: (typeof appSetup)[number] | undefined =
    setup?.install === 'claude' && endpoint.hostname !== 'app.openacademy.dev'
      ? { name: setup.name, settings: 'Open Settings → Connectors → Add custom connector.' }
      : setup;
  const command = app?.command
    ? app.commandUrl === false
      ? app.command
      : `${app.command} ${endpoint.href}`
    : undefined;
  const pasteLink = Boolean(app && app.pasteLink !== false && !command && !app.install);
  const approve =
    app?.approve === false
      ? undefined
      : (app?.approve ?? 'Approve the connection when Open Academy opens.');

  return (
    <section
      id="connect"
      aria-labelledby="connect-heading"
      className={
        spaced ? 'mt-12 scroll-mt-24 sm:mt-16 lg:scroll-mt-32' : 'scroll-mt-24 lg:scroll-mt-32'
      }
    >
      <h2 id="connect-heading" className="font-heading text-3xl tracking-tight sm:text-4xl">
        To start, connect your AI
      </h2>
      <p className="mt-3 text-lg text-(--landing-muted)">Which app do you use?</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {appSetup.map((choice) => (
          <Button
            key={choice.name}
            type="button"
            variant={selected === choice.name ? 'default' : 'outline'}
            aria-label={choice.name === 'Another app' ? choice.name : `Set up in ${choice.name}`}
            aria-pressed={selected === choice.name}
            className="h-11 rounded-full px-5"
            onClick={() => setSelected(choice.name)}
          >
            {choice.icon ? (
              <span className="grid size-6 place-items-center rounded-full bg-white">
                <img className="size-4" src={choice.icon} alt="" />
              </span>
            ) : (
              <Plug aria-hidden="true" />
            )}
            {choice.name}
          </Button>
        ))}
      </div>
      {app && (
        <div
          key={app.name}
          className="mt-6 max-w-xl rounded-2xl border border-(--landing-border) bg-(--landing-ivory) p-6"
        >
          <ol className="list-decimal space-y-3 pl-5 leading-relaxed">
            <li>{app.settings}</li>
            {pasteLink && <li>Name it Open Academy and paste the connection link.</li>}
            {app.followUp && <li>{app.followUp}</li>}
            {approve && <li>{approve}</li>}
            <li>Ask your AI to help you build or study a course with Open Academy.</li>
          </ol>
          {command && (
            <pre className="mt-4 overflow-x-auto rounded-lg bg-(--landing-bone) p-3 text-sm">
              <code>{command}</code>
            </pre>
          )}
          <div className="mt-4">
            {app.install === 'cursor' ? (
              <Button asChild className="h-11 min-w-48 rounded-full px-5">
                <a
                  href={cursorInstallUrl(hostedStudyUrl)}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Add to Cursor
                </a>
              </Button>
            ) : app.install === 'claude' ? (
              <div className="flex flex-wrap gap-3">
                <Button asChild className="h-11 min-w-48 rounded-full px-5">
                  <a href={claudeDirectoryUrl} rel="noopener noreferrer" target="_blank">
                    Add to Claude
                  </a>
                </Button>
                <CopyControl label="Copy connection link" value={endpoint.href} />
              </div>
            ) : (
              <CopyControl
                label={command ? 'Copy command' : 'Copy connection link'}
                value={command ?? endpoint.href}
              />
            )}
          </div>
          <details className="mt-4 text-sm text-(--landing-muted)">
            <summary className="w-fit cursor-pointer underline underline-offset-4">
              Connection details
            </summary>
            <label className="mt-3 block">
              Server URL
              <input
                className="mt-1 block h-11 w-full rounded-lg border border-(--landing-border) bg-(--landing-bone) px-3 font-mono text-sm"
                value={endpoint.href}
                readOnly
                onFocus={(event) => event.target.select()}
              />
            </label>
            <p className="mt-3">Choose OAuth if your app asks for an authentication method.</p>
          </details>
          {['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname) && (
            <p className="mt-4 text-sm text-(--landing-muted)">
              The preview link works with local clients. Hosted apps need the published site.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function CopyControl({ label, value }: { label: string; value: string }) {
  const [status, setStatus] = useState<'ready' | 'copied' | 'manual'>('ready');

  return (
    <div>
      <Button
        type="button"
        variant="default"
        className="h-11 min-w-48 rounded-full px-5"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setStatus('copied');
          } catch {
            setStatus('manual');
          }
        }}
      >
        <Copy aria-hidden="true" />
        {status === 'copied' ? 'Copied' : label}
      </Button>
      <span role="status" className="sr-only">
        {status === 'copied' ? 'Copied to clipboard' : ''}
      </span>
      {status === 'manual' && (
        <textarea
          aria-label={label}
          className="mt-2 block min-h-28 w-full rounded-lg border border-(--landing-border) p-3"
          readOnly
          value={value}
          onFocus={(event) => event.target.select()}
        />
      )}
    </div>
  );
}

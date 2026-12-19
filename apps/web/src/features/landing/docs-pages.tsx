import { starterPrompts } from '@academy/shared/starter-prompts';
import { Link } from '@tanstack/react-router';
import { Copy, Plug } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button.js';
import { signInUrl } from '@/lib/site-origins.js';
import claudeIcon from './assets/ai-apps/claude.svg';
import claudeCodeIcon from './assets/ai-apps/claude-code.svg';
import codexIcon from './assets/ai-apps/codex.svg';
import grokIcon from './assets/ai-apps/grok.svg';
import openAiIcon from './assets/ai-apps/openai.svg';
import vscodeIcon from './assets/ai-apps/vscode.svg';
import { LandingFooter, LandingHeader, SkipLink, useDocumentTitle } from './landing-chrome.js';
import {
  cursorInstallUrl,
  tutorSkillInstallCommand,
  tutorSkillPath,
  tutorSkillUrl,
  vscodeInstallUrl,
} from './mcp-install.js';
import { PageTitle } from './page-title.js';
import { PUBLIC_PATHS } from './public-paths.js';
import { siteOrigin } from './site-meta.js';
import './landing.css';

const appSetup: ReadonlyArray<{ name: string; settings: string; icon?: string; command?: string }> =
  [
    { name: 'ChatGPT', icon: openAiIcon, settings: 'Open Plugins → Add custom MCP server.' },
    {
      name: 'Claude',
      icon: claudeIcon,
      settings: 'Open Settings → Connectors → Add custom connector.',
    },
    {
      name: 'Grok Bot',
      icon: grokIcon,
      settings:
        'In Grok Bot desktop, open Connect apps → Add a custom connector and choose Remote HTTPS.',
    },
    {
      name: 'VS Code',
      icon: vscodeIcon,
      settings: 'In the Command Palette, choose Add Server for MCP, then HTTP.',
    },
    {
      name: 'Claude Code',
      icon: claudeCodeIcon,
      settings: 'Run this command in your terminal.',
      command: 'claude mcp add --transport http open-academy',
    },
    {
      name: 'Codex CLI',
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
            description="Build a course on a subject you want to learn or take a course from our library."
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

export function ConnectionSetup({ spaced = true }: { spaced?: boolean }) {
  const [app, setApp] = useState<(typeof appSetup)[number]>();
  const origin = typeof window === 'undefined' ? siteOrigin : window.location.origin;
  const endpoint = new URL(signInUrl('/api/mcp/study'), origin);
  const command = app?.command ? `${app.command} ${endpoint.href}` : undefined;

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
        <Button asChild variant="outline" className="h-11 rounded-full px-5">
          <a href={cursorInstallUrl(endpoint.href)}>Add to Cursor</a>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-5">
          <a href={vscodeInstallUrl(endpoint.href)}>Install in VS Code</a>
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {appSetup.map((choice) => (
          <Button
            key={choice.name}
            type="button"
            variant={app === choice ? 'default' : 'outline'}
            aria-label={choice.name === 'Another app' ? choice.name : `Set up in ${choice.name}`}
            aria-pressed={app === choice}
            className="h-11 rounded-full px-5"
            onClick={() => setApp(choice)}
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
            {!command && <li>Name it Open Academy and paste the connection link.</li>}
            {app.name === 'Claude Code' && (
              <li>In Claude Code, run /mcp and choose Open Academy to sign in.</li>
            )}
            {app.name === 'Grok Bot' && <li>Choose Add plugin, then Authenticate.</li>}
            <li>Approve the connection when Open Academy opens.</li>
            <li>Ask your AI to help you build or study a course with Open Academy.</li>
          </ol>
          {command && (
            <pre className="mt-4 overflow-x-auto rounded-lg bg-(--landing-bone) p-3 text-sm">
              <code>{command}</code>
            </pre>
          )}
          <div className="mt-4">
            <CopyControl
              label={command ? 'Copy command' : 'Copy connection link'}
              value={command ?? endpoint.href}
            />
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
      <div className="mt-6 max-w-xl rounded-2xl border border-(--landing-border) bg-(--landing-ivory) p-6">
        <h3 className="font-heading text-xl">Try one of these once you are connected</h3>
        <ul className="mt-3 space-y-3">
          {starterPrompts.map((prompt) => (
            <li key={prompt} className="flex flex-wrap items-center gap-3">
              <code className="rounded-lg bg-(--landing-bone) px-3 py-2 text-sm">{prompt}</code>
              <CopyControl label="Copy prompt" value={prompt} />
            </li>
          ))}
        </ul>
      </div>
      <TutorSkillInstall origin={origin} />
    </section>
  );
}

function TutorSkillInstall({ origin }: { origin: string }) {
  const skillUrl = tutorSkillUrl(origin);
  const installs = [
    {
      name: 'Claude Code',
      command: tutorSkillInstallCommand('~/.claude/skills', skillUrl),
    },
    {
      name: 'Cursor',
      command: tutorSkillInstallCommand('~/.cursor/skills', skillUrl),
    },
  ] as const;

  return (
    <div className="mt-6 max-w-xl rounded-2xl border border-(--landing-border) bg-(--landing-ivory) p-6">
      <h3 className="font-heading text-xl">Drop in the tutor skill</h3>
      <p className="mt-3 leading-relaxed text-(--landing-muted)">
        If you use Claude Code or Cursor, add this skill after you connect. It starts when you say
        teach me, quiz me, drill me, help me master, study my notes, or resume from. Your skill map
        stays saved in Open Academy, so a socratic-tutor save state only needs to be pasted once.
      </p>
      <div className="mt-5 space-y-5">
        {installs.map((install) => (
          <div key={install.name}>
            <p className="font-semibold">For {install.name}</p>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-(--landing-bone) p-3 text-sm">
              <code>{install.command}</code>
            </pre>
            <div className="mt-3">
              <CopyControl label={`Copy ${install.name} install`} value={install.command} />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-(--landing-muted)">
        For a Cursor project, use .cursor/skills instead of ~/.cursor/skills. You can also{' '}
        <a className="underline underline-offset-4" href={tutorSkillPath}>
          open the skill file.
        </a>
      </p>
    </div>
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

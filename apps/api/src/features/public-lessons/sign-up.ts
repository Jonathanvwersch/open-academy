import { cursorInstallUrl, vscodeInstallUrl } from '@academy/shared/mcp-install';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { publishingGuidance } from '../mcp-publishing.js';
import { read as annotations } from '../mcp-tool-annotations.js';
import { studyPath } from './authorization.js';

const signUpOutput = z.object({
  signedIn: z.boolean().optional(),
  studyUrl: z.url().optional(),
  cursorInstallUrl: z.url().optional(),
  vscodeInstallUrl: z.url().optional(),
  signUpUrl: z.url().optional(),
  instructions: z.string(),
});

function accountSignUpUrl(origin: string) {
  return new URL('/login', origin).href;
}

function studyLinks(origin: string) {
  const studyUrl = new URL(studyPath, origin).href;
  return {
    studyUrl,
    cursorInstallUrl: cursorInstallUrl(studyUrl),
    vscodeInstallUrl: vscodeInstallUrl(studyUrl),
    signUpUrl: accountSignUpUrl(origin),
  };
}

const publicInstructions = [
  'Connecting the study server opens a browser page.',
  'Sign in with Google there to create an account immediately, or connect as a guest to try saving right away.',
  'For public decks, sign in from the browser that holds your guest cookie. If your client does not keep cookies, connect as a guest before starting a deck.',
  'Use the install links to add the study server in Cursor or VS Code, or open the sign-up page directly.',
].join(' ');

const guestInstructions = [
  'You are connected as a guest.',
  'You can save private lessons and course drafts on this guest profile.',
  publishingGuidance,
  'Open the sign-up link and sign in with Google to create an account or open one you already have.',
  'Sign in from the same browser to keep deck progress across devices. A first sign-in keeps this guest profile, including saved drafts and study progress.',
  'Then reconnect this app so it uses your account.',
].join(' ');

const signedInInstructions =
  'You are already signed in with Google. Your progress is saved to your account.';

function result(data: z.infer<typeof signUpOutput>) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data) }],
    structuredContent: data,
  };
}

export function registerSignUpTool(
  server: McpServer,
  {
    origin,
    account,
    signedIn,
    security,
  }: {
    origin?: string;
    account: boolean;
    signedIn: boolean;
    security: { securitySchemes: { type: string; scopes?: string[] }[] };
  },
) {
  server.registerTool(
    'sign_up',
    {
      title: account ? 'Sign up or confirm your account' : 'Sign up to save progress',
      description:
        (account
          ? 'Use when checking Google sign-in or connecting an account. Returns sign-in status and instructions. Do not use when resuming study. Use get_study_progress. Guests get a browser link to sign in or create an account. A first sign-in keeps guest progress and drafts. Ask the learner to reconnect afterward. This call alone leaves the account unchanged.'
          : 'Returns the study connection, Cursor and VS Code install links and web sign-up page. Use when the learner wants to save progress, resume later or create a course. Do not use when browsing public lessons. Use list_lessons. The learner can connect as a guest or sign in through the browser.') +
        ' ' +
        publishingGuidance,
      inputSchema: z.strictObject({}),
      outputSchema: signUpOutput,
      annotations,
      _meta: security,
    },
    async () => {
      if (!origin)
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: 'The study connection is not configured on this server.',
            },
          ],
        };
      if (account && signedIn)
        return result({ signedIn: true, instructions: signedInInstructions });
      if (account)
        return result({
          signedIn: false,
          signUpUrl: accountSignUpUrl(origin),
          instructions: guestInstructions,
        });
      return result({ ...studyLinks(origin), instructions: publicInstructions });
    },
  );
}

import { cursorInstallUrl, vscodeInstallUrl } from '@academy/shared/mcp-install';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { studyPath } from './authorization.js';

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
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
  'Guest progress stays in that browser until you create an account.',
  'Use the install links to add the study server in Cursor or VS Code, or open the sign-up page directly.',
].join(' ');

const guestInstructions = [
  'You are connected as a guest.',
  'You can save private lessons and course drafts on this guest profile.',
  'Publishing a course needs a signed-in account.',
  'Open the sign-up link and sign in with Google to create an account or open one you already have.',
  'A first sign-in keeps this guest profile, including saved drafts and study progress.',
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
      description: account
        ? 'Confirm this connection already belongs to a Google account, or return the link a guest needs to create one. Guests can save course drafts. A first sign-in keeps those drafts. After a guest signs in, they must reconnect this app so it uses their account.'
        : 'Return the study connection, one-click Cursor and VS Code install links, and the web sign-up page. Call this when the learner asks to save progress, resume later, or create a course. No sign-in is required.',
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

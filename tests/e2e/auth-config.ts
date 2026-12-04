import { test as base, type Page } from '@playwright/test';
import { startAccountTestServer } from '../../apps/api/tests/auth/browser-server.js';

type Server = Awaited<ReturnType<typeof startAccountTestServer>>;

export async function installTestGoogle(page: Page, server: Server, subject: string) {
  await page.exposeFunction('academyGoogleTestToken', (nonce: string) =>
    server.token(nonce, subject),
  );
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `let settings;
      window.google = {accounts:{id:{
        initialize(options) { settings = options; },
        renderButton(parent, options) {
          const button = document.createElement('button');
          button.textContent = options.text === 'signin_with' ? 'Sign in with Google' : 'Continue with Google';
          button.onclick = async () => {
            options.click_listener?.();
            settings.callback({credential: await window.academyGoogleTestToken(settings.nonce)});
          };
          parent.append(button);
        }
      }}};`,
    }),
  );
}

export const test = base.extend<{ demoAccounts: boolean; accounts: Server; googleSubject: string }>(
  {
    demoAccounts: [false, { option: true }],
    accounts: async ({ demoAccounts }, use) => {
      const server = await startAccountTestServer(demoAccounts);
      try {
        await use(server);
      } finally {
        await server.close();
      }
    },
    googleSubject: async ({ accounts }, use) => use(accounts.subject),
    baseURL: async ({ accounts }, use) => use(accounts.origin),
    page: async ({ page, accounts, googleSubject }, use) => {
      await installTestGoogle(page, accounts, googleSubject);
      await use(page);
    },
  },
);

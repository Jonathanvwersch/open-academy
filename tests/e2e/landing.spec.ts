import { mkdirSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { test } from './auth-config.js';
import { screenshot } from './diagnostic-screenshot.js';

test.use({ storageState: { cookies: [], origins: [] } });
const aiHeading = 'Learn AI from the ground up.';
const screenshotDir = 'test-results/screenshots/screenshots/landing';
mkdirSync(screenshotDir, { recursive: true });

function horizontalOverflow(page: Page) {
  return page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.body;
    return scrollWidth - clientWidth;
  });
}

test.beforeEach(async ({ page }) => {
  await page.route('https://api.github.com/repos/Jonathanvwersch/open-academy', async (route) => {
    await route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { stargazers_count: 1234 },
    });
  });
});

test('AI setup shows both options and uses one shared connection picker', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const footer = page.getByRole('navigation', { name: 'Footer' });
  await expect(footer.getByRole('link')).toHaveCount(4);
  for (const [name, href] of [
    ['Courses', '/courses'],
    ['Privacy', '/privacy-policy'],
    ['GitHub', 'https://github.com/Jonathanvwersch/open-academy'],
    ['Glama', 'https://glama.ai/mcp/connectors/io.github.Jonathanvwersch/open-academy'],
  ] as const) {
    await expect(footer.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
  }
  await expect(footer.getByRole('link', { name: 'Study in AI Chat' })).toHaveCount(0);
  await page.goto('/docs');
  await expect(page).toHaveURL('/docs');
  const builder = page.getByRole('region', { name: 'Build your own course' });
  const study = page.getByRole('region', { name: 'Study a prebuilt course' });
  await expect(builder).toBeVisible();
  const index = await page.request.get('/llms.txt');
  await expect(page.getByRole('link', { name: 'llms.txt' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Drop in the tutor skill' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'To start, connect your AI' })).toHaveCount(1);
  await expect(page.getByText('Server URL', { exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Set up in Claude', exact: true }).click();
  await expect(page.getByText('Open Settings → Connectors', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Copy connection link' }).click();
  await page.getByText('Connection details', { exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Server URL' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/api/mcp/study');
  await expect(page.getByRole('button', { name: 'Set up in Cursor' })).toBeVisible();
  const grok = page.getByRole('button', { name: 'Set up in Grok Bot' });
  await expect(grok.locator('img')).toHaveJSProperty('complete', true);
  await grok.click();
  await expect(page.getByText('In Grok Bot desktop', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Copy connection link' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/api/mcp/study');
  expect(await index.text()).toContain('/docs/first-course.md');
  await page.goto('/ai');
  await page
    .getByRole('region', { name: aiHeading })
    .getByRole('link', { name: 'Study in AI Chat' })
    .click();
  await expect(page).toHaveURL('/docs#study');
  await expect(study.getByText('a free set of six courses', { exact: false })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
});

test('signed-out visitors can find AI Academy from the Open Academy homepage', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');

  await expect(page).toHaveURL('/');
  await expect(
    page.getByRole('heading', { name: 'Remember what your AI teaches you', level: 1 }),
  ).toBeVisible();
  const hero = page.getByRole('region', { name: 'Remember what your AI teaches you' });
  await expect(hero.locator('h1 + p')).toHaveText(
    "Connect Open Academy to your AI for lessons and flashcards, or make your own course. We'll track your progress and schedule reviews so you don't forget.",
  );
  await expect(
    hero.getByText('Free and open source. Start as a guest without signing up.', { exact: true }),
  ).toBeVisible();
  await expect(hero.getByRole('link', { name: 'Connect your AI' })).toHaveAttribute(
    'href',
    '/#connect',
  );
  const mainNav = page.getByRole('navigation', { name: 'Main' });
  await expect(mainNav.getByRole('link', { name: 'How it works' })).toHaveAttribute(
    'href',
    '/#how-it-works',
  );
  await expect(mainNav.getByRole('link', { name: 'Courses and flashcards' })).toHaveAttribute(
    'href',
    '/#how-learning-works',
  );
  await expect(mainNav.getByRole('link')).toHaveCount(2);
  const headerConnect = page.getByRole('banner').getByRole('link', { name: 'Connect your AI' });
  await expect(headerConnect).toHaveAttribute('href', '/#connect');
  await expect(headerConnect).toBeInViewport();
  await expect(hero.getByRole('link')).toHaveCount(1);
  const catalog = page
    .locator('#how-learning-works')
    .getByRole('link', { name: 'Browse our catalog' });
  await expect(catalog).toHaveAttribute('href', '/courses');
  await expect(hero.getByRole('link', { name: 'Add to Cursor' })).toHaveCount(0);
  await expect(hero.getByRole('link', { name: 'Build your own course' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Example lessons' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Courses and flashcards' })).toBeVisible();
  await expect(page.locator('#how-it-works h3')).toHaveText([
    'Connect your AI',
    'Start learning',
    'Come back for reviews',
  ]);
  await expect(page.locator('#how-learning-works h3')).toHaveText([
    'Ready-made courses',
    'Language flashcards',
    'Your own courses and decks',
  ]);
  await expect(page.getByRole('heading', { name: 'To start, connect your AI' })).toBeVisible();
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'Star on GitHub, 1,234 stars' }),
  ).toHaveAttribute('href', 'https://github.com/Jonathanvwersch/open-academy');
  await expect(mainNav.getByRole('link', { name: 'About' })).toHaveCount(0);
  await expect(mainNav.getByRole('link', { name: 'Courses', exact: true })).toHaveCount(0);
  await screenshot(page, {
    path: `${screenshotDir}/open-academy-desktop.png`,
    fullPage: true,
  });
  await catalog.click();
  await expect(page).toHaveURL('/courses');
  await page.getByRole('link', { name: 'AI Academy', exact: true }).click();
  await expect(page).toHaveTitle('AI Academy · Open Academy');
  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await expect(page.locator('[data-slot="sidebar-wrapper"]')).toHaveCount(0);
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0);
  await expect(mainNav.getByRole('link', { name: 'Courses', exact: true })).toHaveCount(0);
  await expect(mainNav.getByRole('link', { name: 'About' })).toHaveCount(0);

  const signInLinks = page.getByRole('link', { name: 'Sign in', exact: true });
  await expect(signInLinks).toHaveCount(3);
  for (let index = 0; index < 3; index += 1) {
    await expect(signInLinks.nth(index)).toHaveAttribute('href', '/login');
  }
  await screenshot(page, {
    path: `${screenshotDir}/landing-desktop.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 800, height: 1000 });
  await page.goto('/ai');
  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await screenshot(page, {
    path: `${screenshotDir}/landing-tablet.png`,
    fullPage: true,
  });
});

test('signed-out visitors can navigate to the public courses and how it works pages', async ({
  page,
}) => {
  await page.route('https://api.github.com/repos/Jonathanvwersch/open-academy', async (route) => {
    await route.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');

  const mainNav = page.getByRole('navigation', { name: 'Main' });
  await expect(
    page.getByRole('banner').getByRole('link', { name: 'Star on GitHub', exact: true }),
  ).toBeVisible();
  await expect(mainNav.getByRole('link', { name: 'Courses', exact: true })).toHaveCount(0);
  await expect(mainNav.getByRole('link', { name: 'About' })).toHaveCount(0);
  await page.goto('/catalog');
  await expect(page).toHaveURL('/courses');
  await expect(page.getByRole('heading', { name: 'Courses', level: 1 })).toBeVisible();
  await expect(page.getByText('More courses coming soon.')).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'AI Academy', exact: true }),
  ).toHaveAccessibleDescription('Six courses in artificial intelligence.');
  await expect(page).toHaveTitle('Courses · Open Academy');
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0);
  await expect(mainNav.getByRole('link', { name: 'Courses', exact: true })).toHaveCount(0);
  await screenshot(page, { path: `${screenshotDir}/catalog-desktop.png` });
  await page.goto('/about');
  await expect(page).toHaveURL('/');
  await expect(
    page.getByRole('heading', { name: 'Remember what your AI teaches you', level: 1 }),
  ).toBeVisible();
  await page.goto('/docs/local');
  await expect(page).toHaveURL('/docs#build');
  await expect(
    page.getByRole('heading', { name: 'Build your own course', level: 2 }),
  ).toBeVisible();
  await page.goto('/ai');
  await page.getByRole('main').getByRole('link', { name: 'How learning works' }).click();
  await expect(page).toHaveURL('/#how-learning-works');
  await expect(page.getByRole('heading', { name: 'Courses and flashcards' })).toBeInViewport();
  await expect(
    page
      .getByRole('navigation', { name: 'Footer' })
      .getByRole('link', { name: 'Courses and flashcards' }),
  ).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Footer' })
    .getByRole('link', { name: 'Courses', exact: true })
    .click();
  await expect(page).toHaveURL('/courses');

  await page.goto('/courses/');
  await expect(page.getByRole('heading', { name: 'Courses', level: 1 })).toBeVisible();
  await page.goto('/how-it-works/');
  await expect(page).toHaveURL('/#how-it-works');
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeInViewport();
});

test('signed-out visitors are redirected from course detail pages', async ({ page }) => {
  await page.goto('/courses/maths-for-ml');
  await expect(page).toHaveURL(/\/login\?redirect=%2Fcourses%2Fmaths-for-ml$/);
});

test('passwordless visitors can start learning from AI Academy', async ({ page }) => {
  await page.route('**/api/auth/me', async (route) => {
    await route.fulfill({
      json: { authenticated: false, authRequired: false, demo: null },
    });
  });
  await page.goto('/ai');
  await expect(page.getByRole('heading', { name: aiHeading })).toBeVisible();

  const startLearningLinks = page.getByRole('link', { name: 'Start learning', exact: true });
  await expect(startLearningLinks).toHaveCount(2);
  for (let index = 0; index < 2; index += 1) {
    await expect(startLearningLinks.nth(index)).toHaveAttribute('href', '/');
  }
});

test.describe('guest demo', () => {
  test.use({ demoAccounts: true });

  test('learners can copy a working MCP address without opening a paid chat', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.route('**/api/mcp/connections', (route) =>
      route.fulfill({ json: [{ id: 'test-connection', name: 'Grok Bot' }] }),
    );
    await page.addInitScript(() => localStorage.setItem('academy.tutor.open', 'true'));
    await page.goto('/demo');
    await expect(page.getByRole('heading', { name: 'Next up' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Use your own AI' })).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: 'Tutor' })).toHaveCount(0);
    const navigationToggle = page.getByRole('button', { name: 'Open navigation' });
    if (await navigationToggle.isVisible()) await navigationToggle.click();
    await expect(
      page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name: 'Sign in', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Use your own AI' })).toBeVisible();
    const connection = page.getByRole('listitem').filter({ hasText: 'Grok Bot' });
    await expect(connection.getByRole('button', { name: /course editing/i })).toHaveCount(0);
    await expect(connection.getByRole('button', { name: 'Disconnect Grok Bot' })).toHaveAttribute(
      'data-variant',
      'destructive',
    );
    await expect(page.getByLabel('Server URL')).toHaveValue(new URL('/api/mcp', page.url()).href);
    await expect(page.getByRole('radio')).toHaveCount(0);
    await expect(
      page.getByRole('link', { name: 'Connect your AI agent to save study progress' }),
    ).toHaveAttribute('href', '/docs#study');
    const protectedResponse = await page.request.post(new URL('/api/mcp/study', page.url()).href);
    expect(protectedResponse.status()).toBe(401);
    expect(protectedResponse.headers()['www-authenticate']).toContain('oauth-protected-resource');
    await page.getByRole('button', { name: 'Copy server URL' }).click();
    const url = await page.evaluate(() => navigator.clipboard.readText());
    expect(url).toBe(new URL('/api/mcp', page.url()).href);
    const result = await page.request.post(url, {
      headers: { Accept: 'application/json, text/event-stream' },
      data: { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} },
    });
    expect(result.ok()).toBe(true);
    expect(await result.text()).toContain('read_lesson');
    await expect(page.getByRole('textbox', { name: 'Ask the tutor' })).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => horizontalOverflow(page)).toBe(0);
  });
  test('the public demo link opens Learn without starting a session', async ({ page }) => {
    let sessionsCreated = 0;
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/sessions' && request.method() === 'POST')
        sessionsCreated++;
    });
    await page.goto('/ai');
    const hero = page.getByRole('region', { name: aiHeading });
    const start = hero.getByRole('link', { name: 'Start the first lesson' });
    await expect(start).toHaveAttribute('href', '/demo');
    await expect(hero.getByText('No account needed.')).toHaveCount(0);
    await expect(hero.getByRole('link', { name: 'Sign in' })).toHaveCount(0);
    await start.click();
    await expect(page).toHaveURL('/demo');
    await expect(page.getByRole('heading', { name: 'Learn', level: 1 })).toBeVisible();
    const navigationToggle = page.getByRole('button', { name: 'Open navigation' });
    if (await navigationToggle.isVisible()) await navigationToggle.click();
    const sidebar = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(sidebar.getByRole('link', { name: 'Learn', exact: true })).toBeVisible();
    await expect(sidebar.getByText('My courses', { exact: true })).toHaveCount(0);
    await expect(sidebar.getByText('How it works', { exact: true })).toHaveCount(0);
    expect(sessionsCreated).toBe(0);
  });
});

test('a direct demo link on a private install returns to the course overview', async ({ page }) => {
  await page.goto('/ai/demo');
  await expect(page).toHaveURL('/ai');
  await expect(page.getByRole('heading', { name: aiHeading })).toBeVisible();
});

test('signed-in visitors can open AI Academy and keep the app catalogue', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await expect(page).toHaveURL('/');

  await page.goto('/courses/browse');
  await expect(page.locator('[data-sidebar="sidebar"]').first()).toBeVisible();
  await expect(page.locator('[data-page-frame] a[href^="/courses/"]').first()).toBeVisible();

  await page.goto('/ai');
  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await page.goto('/catalog');
  await expect(page).toHaveURL('/courses');
  await expect(page.locator('[data-sidebar="sidebar"]').first()).toBeVisible();
  await page.goto('/ai');
  await page.getByRole('link', { name: 'View the syllabus' }).click();
  await expect(page).toHaveURL('/ai/courses');
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(
    'Machine Learning Foundations',
  );
  await expect(
    page.getByRole('heading', { name: 'Mathematics for Machine Learning' }),
  ).toBeVisible();
  await expect(page.locator('[data-sidebar="sidebar"]')).toHaveCount(0);
  await page.getByRole('link', { name: 'AI Academy overview' }).click();
  await expect(page).toHaveURL('/ai');
});

test('the mobile landing page fits and keeps its sign-in action in view', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/ai');

  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();

  const heroSignIn = page
    .getByRole('main')
    .getByRole('link', { name: 'Sign in', exact: true })
    .first();
  await expect(heroSignIn).toBeInViewport();
  const bounds = await heroSignIn.boundingBox();
  expect(bounds).not.toBeNull();
  if (!bounds) throw new Error('Expected the hero sign-in link to have a bounding box');
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(844);
  expect(await horizontalOverflow(page)).toBe(0);

  await screenshot(page, {
    path: `${screenshotDir}/landing-mobile.png`,
    fullPage: true,
  });

  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/ai');
  await expect(page.getByRole('heading', { name: aiHeading, level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
  expect(await horizontalOverflow(page)).toBe(0);
});

test('public pages fit mobile viewports and expose their links through the menu', async ({
  page,
}) => {
  for (const width of [390, 320]) {
    const height = width === 320 ? 640 : 844;
    const pages = {
      '/': 'Remember what your AI teaches you',
      '/ai': aiHeading,
      '/catalog': 'Courses',
      '/privacy-policy': 'Privacy',
      '/docs': 'Learn with Open Academy right from your AI chat.',
      '/docs/connect': 'Learn with Open Academy right from your AI chat.',
      '/docs/build': 'Learn with Open Academy right from your AI chat.',
      '/ai/courses': 'AI Academy syllabus',
    };
    for (const [path, heading] of Object.entries(pages)) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      if (path === '/' && width === 390) {
        await expect(page.getByRole('link', { name: 'Connect your AI' })).toBeInViewport();
        await screenshot(page, {
          path: `${screenshotDir}/open-academy-mobile.png`,
          fullPage: true,
        });
      }
      if (path === '/catalog' && width === 390) {
        await expect(page.getByRole('link', { name: 'AI Academy', exact: true })).toBeInViewport();
        await screenshot(page, { path: `${screenshotDir}/catalog-mobile.png` });
      }
      const mainNav = page.getByRole('navigation', { name: 'Main' });
      const menuButton = page.getByRole('button', { name: 'Open menu' });
      await expect(mainNav).toBeHidden();
      await menuButton.click();
      const menu = page.getByRole('dialog', { name: 'Open Academy menu' });
      const closeButton = menu.getByRole('button', { name: 'Close menu' });
      await expect(closeButton).toBeFocused();
      expect(await menu.boundingBox()).toEqual({ x: 0, y: 0, width, height });
      await expect(mainNav.getByRole('link', { name: 'Courses', exact: true })).toHaveCount(0);
      await expect(mainNav.getByRole('link', { name: 'How it works' })).toBeVisible();
      await expect(mainNav.getByRole('link', { name: 'Courses and flashcards' })).toBeVisible();
      await expect(mainNav.getByRole('link').first()).toHaveText('Connect your AI');
      await expect(mainNav.getByRole('link', { name: 'About' })).toHaveCount(0);
      await expect(
        mainNav.getByRole('link', { name: 'Star on GitHub, 1,234 stars' }),
      ).toBeVisible();
      await expect(mainNav.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
        'href',
        '/login',
      );
      if (path === '/ai' && width === 390) {
        await screenshot(page, { path: `${screenshotDir}/full-screen-menu.png` });
        await closeButton.click();
        await expect(menu).toBeHidden();
        await menuButton.click();
      }
      await mainNav.getByRole('link', { name: 'How it works' }).focus();
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(mainNav).toBeHidden();
      await expect(menuButton).toBeFocused();
      expect(await horizontalOverflow(page)).toBe(0);
    }
  }
});

test('selecting a mobile menu link navigates and closes the menu', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/ai');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'How it works' })
    .click();
  await expect(page).toHaveURL('/#how-it-works');
  const heading = page.getByRole('heading', { name: 'How it works', level: 2 });
  await expect(heading).toBeInViewport();
  const header = await page.getByRole('banner').boundingBox();
  const target = await heading.boundingBox();
  if (!header || !target) throw new Error('Expected the header and section heading to be visible');
  expect(target.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
  await expect(page.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('signing in from the landing page opens Learn', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/ai');
  await page.getByRole('main').getByRole('link', { name: 'Sign in', exact: true }).first().click();

  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: 'Sign in with Google' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Learn', exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Account menu for A learner', exact: true }),
  ).toBeVisible();
});

import { expect } from '@playwright/test';
import { test } from './auth-config.js';

test.use({ demoAccounts: true, storageState: { cookies: [], origins: [] } });

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((release) => {
    resolve = release;
  });
  return { promise, resolve };
}

for (const tutorEnabled of [false, true]) {
  test(`Learn stays in place on refresh with Tutor ${tutorEnabled ? 'open' : 'disabled'}`, async ({
    page,
  }, testInfo) => {
    test.skip(
      tutorEnabled && (page.viewportSize()?.width ?? 0) < 768,
      'Tutor overlays mobile pages',
    );
    const tutor = page.getByRole('complementary', { name: 'Tutor' });
    if (tutorEnabled) {
      await page.addInitScript(() => localStorage.setItem('academy.tutor.open', 'true'));
    }

    let tutorGate = Promise.resolve();
    await page.route('**/api/tutor/status', async (route) => {
      await tutorGate;
      await route.fulfill({ json: { tutorEnabled } });
    });
    const nextUp = page.getByRole('heading', { name: 'Next up' });
    await page.goto('/demo');
    await expect(nextUp).toBeVisible();
    await page.goto('/');
    await expect(nextUp).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('academy.tutor.available')))
      .toBe(String(tutorEnabled));
    if (tutorEnabled) {
      await expect(tutor).toBeVisible();
    } else {
      await page.evaluate(() => {
        localStorage.removeItem('academy.tutor.available');
        localStorage.setItem('academy.tutor.open', 'true');
      });
    }

    await expect
      .poll(() =>
        page.evaluate(() =>
          Object.keys(sessionStorage).some((key) => key.startsWith('academy.page-layout.')),
        ),
      )
      .toBe(true);
    const frame = page.locator('[data-page-frame]');
    const before = await frame.boundingBox();
    const expectStableFrame = async () => {
      const current = await frame.boundingBox();
      expect(current?.x).toBeCloseTo(before?.x ?? -1, 0);
      expect(current?.width).toBeCloseTo(before?.width ?? -1, 0);
    };

    const auth = deferred();
    const tutorStatus = deferred();
    const learn = deferred();
    tutorGate = tutorStatus.promise;
    await page.route('**/api/auth/me', async (route) => {
      await auth.promise;
      await route.continue();
    });
    await page.route('**/api/learn', async (route) => {
      await learn.promise;
      await route.continue();
    });

    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      const shell = page.getByTestId('app-shell-skeleton');
      await expect(shell).toBeVisible();
      await expectStableFrame();
      auth.resolve();

      await expect(page.getByTestId('route-skeleton')).toBeVisible();
      await expectStableFrame();
      await page.screenshot({ path: testInfo.outputPath('learn-refresh-skeleton.png') });

      learn.resolve();
      await expect(shell).toHaveCount(0);
      await expect(nextUp).toBeVisible();
      await expectStableFrame();

      tutorStatus.resolve();
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem('academy.tutor.available')))
        .toBe(String(tutorEnabled));
      if (tutorEnabled) await expect(tutor).toBeVisible();
      await expectStableFrame();
    } finally {
      auth.resolve();
      tutorStatus.resolve();
      learn.resolve();
    }
  });
}

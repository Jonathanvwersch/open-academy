import { expect, test } from '@playwright/test';
import { mount, result } from './mcp-host';
import { grade, question, review } from './mcp-widget-fixtures';

export function renderingTests() {
  test('Review renders aligned GFM tables in prompts and explanations safely', async ({ page }) => {
    const table = [
      '| Inputs | Validation error | Test error |',
      '| :--- | ---: | :---: |',
      '| **Size** \\| bedrooms | $x^2$). | `480` |',
      '| <img src=x onerror=alert(1)> | 510 | *not run* |',
    ].join('\n');
    const prompt = `Compare the models.\n\n${table}\n\nWhich version should you select?`;
    const { frame, button } = await mount(
      page,
      'review',
      { ...review, question: { ...question, prompt } },
      { replies: [{ result: result({ ...grade, solution: table }) }] },
    );
    await page.locator('iframe').evaluate((node) => node.setAttribute('width', '240'));
    const tables = frame.getByRole('table');
    const scroller = frame.locator('.table-scroll');
    await expect(scroller).toHaveCSS('overflow-x', 'auto');
    expect(await scroller.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
    await expect(tables).toHaveCount(1);
    await expect(frame.getByText('Which version should you select?')).toBeVisible();
    await frame.getByRole('button', { name: /Five/ }).click();
    await button('Submit').click();
    await expect(tables).toHaveCount(2);
    for (const rendered of await tables.all()) {
      await expect(rendered.locator('th')).toHaveText(['Inputs', 'Validation error', 'Test error']);
      for (const [i, align] of ['left', 'right', 'center'].entries()) {
        await expect(rendered.locator('th').nth(i)).toHaveCSS('text-align', align);
        await expect(rendered.locator('td').nth(i)).toHaveCSS('text-align', align);
      }
      await expect(rendered.locator('strong')).toHaveText('Size');
      await expect(rendered.locator('td').first()).toHaveText('Size | bedrooms');
      await expect(rendered.locator('math msup')).toHaveCount(1);
      await expect(rendered.locator('.math-with-punctuation')).toHaveText(/\)\.$/);
      await expect(rendered.locator('code')).toHaveText('480');
      await expect(rendered.locator('em')).toHaveText('not run');
      await expect(rendered.locator('img')).toHaveCount(0);
      await expect(rendered.getByText('<img src=x onerror=alert(1)>')).toBeVisible();
    }
  });

  test('Code stays literal and inline math keeps its comma at narrow widths', async ({ page }) => {
    const prompt = 'For $0 < p < 1$, and `ln(...)`, choose the expression.';
    const options = [{ id: 'opt-37', text: '`ln(p)` and $p$!' }];
    const solution = 'Use `<img src=x onerror=alert(1)>` and `$x$` with $p^2$.';
    const { frame, button } = await mount(
      page,
      'review',
      { ...review, question: { ...question, prompt, options } },
      { replies: [{ result: result({ ...grade, solution }) }] },
    );
    await expect(frame.locator('h2 code')).toHaveText('ln(...)');
    await expect(frame.locator('button code')).toHaveText('ln(p)');
    await expect(frame.locator('button math')).toHaveCount(1);
    const group = frame.locator('h2 .math-with-punctuation');
    await expect(group).toHaveCSS('white-space', 'nowrap');
    await page.locator('iframe').evaluate((node) => node.setAttribute('width', '165'));
    expect(
      await group.evaluate((node) => {
        const math = node.querySelector('math')?.getBoundingClientRect();
        const comma = node.lastChild;
        if (!math || comma?.textContent !== ',') return false;
        const range = document.createRange();
        range.selectNodeContents(comma);
        const rect = range.getBoundingClientRect();
        return rect.left >= math.right - 1 && rect.top < math.bottom && rect.bottom > math.top;
      }),
    ).toBe(true);
    await frame.locator('button[aria-pressed]').click();
    await button('Submit').click();
    await expect(frame.locator('p code')).toHaveText(['<img src=x onerror=alert(1)>', '$x$']);
    await expect(frame.locator('p math msup')).toHaveCount(1);
    await expect(frame.locator('img')).toHaveCount(0);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`Host ${theme} theme keeps the light web palette and prompt typography`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: theme });
      const { frame, button } = await mount(page, 'review', review, { theme });
      const root = frame.locator('html');
      if (theme === 'dark') {
        await root.evaluate((node) => {
          node.dataset.theme = 'dark';
          node.style.setProperty('--color-background-primary', '#242b25');
          node.style.setProperty('--color-text-primary', '#eeefe8');
        });
      }
      await expect(root).toHaveCSS('color-scheme', 'light');
      await expect(root).toHaveCSS('background-color', 'rgb(245, 244, 239)');
      const primary = 'rgb(60, 73, 57)';
      const submit = button('Submit');
      await expect(submit).toHaveCSS('background-color', primary);
      await expect(submit).toHaveCSS('color', 'rgb(250, 251, 246)');
      await expect(frame.locator('main')).toHaveCSS('background-color', 'rgb(254, 253, 251)');
      await expect(frame.locator('main')).toHaveCSS('color', 'rgb(40, 46, 40)');
      // The native fill is a browser pseudo-element. Sample inside the filled third.
      const bar = await frame.locator('progress').screenshot();
      const fill = await page.evaluate(async (png) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const context = document.createElement('canvas').getContext('2d');
        if (!context) throw new Error('Canvas unavailable');
        context.drawImage(image, 0, 0);
        const [r, g, b] = context.getImageData(32, 1, 1, 1).data;
        return `rgb(${r}, ${g}, ${b})`;
      }, bar.toString('base64'));
      expect(fill).toBe(primary);
      const prompt = frame.getByRole('heading', { level: 2 });
      await expect(prompt).toHaveCSS('font-family', /Source Sans 3/);
      await expect(prompt).toHaveCSS('font-size', '16px');
      await expect(prompt).toHaveCSS('line-height', '28px');
      await expect(prompt).toHaveCSS('font-weight', '400');
      await submit.focus();
      await expect(submit).toHaveCSS('outline-color', 'rgb(123, 137, 110)');
      await frame.locator('button[aria-pressed]').first().click();
      await expect(frame.locator('[aria-pressed=true] .badge')).toHaveCSS(
        'background-color',
        primary,
      );
    });
  }
}

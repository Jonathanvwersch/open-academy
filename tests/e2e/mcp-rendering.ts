import { expect, type Locator, test } from '@playwright/test';
import { chat, mount, result } from './mcp-host';
import { grade, question, quiz, review } from './mcp-widget-fixtures';

async function expectReviewFont(heading: Locator) {
  await expect(heading).toHaveCSS('font-family', /Source Sans 3 Variable/);
  await expect(heading).not.toHaveCSS('font-family', /Newsreader|Georgia|(?:^|,\s*)serif(?:,|$)/i);
}

export function renderingTests() {
  for (const dontRemember of [true, false]) {
    test(`A missed flashcard shows its answer and explanation with dontRemember ${dontRemember}`, async ({
      page,
    }) => {
      const { frame } = await mount(page, 'review', {
        outcome: 'incorrect',
        graded_by: 'exact',
        dontRemember,
        correctAnswer: 'hello',
        explanation: 'A daytime greeting.',
        feedback: 'hello\nA daytime greeting.',
      });
      await expect(frame.locator('#card > p')).toHaveText(['hello A daytime greeting.']);
    });
  }

  test('an empty filtered review offers deck counts in chat', async ({ page }) => {
    const { frame, button, calls } = await mount(page, 'review', {
      stage: 'no_due_cards',
      next: 'list_decks',
    });
    await expect(frame.getByRole('heading')).toHaveText('No cards are due for this selection.');
    await button('Show decks').click();
    await expect
      .poll(calls)
      .toEqual([chat('Show my flashcard decks and how many cards are due in each.')]);
  });

  test('Review activity titles use the card font', async ({ page }) => {
    const { frame } = await mount(page, 'review', { stage: 'lesson', title: 'Addition' });
    await expectReviewFont(frame.getByRole('heading', { level: 2, name: 'Addition' }));
  });

  for (const theme of ['light', 'dark'] as const) {
    for (const [outcome, dontRemember, heading, feedback] of [
      ['correct', false, '✓ Correct', 'Covered every key idea.'],
      ['incorrect', false, '✕ Incorrect', 'Missed a key idea.'],
      ['incorrect', true, "Marked as I don't remember", 'Marked for review.'],
    ] as const) {
      test(`Review shows one explanation for ${heading} in ${theme} mode`, async ({ page }) => {
        const { frame } = await mount(
          page,
          'review',
          {
            ...grade,
            outcome,
            dontRemember,
            feedback,
            reviewTitle: 'Addition',
            nextReviewAt: '2035-01-01',
          },
          { theme },
        );
        const card = frame.locator('#card');
        await expect(card.locator(':scope > *')).toHaveText([heading, grade.solution, 'Finish']);
        await expectReviewFont(card.locator('.outcome h3'));
        await expect(card.locator('header, small, hr, .expected')).toHaveCount(0);
        await expect(card.locator('.outcome + p')).toHaveCSS('border-top-width', '0px');
      });
    }
  }

  for (const [outcome, heading] of [
    ['correct', '✓ Correct'],
    ['incorrect', '✕ Incorrect'],
  ] as const) {
    test(`Assisted lesson keeps the ${heading} heading and explains credit`, async ({ page }) => {
      const { frame } = await mount(page, 'review', {
        ...grade,
        outcome,
        assisted: true,
        credit: 0,
        reviewTitle: 'Addition',
        nextReviewAt: '2035-01-01',
      });
      const card = frame.locator('#card');
      await expect(card.getByRole('heading')).toHaveText(heading);
      await expect(card.locator('small')).toHaveText(['Assisted · No credit']);
      await expect(card.locator('.outcome + p')).toHaveText([grade.solution]);
      await expect(card.locator('header, hr, .expected')).toHaveCount(0);
    });
  }

  for (const [heading, feedback, explanation] of [
    ['✓ Correct', '  cOrReCt.  ', ''],
    ['✕ Incorrect', 'INCORRECT!', ''],
    ["Marked as I don't remember", 'marked for REVIEW...', ''],
    ['✓ Correct', 'Correct.\nReal explanation', 'Real explanation'],
    ['✓ Correct', 'Correct. You counted three steps.', 'You counted three steps.'],
    ['✓ Correct', 'Correct reasoning starts with two.', 'Correct reasoning starts with two.'],
    ['✕ Incorrect', 'Correct. The first step works.', 'The first step works.'],
  ] as const) {
    test(`Review preserves only explanatory feedback for ${heading} with ${JSON.stringify(feedback.trim())}`, async ({
      page,
    }) => {
      const receipt = {
        outcome: heading === '✓ Correct' ? 'correct' : 'incorrect',
        dontRemember: heading === "Marked as I don't remember",
        feedback,
        correctAnswer: 'Five',
      };
      const { frame, button } = await mount(page, 'review', review, {
        replies: [{ result: result(receipt) }],
      });
      await frame.getByRole('button', { name: /Five/ }).click();
      await button('Submit').click();
      await expect(frame.locator('.outcome h3')).toHaveText(heading);
      await expect(frame.locator('.outcome ~ p')).toHaveText([explanation || 'Five']);
    });
  }

  test('Review shows identical prefixed feedback and solution once', async ({ page }) => {
    const feedback = 'Correct. You counted three steps.';
    const { frame, button } = await mount(page, 'review', review, {
      replies: [{ result: result({ ...grade, feedback, solution: feedback }) }],
    });
    await frame.getByRole('button', { name: /Five/ }).click();
    await button('Submit').click();
    await expect(frame.locator('.outcome ~ p')).toHaveText(['You counted three steps.']);
  });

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
    await expect(frame.locator('.outcome + .table-content')).toBeVisible();
    await expect(tables).toHaveCount(1);
    await expect(tables.last()).toHaveCSS('color', rgb('4c524e'));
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
    test(`Increased contrast strengthens ${theme} hints and metadata`, async ({ page }) => {
      await page.emulateMedia({ contrast: 'more' });
      const { frame } = await mount(
        page,
        'review',
        {
          ...review,
          question: { ...question, type: 'numeric', options: undefined },
        },
        { theme },
      );
      const secondary = rgb(theme === 'light' ? '4c524e' : 'c6c5be');
      await expect(frame.locator('header')).toHaveCSS('color', secondary);
      const input = frame.getByRole('textbox');
      expect(await input.evaluate((node) => getComputedStyle(node, '::placeholder').color)).toBe(
        secondary,
      );
    });
  }

  for (const widget of ['review', 'quiz', 'progress'] as const) {
    for (const [os, theme] of [
      ['light', undefined],
      ['dark', undefined],
      ['light', 'dark'],
      ['dark', 'light'],
    ] as const) {
      test(`${widget} with ${os} OS and ${theme ?? 'unset'} host theme`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: os });
        const dark = (theme ?? os) === 'dark';
        const course = { title: 'Addition', topicsDone: 4, topicsTotal: 7 };
        const data =
          widget === 'progress'
            ? { ...course, subjects: [{ courses: [course] }], streakDays: 7 }
            : {
                ...(widget === 'review' ? review : quiz),
                questionNumber: 4,
                totalQuestions: 7,
                question: {
                  id: question.id,
                  type: 'numeric',
                  prompt: 'What does `2 + 3` evaluate to?',
                },
              };
        const { frame, button, setTheme } = await mount(page, widget, data, {
          theme,
          replies: [{ result: result({ ...grade, correctAnswer: '`5`' }) }],
        });
        const root = frame.locator('html');
        if (theme) await expect(root).toHaveAttribute('data-theme', theme);
        else await expect(root).not.toHaveAttribute('data-theme');
        await root.evaluate((node) => {
          node.style.setProperty('--color-background-primary', '#242b25');
          node.style.setProperty('--color-background-secondary', '#243425');
          node.style.setProperty('--color-background-info', '#f5f4ef');
          node.style.setProperty('--color-text-primary', '#eeefe8');
        });
        await expect(root).toHaveCSS('color-scheme', theme ?? 'light dark');
        const color = (light: string, charcoal: string) => rgb(dark ? charcoal : light);
        const card = frame.locator('main');
        const primary = color('3c4939', '3a6b4c');
        const text = color('1f2421', 'f2f1ec');
        const muted = color('737873', '92918b');
        await expect(root).toHaveCSS('background-color', color('f5f4ef', '181817'));
        await expect(card).toHaveCSS('background-color', color('fefdfb', '20201e'));
        await expect(card).toHaveCSS('border-top-color', color('e4e2da', '2e2e2b'));
        await expect(card).toHaveCSS('color', text);
        await expect(frame.locator('header')).toHaveCSS('color', muted);
        if (widget === 'review') {
          await expect(frame.locator('header span').first()).toHaveText('Review · Addition');
        }
        const submit = button(widget === 'progress' ? 'Continue studying' : 'Submit');
        await expect(submit).toHaveCSS('background-color', primary);
        await expect(submit).toHaveCSS('color', 'rgb(255, 255, 255)');
        await expect(frame.locator('header progress')).toHaveCSS(
          'background-color',
          color('e6e4dc', '2e2e2b'),
        );
        expect(await progressFill(frame.locator('header progress'))).toBe(
          color('3c4939', '4d8a62'),
        );
        if (widget !== 'progress') {
          const prompt = frame.getByRole('heading', { level: 2 });
          await expect(prompt).toHaveCSS('font-family', /Source Sans 3/);
          await expect(prompt).toHaveCSS('font-size', '16px');
          await expect(prompt).toHaveCSS('line-height', '28px');
          await expect(prompt).toHaveCSS('font-weight', '400');
          await expect(prompt).toHaveCSS('color', text);
          const code = prompt.locator('code');
          await expect(code).toHaveCSS('background-color', color('efece4', '2b2b28'));
          await expect(code).toHaveCSS('color', color('232924', 'e8e7e1'));
          const input = frame.getByRole('textbox');
          await expect(input).toHaveCSS('background-color', color('f8f7f2', '262624'));
          await expect(input).toHaveCSS('border-top-color', color('dddad0', '363632'));
          expect(
            await input.evaluate((node) => getComputedStyle(node, '::placeholder').color),
          ).toBe(color('8a8e88', '7c7b75'));
          await submit.focus();
          await expect(submit).toHaveCSS('outline-color', color('7b896e', '4d8a62'));
          if (widget === 'review') {
            await expect(button("I don't remember")).toHaveCSS('color', muted);
            await input.fill('5');
            await submit.click();
            await expect(frame.locator('.outcome h3')).toHaveCSS('color', text);
            await expect(frame.locator('.outcome h3 span')).toHaveCSS(
              'color',
              color('1f5e3b', '5cb882'),
            );
            await expect(frame.locator('.outcome ~ p')).toHaveCSS(
              'color',
              color('4c524e', 'c6c5be'),
            );
            await expect(frame.locator('.expected')).toHaveCount(0);
          }
        }
        const next = dark ? 'light' : 'dark';
        await setTheme(next);
        await expect(root).toHaveAttribute('data-theme', next);
        await expect(card).toHaveCSS(
          'background-color',
          next === 'light' ? rgb('fefdfb') : rgb('20201e'),
        );
      });
    }
  }
}

function rgb(hex: string) {
  const channels = [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${channels.join(', ')})`;
}

async function progressFill(progress: Locator) {
  // The native fill is a browser pseudo-element. Sample inside the filled portion.
  const bar = await progress.screenshot();
  return progress.page().evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const context = document.createElement('canvas').getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    context.drawImage(image, 0, 0);
    const [r, g, b] = context.getImageData(32, 1, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  }, bar.toString('base64'));
}

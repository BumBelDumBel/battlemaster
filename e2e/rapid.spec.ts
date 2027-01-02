import type { Page } from '@playwright/test';
import {
    answer,
    button,
    createBattle,
    expect,
    expectPoints,
    screenshots,
    startBattle,
    test,
    tile,
    withClock,
} from './support/app.ts';
import { successionFile } from './support/battles.ts';

const OWN = [
    { text: 'The sun is a star', image: 'sun.svg', answer: true },
    { text: 'Sharks are mammals', answer: false },
    { text: 'Water boils at a lower temperature on high mountains than at the sea', answer: true },
];
const SHARED = ['Gold is a metal', 'Paris is in France', 'Snow is white'].map((text) => ({
    text,
    answer: true,
}));

/** Moves the clock of the host until something is visible. */
async function waitFor(host: Page, page: Page, text: string | RegExp) {
    const target = page.locator('.bm-round').getByText(text);
    while (!(await target.isVisible())) {
        await host.clock.fastForward(500);
        await host.waitForTimeout(30);
    }
}

test('the last one standing wins, and the shared list is used up', async ({ openApp }, testInfo) => {
    const file = await successionFile(
        'rapid.battle',
        [
            {
                kind: 'rapid',
                strikes: 2,
                questions: OWN,
                end: { type: 'round' },
                nothingLeft: 'fewestStrikes',
            },
            { kind: 'rapid', questions: [], end: { type: 'pool' } },
            { kind: 'rapid', questions: [], end: { type: 'pool' } },
            { kind: 'rapid', questions: OWN.slice(1, 2), end: { type: 'pool' } },
        ],
        { pool: { rapidQuestions: SHARED } },
    );
    const { host, players } = await startBattle(withClock(openApp), file, ['Ben', 'Cleo', 'Dora']);
    const [ben, cleo, dora] = players;
    if (!ben || !cleo || !dora) throw new Error('There are not enough players');
    const question = ben.locator('.bm-large-item');
    const yes = (page: Page) => page.locator('.bm-choice-button', { hasText: 'True' });
    const no = (page: Page) => page.locator('.bm-choice-button', { hasText: 'False' });

    await expect(ben.getByText('Round 1 / 4')).toBeVisible();
    await expect(ben.locator('.bm-round')).toContainText('Rapid fire');
    await expect(ben.locator('.bm-round')).not.toContainText('The sun');
    await expect(host.getByText('3 questions left')).toBeVisible();
    await screenshots(testInfo, 'rapid-ready', host, ben);
    await button(host, 'Start').click();
    await waitFor(host, ben, 'The sun is a star');
    await expect(question.locator('img')).toBeVisible();

    // Keys work everywhere. Others only see that somebody has answered.
    await ben.keyboard.press('ArrowUp');
    await no(cleo).click();
    await expect(yes(ben)).toHaveAttribute('data-chosen');
    await expect(yes(ben)).toBeDisabled();
    await expect(tile(dora, 'Cleo')).toHaveAttribute('data-answered');
    await expect(answer(dora, 'Cleo')).not.toContainText('False');
    await expect(answer(host, 'Cleo')).toContainText('False');
    await expect(host.getByText('2 of 3 have answered')).toBeVisible();
    await screenshots(testInfo, 'rapid-question', host, ben);
    await dora.keyboard.press('ArrowUp');
    await expect(question.locator('.bm-verdict')).toContainText('True');
    await expect(answer(dora, 'Cleo')).toContainText('False');
    await button(host, 'Pause').click();
    await screenshots(testInfo, 'rapid-revealed', host, cleo);

    // Strikes can be corrected in the pause.
    await waitFor(host, ben, 'Paused');
    await tile(host, 'Cleo').click({ button: 'right' });
    await expect(host.getByRole('menuitem', { name: 'Give a strike' })).toBeEnabled();
    await host.getByRole('menuitem', { name: 'Take back a strike' }).click();
    await screenshots(testInfo, 'rapid-paused', host, ben);
    await button(host, 'Continue').click();
    await waitFor(host, ben, 'Sharks are mammals');
    for (const page of [ben, cleo]) await page.keyboard.press('ArrowDown');
    await yes(dora).click();
    await waitFor(host, ben, /Water boils/);
    await screenshots(testInfo, 'rapid-long-question', host, ben);
    for (const page of [ben, cleo, dora]) await page.keyboard.press('ArrowUp');
    // Nothing is left, and two players have the fewest strikes.
    await expect(ben.locator('.bm-question-number')).toBeVisible();
    const overview = ben.locator('.bm-overview-entry');
    while ((await overview.count()) === 0) {
        await host.clock.fastForward(500);
        await host.waitForTimeout(30);
    }
    await expect(overview).toHaveCount(3);
    await expect(overview.nth(0)).toContainText('Wrong: Cleo');
    await expectPoints(ben, 'Ben', 1);
    await expectPoints(ben, 'Cleo', 1);
    await expectPoints(ben, 'Dora', 0);
    await screenshots(testInfo, 'rapid-finished', host, ben);

    // The host skips two of the shared questions, so the next round of the shared list is skipped as well.
    await button(host, 'Next round').click();
    await button(host, 'Skip next question').click();
    await button(host, 'Skip next question').click();
    await expect(button(host, 'Skip next question')).toBeDisabled();
    await screenshots(testInfo, 'rapid-skipped', host);
    await button(host, 'Start').click();
    await waitFor(host, ben, 'Snow is white');
    await ben.keyboard.press('ArrowUp');
    await cleo.keyboard.press('ArrowDown');
    await dora.keyboard.press('ArrowDown');
    await expect(tile(ben, 'Cleo')).toHaveAttribute('data-wrong');
    await expect(cleo.getByText('You are out')).toBeVisible();
    await expect(overview).toHaveCount(0);
    while ((await overview.count()) === 0) {
        await host.clock.fastForward(500);
        await host.waitForTimeout(30);
    }
    await expectPoints(ben, 'Ben', 2);
    await button(host, 'Next round').click();
    await expect(ben.getByText('Round 3 / 3')).toBeVisible();
    await host.locator('.bm-log-button').click();
    await expect(host.locator('.bm-log')).toContainText('1 round was skipped');
});

test('a long list of questions fits on the screen', async ({ openApp }, testInfo) => {
    const rapidQuestions = Array.from({ length: 200 }, (_, index) => ({
        text: `Statement number ${index + 1} about something that is more or less true`,
        answer: index % 3 === 0,
    }));
    const file = await successionFile(
        'long-rapid.battle',
        [{ kind: 'rapid', questions: [], end: { type: 'pool', max: 50 }, seconds: 3, revealSeconds: 1 }],
        { pool: { rapidQuestions } },
    );
    const { host, players } = await startBattle(withClock(openApp), file, ['Ben', 'Cleo']);
    const [ben] = players;
    if (!ben) throw new Error('There is no player');
    await button(host, 'Start').click();
    // Nobody answers, so that nobody is out.
    const overview = ben.locator('.bm-overview-entry');
    while ((await overview.count()) === 0) {
        await host.clock.fastForward(1000);
        await host.waitForTimeout(20);
        if (await ben.getByText('Question 30').isVisible()) {
            await expect(host.locator('.bm-host-solution [data-current]')).toBeInViewport();
            await expect(host.locator('.bm-host-solution [data-current]')).toContainText('number 30 ');
            await screenshots(testInfo, 'rapid-many-left', host, ben);
        }
    }
    await expect(overview).toHaveCount(50);
    await expect(host.getByText('0 questions left')).toBeVisible();
    await screenshots(testInfo, 'rapid-long-list', host, ben);
});

test('rounds and the shared list can be created', async ({ openApp }, testInfo) => {
    const page = await openApp('Creator');
    await createBattle(page, 'Rapid');
    await button(page, 'Add game').click();
    await button(page, 'Quick succession').click();
    await page.getByRole('button', { name: 'Add round' }).click();
    // New rounds only use the shared list, which is still empty.
    const list = page.getByRole('button', { name: 'Shared list', exact: true });
    const round = page.getByRole('navigation').getByText('Empty', { exact: true });
    await expect(page.getByText('0 questions for 1 round')).toBeVisible();
    await list.click();
    await round.click();
    await expect(page.getByText('The shared list of the game is empty.')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('rapid-creator-empty.png') });
    await list.click();
    await button(page, 'Paste questions').click();
    await page
        .getByRole('textbox', { name: 'Questions' })
        .fill('The sun is a star | true\nSharks are mammals');
    await button(page, 'Add questions').click();
    await expect(page.getByText('2 questions for 1 round, about 2 for each')).toBeVisible();
    await expect(page.getByText('The list might be used up')).toBeVisible();
    await round.click();
    await list.click();
    await expect(page.getByText('Choose for every question whether it is true or false.')).toBeVisible();
    await page
        .getByRole('radiogroup', { name: 'Answer of Question 2' })
        .getByRole('radio', { name: 'False' })
        .check();
    await expect(page.getByText('Choose for every question')).toBeHidden();
    await page.screenshot({ path: testInfo.outputPath('rapid-creator-pool.png') });
    await page.keyboard.press('Control+z');
    await expect(page.getByText('Choose for every question')).toBeVisible();

    // The long list is still usable.
    await button(page, 'Paste questions').click();
    const many = Array.from({ length: 200 }, (_, index) => `Statement ${index + 1} | ${index % 2 === 0}`);
    await page.getByRole('textbox', { name: 'Questions' }).fill(many.join('\n'));
    await button(page, 'Add questions').click();
    await expect(page.getByRole('textbox', { name: 'Question 202', exact: true })).toHaveValue(
        'Statement 200',
    );
    await expect(page.getByText('202 questions for 1 round')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('rapid-creator-long.png') });

    await round.click();
    await page.getByRole('radio', { name: 'Shared list, up to a limit' }).check();
    await expect(page.getByRole('textbox', { name: 'At most so many' })).toHaveValue('5');
    await expect(page.getByText('about 5 for each')).toBeVisible();
    await button(page, 'Add question').click();
    await page.getByRole('textbox', { name: 'Question 1', exact: true }).fill('Penguins can fly');
    await page.setViewportSize({ width: 1280, height: 1800 });
    await page.screenshot({ path: testInfo.outputPath('rapid-creator-round.png') });
    await button(page, 'Inheritance').click();
    await page.screenshot({ path: testInfo.outputPath('rapid-creator-inheritance.png') });
});

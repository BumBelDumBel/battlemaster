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
} from './support/app.ts';
import { successionFile } from './support/battles.ts';

const COUNTRIES = [
    { text: 'France', value: 68_000_000 },
    { text: 'Italy', image: 'italy.svg', value: 59_000_000 },
    {
        text: 'The island of Saint Helena in the South Atlantic Ocean, far away from everything',
        value: 4_400,
    },
    { text: 'Germany', image: 'germany.svg', value: 84_000_000 },
];
const choiceOf = (page: Page, label: string) => page.locator('.bm-choice-button', { hasText: label });
const values = (page: Page) => page.locator('.bm-comparison-value');

test('the last one standing wins Higher Lower', async ({ openApp }, testInfo) => {
    const file = await successionFile('higher-lower.battle', [
        {
            kind: 'higherLower',
            question: 'Which one has more inhabitants?',
            unitType: 'custom',
            unit: 'inhabitants',
            higherLabel: 'More',
            lowerLabel: 'Fewer',
            strikes: 2,
            items: COUNTRIES,
        },
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo', 'Dora']);
    const [ben, cleo, dora] = players;
    if (!ben || !cleo || !dora) throw new Error('There are not enough players');

    await expect(values(ben).first()).toHaveText('68 000 000 inhabitants'.replaceAll(' ', ' '), {
        useInnerText: true,
    });
    await expect(values(ben).last()).toHaveText('?');
    await expect(button(ben, 'Log in')).toBeDisabled();

    // A choice can change until the login. Others only see that there is one.
    await ben.keyboard.press('ArrowUp');
    await expect(answer(host, 'Ben')).toHaveText('More');
    await ben.keyboard.press('ArrowDown');
    await expect(answer(host, 'Ben')).toHaveText('Fewer');
    await expect(tile(cleo, 'Ben')).not.toHaveAttribute('data-answered');
    await ben.keyboard.press('Enter');
    await expect(ben.getByText('You are logged in.')).toBeVisible();
    await expect(tile(cleo, 'Ben')).toHaveAttribute('data-answered');
    await expect(answer(cleo, 'Ben')).not.toContainText('Fewer');
    await choiceOf(cleo, 'More').click();
    await button(cleo, 'Log in').click();
    await choiceOf(dora, 'Fewer').click();
    await expect(host.getByText('2 of 3 have logged in')).toBeVisible();
    await expect(answer(host, 'Dora')).toHaveText('Fewer');
    await screenshots(testInfo, 'higher-lower-choosing', host, dora);

    // The choice of Dora counts as well.
    await button(host, 'Reveal').click();
    await expect(values(ben).last()).toContainText('59');
    await expect(answer(ben, 'Cleo')).toHaveText('More');
    await expect(tile(ben, 'Cleo')).toHaveAttribute('data-wrong');
    await expect(tile(ben, 'Dora')).toHaveAttribute('data-correct');
    await ben.waitForTimeout(1100);
    await screenshots(testInfo, 'higher-lower-revealed', host, cleo);

    // The right item moves to the left.
    await button(host, 'Next item').click();
    await expect(ben.locator('.bm-comparison-item').first()).toContainText('Italy');
    await expect(ben.locator('.bm-comparison-item').last()).toContainText('Saint Helena');
    await expect(choiceOf(ben, 'Fewer')).not.toHaveAttribute('data-chosen');

    // The timer logs in everyone.
    await host.getByRole('radio', { name: '5 s', exact: true }).check();
    await button(host, 'Start timer').click();
    await ben.keyboard.press('ArrowDown');
    await dora.keyboard.press('ArrowUp');
    await expect(ben.locator('.bm-countdown')).toBeVisible();
    await screenshots(testInfo, 'higher-lower-timer', host, ben);
    await expect(ben.getByText('You are logged in.')).toBeVisible({ timeout: 10_000 });
    await expect(cleo.getByText('The time is up.')).toBeVisible();
    await expect(choiceOf(cleo, 'More')).toBeDisabled();
    await button(host, 'Reveal').click();
    await expect(cleo.getByText('You are out')).toBeVisible();

    // The last item decides, but the host corrects a strike before.
    await tile(host, 'Dora').click({ button: 'right' });
    await host.getByRole('menuitem', { name: 'Give a strike' }).click();
    await expect(host.getByText('The round is over as soon as you continue.')).toBeVisible();
    await screenshots(testInfo, 'higher-lower-decided', host, dora);
    await button(host, 'Finish round').click();
    const overview = ben.locator('.bm-overview-entry');
    await expect(overview).toHaveCount(3);
    await expect(overview.nth(1)).toContainText(/Right: (Ben and Dora|Dora and Ben)/);
    await expect(overview.nth(2)).toContainText('No answer: Cleo');
    await expectPoints(ben, 'Ben', 1);
    await expectPoints(ben, 'Dora', 0);
    await screenshots(testInfo, 'higher-lower-finished', host, ben);
});

test('50 items of Higher Lower fit on the screen', async ({ openApp }, testInfo) => {
    const items = Array.from({ length: 50 }, (_, index) => ({
        text: `A rather long name of country number ${index + 1}`,
        value: ((index * 37) % 50) * 1_234_567,
    }));
    const file = await successionFile('long-higher-lower.battle', [
        {
            kind: 'higherLower',
            question: 'Which one has more inhabitants, if you count everyone who has lived there for a year?',
            unitType: 'number',
            items,
        },
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo']);
    const [ben] = players;
    if (!ben) throw new Error('There is no player');
    // Nobody chooses anything, so that nobody is out.
    for (let item = 1; item < items.length; item++) {
        await button(host, 'Reveal').click();
        if (item === 30) {
            await expect(host.locator('.bm-host-solution [data-current]')).toBeInViewport();
            await screenshots(testInfo, 'higher-lower-many', host, ben);
        }
        await button(host, item === items.length - 1 ? 'Finish round' : 'Next item').click();
    }
    await expect(ben.locator('.bm-overview-entry')).toHaveCount(50);
    await screenshots(testInfo, 'higher-lower-long-list', host, ben);
});

test('rounds of Higher Lower can be created', async ({ openApp }, testInfo) => {
    const page = await openApp('Creator');
    await createBattle(page, 'Higher Lower');
    await button(page, 'Add game').click();
    await button(page, 'Quick succession').click();
    await page.getByRole('button', { name: 'Add round' }).click();
    await page.getByRole('radio', { name: 'Higher Lower' }).check();
    await page.getByRole('textbox', { name: 'Question', exact: true }).fill('Which film is newer?');
    await page.getByLabel('Quantity').selectOption({ label: 'Year' });
    await page.getByRole('textbox', { name: 'Button for higher' }).fill('Newer');
    await button(page, 'Paste items').click();
    await page
        .getByRole('textbox', { name: 'Items' })
        .fill('Alien | 1979\nSpeed | 1994\nPulp Fiction | 1994');
    await button(page, 'Add items').click();
    await expect(page.getByRole('textbox', { name: 'Value of Item 2' })).toHaveValue('1994');
    await expect(page.getByText('Two items after each other have the same value')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 1800 });
    await page.screenshot({ path: testInfo.outputPath('higher-lower-creator.png') });
    await page.getByRole('textbox', { name: 'Value of Item 3' }).fill('1995');
    await expect(page.getByText('Two items after each other')).toBeHidden();
    await button(page.getByRole('main'), 'Randomize order').click();
    await button(page, 'Inheritance').click();
    await page.screenshot({ path: testInfo.outputPath('higher-lower-inheritance.png') });
});

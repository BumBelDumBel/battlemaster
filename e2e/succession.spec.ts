import {
    button,
    createBattle,
    expect,
    expectPoints,
    screenshots,
    startBattle,
    test,
    tile,
    type OpenApp,
} from './support/app.ts';
import { successionFile } from './support/battles.ts';

const CAPITALS = {
    kind: 'liar',
    statement: 'I am a capital city',
    seconds: 3,
    items: [
        { text: 'Paris', image: 'paris.svg' },
        { text: 'Sydney', liar: true },
        { text: 'Rome', image: 'rome.svg' },
        { text: 'Toronto', liar: true },
    ],
};

/** Lets a test move the clock of the host, which is the only one that counts. */
const withClock =
    (openApp: OpenApp): OpenApp =>
    async (name) => {
        const page = await openApp(name);
        if (name === 'Host') await page.clock.install();
        return page;
    };

test('players buzz at items that do not fit the statement', async ({ openApp }, testInfo) => {
    const file = await successionFile('liar.battle', [CAPITALS, { ...CAPITALS, seconds: 30 }]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo', 'Dora']);
    const [ben, cleo] = players;
    if (!ben || !cleo) throw new Error('There are not enough players');
    const buzzer = ben.locator('.bm-buzzer');
    const item = ben.locator('.bm-large-item');

    // Only the statement is shown. The host already sees everything.
    await expect(ben.locator('.bm-question')).toContainText('I am a capital city');
    await expect(ben.getByText('Get ready')).toBeVisible();
    await expect(host.getByText('2 liars among 4 items')).toBeVisible();
    await expect(buzzer).toBeDisabled();
    await screenshots(testInfo, 'liar-ready', host, ben);

    await button(host, 'Start').click();
    await expect(ben.locator('.bm-start-countdown')).toBeVisible();
    await expect(item).toContainText('Paris');
    await expect(item.locator('img')).toBeVisible();

    // Nobody is told anything about the first item. Ben buzzes at the second one.
    await expect(item).toContainText('Sydney');
    await ben.keyboard.press(' ');
    await expect(cleo.getByText('Ben has buzzed')).toBeVisible();
    await expect(tile(cleo, 'Ben')).toHaveAttribute('data-buzzed');
    await expect(cleo.locator('.bm-buzzer')).toBeDisabled();
    await expect(item).not.toContainText("It's a liar!");
    await expect(host.getByText('It is a liar.')).toBeVisible();
    await screenshots(testInfo, 'liar-buzzed', host, ben);
    await button(host, 'Reveal').click();
    await expect(item).toContainText("It's a liar!");
    // The points count immediately.
    await expectPoints(ben, 'Ben', 1);
    await screenshots(testInfo, 'liar-revealed', host, ben);
    await button(host, 'Continue').click();

    // The pause begins after the item, and the next one waits for the host.
    await expect(item).toContainText('Rome');
    await button(host, 'Pause').click();
    await expect(host.getByText('The pause begins after this one.')).toBeVisible();
    await expect(ben.getByText('Paused')).toBeVisible();
    await screenshots(testInfo, 'liar-paused', host, ben);
    await button(host, 'Continue').click();
    await expect(item).toContainText('Toronto');
    await expect(host.getByText('All items were shown.')).toBeVisible();
    await expect(ben.locator('.bm-overview')).toBeHidden();
    await button(host, 'Show list').click();

    const overview = ben.locator('.bm-overview-entry');
    await expect(overview).toHaveCount(4);
    await expect(overview.nth(1)).toContainText('Ben has buzzed');
    await expect(overview.nth(3).getByRole('img', { name: "It's a liar!" })).toBeVisible();
    await screenshots(testInfo, 'liar-list', host, ben);

    // A wrong buzz gives points to all others. What was given stays if the round ends early.
    await button(host, 'Next round').click();
    await button(host, 'Start').click();
    await expect(item).toContainText('Paris');
    await cleo.locator('.bm-buzzer').click();
    await button(host, 'Reveal').click();
    await expect(item).toContainText('It fits');
    await expectPoints(ben, 'Ben', 2);
    await expectPoints(ben, 'Cleo', 0);
    await expectPoints(ben, 'Dora', 1);
    await button(host, 'End round').click();
    await host.locator('dialog').getByRole('button', { name: 'End round' }).click();
    await expect(overview).toHaveCount(1);
    await expect(overview).toContainText('Cleo has buzzed');

    await host.locator('.bm-log-button').click();
    await expect(host.locator('.bm-log')).toContainText('Ben was right, it is a liar: Sydney');
});

test('a round pauses if someone disconnects', async ({ openApp }, testInfo) => {
    const file = await successionFile('disconnect.battle', [
        {
            ...CAPITALS,
            items: Array.from({ length: 10 }, () => CAPITALS.items)
                .flat()
                .slice(0, 30),
        },
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo']);
    const [ben, cleo] = players;
    if (!ben || !cleo) throw new Error('There are not enough players');
    await button(host, 'Start').click();
    await expect(ben.locator('.bm-large-item')).toContainText('Paris');
    await cleo.close();
    // The host needs a moment to notice, and the pause begins after the item.
    await expect(ben.getByText('Paused')).toBeVisible({ timeout: 30_000 });
    await expect(host.getByText('Cleo is not connected.')).toBeVisible();
    await screenshots(testInfo, 'liar-disconnected', host, ben);
    await button(host, 'Continue').click();
    await expect(ben.locator('.bm-large-item')).toBeVisible();
});

test('30 long items fit on the screen', async ({ openApp }, testInfo) => {
    const items = Array.from({ length: 30 }, (_, index) => ({
        text: `The Very Long Name of Something ${index + 1}`,
        ...(index % 3 === 0 && { liar: true }),
        ...(index % 4 === 0 && { image: 'picture.svg' }),
    }));
    const file = await successionFile('long-liar.battle', [
        { ...CAPITALS, statement: 'I was one of the most successful films of the last century', items },
    ]);
    const { host, players } = await startBattle(withClock(openApp), file, ['Ben', 'Cleo']);
    const [ben] = players;
    if (!ben) throw new Error('There is no player');
    await button(host, 'Start').click();
    await expect(ben.locator('.bm-large-item')).toContainText('Something 1');
    await screenshots(testInfo, 'liar-long-item', host, ben);
    // Everything would take two minutes otherwise.
    const isOver = host.getByText('All items were shown.');
    while (!(await isOver.isVisible())) {
        await host.clock.fastForward(1000);
        await host.waitForTimeout(20);
    }
    await button(host, 'Show list').click();
    await expect(ben.locator('.bm-overview-entry')).toHaveCount(30);
    await screenshots(testInfo, 'liar-long-list', host, ben);
});

test('a round with liars can be created', async ({ openApp }, testInfo) => {
    const page = await openApp('Creator');
    await createBattle(page, 'Succession');
    await button(page, 'Add game').click();
    await button(page, 'Quick succession').click();
    await page.getByRole('button', { name: 'Add round' }).click();
    await page.getByRole('radio', { name: "Who's a liar?" }).check();
    await page.getByRole('textbox', { name: 'Statement' }).fill('I am a capital city');
    await expect(page.getByText('No item is a liar')).toBeVisible();
    await button(page, 'Paste items').click();
    await page.getByRole('textbox', { name: 'Items' }).fill('Paris\nSydney | liar\nRome');
    await button(page, 'Add items').click();
    await expect(page.getByRole('textbox', { name: 'Item 2', exact: true })).toHaveValue('Sydney');
    await expect(page.getByRole('checkbox', { name: 'Item 2 is a liar' })).toBeChecked();
    await expect(page.getByText('No item is a liar')).toBeHidden();
    await page.getByRole('checkbox', { name: 'Item 2 is a liar' }).press(' ');
    await expect(page.getByText('No item is a liar')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Item 3 is a liar' }).press(' ');
    await page.getByRole('radio', { name: 'Own values' }).first().check();
    await expect(page.getByRole('textbox', { name: 'Seconds per item' })).toHaveValue('10');
    await page.setViewportSize({ width: 1280, height: 1500 });
    await page.screenshot({ path: testInfo.outputPath('liar-creator.png') });
});

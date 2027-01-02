import type { Page, TestInfo } from '@playwright/test';
import {
    button,
    createBattle,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
    tile,
} from './support/app.ts';
import { turnsFile, type TestFile } from './support/battles.ts';

type OpenApp = (username: string) => Promise<Page>;

/** Everyone has joined, and the first round has started. */
async function startBattle(openApp: OpenApp, file: TestFile, names: string[]) {
    const [host, ...players] = await Promise.all(['Host', ...names].map((name) => openApp(name)));
    if (!host) throw new Error('There is no host');
    const code = await openLobby(host, file);
    for (const player of players) {
        await join(player, code, file);
        await getReady(player);
    }
    await button(host, 'Start battle').click();
    await startFirstRound(host);
    return { host, players };
}

/** Of the host and the first player, in the smallest usual size of a screen. */
async function screenshots(testInfo: TestInfo, name: string, host: Page, player?: Page) {
    for (const [who, page] of [['host', host] as const, ...(player ? [['player', player] as const] : [])]) {
        const size = page.viewportSize();
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(400);
        await page.screenshot({ path: testInfo.outputPath(`${name}-${who}.png`) });
        if (size) await page.setViewportSize(size);
    }
}

const MOUNTAINS = [
    { text: 'Mount Everest | Sagarmatha', detail: '8 849 m' },
    { text: 'K2', detail: '8 611 m' },
    { text: 'Kangchenjunga', detail: '8 586 m' },
    { text: 'Lhotse', detail: '8 516 m' },
];

test('players name entries of a list until one is left', async ({ openApp }, testInfo) => {
    const file = await turnsFile('list.battle', [
        { kind: 'list', question: 'The highest mountains', numbered: true, entries: MOUNTAINS },
        { kind: 'list', question: 'Any mountains', numbered: false, strikes: 2, entries: MOUNTAINS },
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo', 'Dora']);
    const [ben, cleo] = players;
    if (!ben || !cleo) throw new Error('There are not enough players');
    const entries = ben.locator('.bm-list-entry');

    // Ben starts, and the host finds the entry by its other name.
    await expect(tile(ben, 'Ben')).toHaveAttribute('data-turn');
    await expect(ben.locator('.bm-turn-glow')).toBeVisible();
    await expect(cleo.locator('.bm-turn-glow')).toBeHidden();
    const search = host.getByRole('textbox', { name: 'Find an entry' });
    await search.fill('sagar');
    await search.press('Enter');
    await expect(entries.nth(0)).toContainText('Mount Everest');
    // Details are only shown at the end.
    await expect(entries.nth(0)).not.toContainText('8 849 m');
    await expect(tile(ben, 'Cleo')).toHaveAttribute('data-turn');

    // A mistake, which was a mistake of the host.
    await button(host, 'Strike').click();
    await expect(tile(ben, 'Cleo')).toHaveAttribute('data-out');
    await button(host, 'Take back the strike of Cleo').click();
    await expect(tile(ben, 'Cleo')).not.toHaveAttribute('data-out');
    await expect(tile(ben, 'Cleo')).toHaveAttribute('data-turn');

    // Naming something again is a strike.
    await host.getByRole('radio', { name: '5 s', exact: true }).check();
    await button(host, 'Start timer').click();
    await expect(cleo.locator('.bm-countdown')).toBeVisible();
    await search.fill('ever');
    await expect(host.getByText('already named')).toBeVisible();
    await screenshots(testInfo, 'list-turn', host, cleo);
    await host.locator('.bm-host-solution').getByRole('button', { name: 'Strike' }).click();
    await expect(cleo.locator('.bm-countdown')).toBeHidden();
    await expect(tile(ben, 'Dora')).toHaveAttribute('data-turn');

    // The host gives the turn to someone else.
    await tile(host, 'Ben').click({ button: 'right' });
    await host.getByRole('menuitem', { name: "It's their turn" }).click();
    await expect(tile(ben, 'Ben')).toHaveAttribute('data-turn');
    await host.getByRole('button', { name: /Lhotse/ }).click();
    await button(host, 'Strike').click();

    // Nobody gets points before the host finishes the round.
    await expect(host.getByText('Ben wins the round.')).toBeVisible();
    await expectPoints(ben, 'Ben', 0);
    await host.getByRole('button', { name: /K2/ }).click();
    await expect(entries.nth(1)).toHaveAttribute('data-revealed');
    await expect(entries.nth(0)).toContainText('8 849 m');
    await expect(entries.nth(2)).not.toContainText('Kangchenjunga');
    await screenshots(testInfo, 'list-decided', host, ben);
    await button(host, 'Finish round').click();
    await expect(entries.nth(2)).toContainText('Kangchenjunga');
    await expectPoints(ben, 'Ben', 1);

    // Someone else starts, and the entries have no places.
    await button(host, 'Next round').click();
    await expect(tile(ben, 'Cleo')).toHaveAttribute('data-turn');
    await expect(ben.getByText('0 of 4 found')).toBeVisible();
    for (const [index, name] of ['K2', 'Lhotse', 'Mount Everest', 'Kangchenjunga'].entries()) {
        await host.getByRole('button', { name: new RegExp(name) }).click();
        await expect(entries.nth(index)).toContainText(name);
    }
    await expect(host.getByText('Nobody gets points.')).toBeVisible();

    // A strike with the edit menu only changes who wins.
    await button(host, 'Edit').click();
    await button(host, 'Give a strike to Dora').click();
    await expect(tile(ben, 'Dora').getByRole('img', { name: '1 of 2 strikes' })).toBeVisible();
    await screenshots(testInfo, 'edit-menu', host);
    await button(host, 'Done').click();
    await button(host, 'Finish round').click();
    await expectPoints(ben, 'Ben', 1);

    await host.locator('.bm-log-button').click();
    await expect(host.locator('.bm-log')).toContainText('Ben was right: Lhotse');
});

test('50 entries stay readable, and the latest one is always visible', async ({ openApp }, testInfo) => {
    const entries = Array.from({ length: 50 }, (_, index) => ({
        text: `The Very Long Name of Film ${index + 1}`,
        detail: `${50 - index},5 billion $`,
    }));
    const file = await turnsFile('long-list.battle', [
        { kind: 'list', question: 'The most successful films', numbered: true, entries },
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo']);
    const [ben] = players;
    if (!ben) throw new Error('There is no player');
    await ben.setViewportSize({ width: 1280, height: 720 });
    await host.setViewportSize({ width: 1280, height: 720 });
    for (const number of [50, 1, 13]) {
        await host.getByRole('button', { name: new RegExp(`Film ${number}(?!\\d)`) }).click();
        for (const page of [host, ben]) {
            await expect(page.locator('.bm-list-entry').nth(number - 1)).toBeInViewport({ ratio: 0.9 });
        }
    }
    await screenshots(testInfo, 'long-list', host, ben);
    await button(host, 'Strike').click();
    await button(host, 'Show everything').click();
    await screenshots(testInfo, 'long-list-decided', host, ben);
});

test('a list is created in the Creator', async ({ openApp }, testInfo) => {
    const page = await openApp('Creator');
    await createBattle(page, 'Turns');
    await button(page, 'Add game').click();
    await screenshots(testInfo, 'choose-game', page);
    await button(page, 'Taking turns').click();
    await page.getByRole('button', { name: 'Add round' }).click();
    await page.getByRole('textbox', { name: 'Question' }).fill('The highest mountains');
    await button(page, 'Paste entries').click();
    await page.getByRole('textbox', { name: 'Entries' }).fill('Mount Everest | Sagarmatha\nK2\nK2');
    await button(page, 'Add entries').click();
    await expect(page.getByRole('textbox', { name: 'Entry 1', exact: true })).toHaveValue(
        'Mount Everest | Sagarmatha',
    );
    await page.getByRole('textbox', { name: 'Detail of Entry 1', exact: true }).fill('8 849 m');
    await screenshots(testInfo, 'list-creator', page);

    // With a single strike, there is no difference between everyone and the fewest strikes.
    await page.getByRole('radio', { name: 'Own values' }).last().check();
    await expect(page.getByRole('radio', { name: 'Fewest strikes' })).toBeDisabled();
    await expect(page.getByRole('radio', { name: 'Everyone left' })).toBeEnabled();
    await page.getByRole('radio', { name: 'Everyone left' }).scrollIntoViewIfNeeded();
    await screenshots(testInfo, 'list-settings', page);
});

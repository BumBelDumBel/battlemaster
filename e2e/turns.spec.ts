import type { Locator, Page, TestInfo } from '@playwright/test';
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

async function bottomOf(element: Locator): Promise<number> {
    const box = await element.boundingBox();
    return box ? box.y + box.height : 0;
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
    await page.getByRole('radio', { name: 'List' }).check();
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

const FILMS = [
    { text: 'Jaws', value: 1975 },
    { text: 'Alien', value: 1979 },
    { text: 'Speed', value: 1994 },
    { text: 'Up', value: 2009 },
];

test('items are sorted into a list, and tiebreaker items decide', async ({ openApp }, testInfo) => {
    const file = await turnsFile('sort.battle', [
        {
            kind: 'sort',
            question: 'Sort these films by their release',
            unitType: 'year',
            direction: 'ascending',
            startLabel: 'oldest',
            endLabel: 'newest',
            reference: 1,
            items: FILMS,
            tiebreaker: { release: 'oneByOne', items: [{ text: 'Gravity', value: 2013 }] },
        },
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo']);
    const [ben] = players;
    if (!ben) throw new Error('There is no player');
    const list = (page: Page) => page.locator('.bm-sort-list .bm-sort-item .bm-item');
    await expect(list(ben)).toHaveText(['Alien1979']);

    // By clicking on the item and then on the place, which also works with the keyboard.
    await host.getByRole('button', { name: 'Choose Speed' }).press('Enter');
    await host.getByRole('button', { name: 'Put before Alien' }).press('Enter');
    await expect(list(ben)).toHaveText(['Speed', 'Alien1979']);
    await expect(ben.locator('.bm-sort-item[data-placed]')).toHaveText(/Speed/);
    await expect(host.getByText('It is wrong.')).toBeVisible();
    await screenshots(testInfo, 'sort-placed', host, ben);
    // From top to bottom, also in the space between the players.
    for (const page of [host, ben]) {
        expect(await bottomOf(list(page).first())).toBeLessThan(await bottomOf(list(page).last()));
        const bottomOfPlayers = await bottomOf(tile(page, 'Ben'));
        expect(await bottomOf(page.locator('.bm-sort-board'))).toBeGreaterThan(bottomOfPlayers - 2);
    }
    await button(host, 'Take back').click();
    await expect(list(ben)).toHaveText(['Alien1979']);

    // By dragging.
    const drag = (name: string, onto: string) =>
        host
            .getByRole('button', { name: `Choose ${name}` })
            .dragTo(host.locator('.bm-sort-list .bm-sort-item').filter({ hasText: onto }), {
                targetPosition: { x: 20, y: 3 },
            });
    await host.getByRole('button', { name: 'Choose Speed' }).click();
    await button(host, 'Put after Alien').click();
    await button(host, 'Reveal').click();
    await expect(tile(ben, 'Cleo')).toHaveAttribute('data-turn');
    await drag('Jaws', 'Alien');
    await button(host, 'Reveal').click();
    // The value is still hidden.
    await expect(list(ben)).toHaveText(['Jaws', 'Alien1979', 'Speed']);
    await host.getByRole('button', { name: 'Choose Up' }).click();
    await button(host, 'Put after Speed').click();
    await button(host, 'Reveal').click();

    await expect(host.getByText('Nobody gets points.')).toBeVisible();
    await screenshots(testInfo, 'sort-tied', host, ben);
    await button(host, 'Play tiebreaker items').click();
    await host.getByRole('button', { name: 'Choose Gravity' }).click();
    await button(host, 'Put between Speed and Up').click();
    await button(host, 'Reveal').click();
    await expect(host.getByText('Ben wins the round.')).toBeVisible();

    // Ben was lucky, and everything is shown.
    await button(host, 'Show the value of Jaws').click();
    await expect(list(ben).first()).toHaveText('Jaws1975');
    await button(host, 'Show the place of Gravity').click();
    await expect(list(ben).last()).toHaveText('Gravity2013');
    await expect(list(ben).nth(2)).toHaveText('Speed');
    await screenshots(testInfo, 'sort-decided', host, ben);
    await button(host, 'Finish round').click();
    await expect(list(ben).nth(2)).toHaveText('Speed1994');
    await expectPoints(ben, 'Ben', 1);
});

test('20 items with pictures can be sorted', async ({ openApp }, testInfo) => {
    const items = (image?: string) =>
        Array.from({ length: 20 }, (_, index) => ({
            text: `Film Number ${index + 1}`,
            value: 1990 + index,
            ...(image && { image }),
        }));
    const round = { kind: 'sort', unitType: 'year', direction: 'ascending', reference: 9 };
    const file = await turnsFile('many-items.battle', [
        { ...round, question: 'With pictures', items: items('film.svg') },
        { ...round, question: 'Only texts', items: items() },
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo']);
    const [ben] = players;
    if (!ben) throw new Error('There is no player');
    await ben.setViewportSize({ width: 1280, height: 720 });
    await host.setViewportSize({ width: 1280, height: 720 });
    for (const name of ['pictures', 'texts']) {
        await host.getByRole('button', { name: 'Choose Film Number 20' }).click();
        await button(host, 'Put after Film Number 10').click();
        await expect(ben.locator('.bm-sort-item[data-placed]')).toBeInViewport();
        await screenshots(testInfo, `many-${name}`, host, ben);
        await button(host, 'Reveal').click();
        await button(host, 'Strike').click();
        await button(host, 'Show everything').click();
        await screenshots(testInfo, `many-${name}-decided`, host, ben);
        await button(host, 'Finish round').click();
        if (name === 'pictures') await button(host, 'Next round').click();
    }
});

test('items to sort are created in the Creator', async ({ openApp }, testInfo) => {
    const page = await openApp('Creator');
    await createBattle(page, 'Turns');
    await button(page, 'Add game').click();
    await button(page, 'Taking turns').click();
    await page.getByRole('button', { name: 'Add round' }).click();
    await page.getByRole('textbox', { name: 'Question' }).fill('Films by their release');
    await button(page, 'Paste items').click();
    await page.getByRole('textbox', { name: 'Items' }).fill('Speed | 1994\nAlien | 1979\nJaws | 1975');
    await button(page, 'Add items').click();
    await expect(page.getByRole('textbox', { name: 'Value of Item 2' })).toHaveValue('1979');
    await expect(page.getByText('One from the middle is best, e.g. Alien.')).toBeVisible();
    await button(page, 'Start with Item 2').click();
    await expect(button(page, 'Item 2 is in the list from the beginning')).toBeVisible();
    await page
        .getByRole('switch', { name: 'Use tiebreaker items' })
        .or(page.getByRole('checkbox', { name: 'Use tiebreaker items' }))
        .first()
        .check();
    await expect(page.getByRole('textbox', { name: 'Tiebreaker item 3', exact: true })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 1700 });
    await page.screenshot({ path: testInfo.outputPath('sort-creator.png') });
});

test('values are matched with categories', async ({ openApp }, testInfo) => {
    const pair = (category: string, value: string) => ({
        category: { text: category },
        value: { text: value },
    });
    const file = await turnsFile('match.battle', [
        {
            kind: 'match',
            question: 'Which model belongs to which manufacturer?',
            categoryLabel: 'Manufacturer',
            pairs: [pair('Volkswagen', 'Golf'), pair('Opel', 'Corsa'), pair('Ford', 'Focus')],
            categoryBaits: [{ text: 'Fiat' }],
            valueBaits: [{ text: 'Civic' }, { text: 'Clio' }],
        },
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo']);
    const [ben] = players;
    if (!ben) throw new Error('There is no player');
    const category = (page: Page, name: string) =>
        page.locator('.bm-match-category').filter({ hasText: name });
    await expect(ben.getByText('1 bait', { exact: true })).toBeVisible();
    await expect(ben.getByText('2 baits', { exact: true })).toBeVisible();

    // By clicking, and the value can still be moved.
    await button(host, 'Choose Golf').press('Enter');
    await button(host, 'Put to Opel').press('Enter');
    await expect(category(ben, 'Opel')).toContainText('Golf');
    await button(host, 'Choose Golf').click();
    await button(host, 'Put to Volkswagen').click();
    await expect(category(ben, 'Opel')).not.toContainText('Golf');
    await screenshots(testInfo, 'match-placed', host, ben);
    await button(host, 'Edit').click();
    await host.screenshot({ path: testInfo.outputPath('match-edit.png') });
    await host.keyboard.press('Escape');
    await button(host, 'Reveal').click();
    await expect(category(ben, 'Volkswagen')).toHaveAttribute('data-solved');

    // By dragging. A bait is only a mistake, and nobody sees more.
    await button(host, 'Choose Civic').dragTo(category(host, 'Ford'));
    await expect(host.getByText('It is wrong.')).toBeVisible();
    await button(host, 'Reveal').click();
    await expect(ben.getByText('Out')).toBeVisible();
    await expect(ben.locator('.bm-match-values')).toContainText('Civic');
    await expect(ben.locator('[data-bait]')).toHaveCount(0);

    await button(host, 'Show the place of Corsa').click();
    await expect(category(ben, 'Opel')).toHaveAttribute('data-revealed');
    await expect(ben.locator('[data-bait]')).toHaveCount(0);
    await button(host, 'Show everything').click();
    await expect(ben.locator('[data-bait]')).toHaveCount(3);
    await screenshots(testInfo, 'match-decided', host, ben);
    await button(host, 'Finish round').click();
    await expectPoints(ben, 'Ben', 1);
});

test('20 pairs with 5 baits on each side can be matched', async ({ openApp }, testInfo) => {
    const item = (text: string, image?: string) => ({ text, ...(image && { image }) });
    const items = (count: number, name: string, image?: string) =>
        Array.from({ length: count }, (_, index) => item(`${name} ${index + 1}`, image));
    const round = (question: string, image?: string) => ({
        kind: 'match',
        question,
        pairs: items(20, 'Manufacturer', image).map((category, index) => ({
            category,
            value: item(`Long model name ${index + 1}`),
        })),
        categoryBaits: items(5, 'Other', image),
        valueBaits: items(5, 'Wrong model'),
    });
    const file = await turnsFile('many-pairs.battle', [
        round('Only texts'),
        round('With pictures', 'car.svg'),
    ]);
    const { host, players } = await startBattle(openApp, file, ['Ben', 'Cleo']);
    const [ben] = players;
    if (!ben) throw new Error('There is no player');
    for (const page of [host, ben]) await page.setViewportSize({ width: 1280, height: 720 });
    for (const name of ['texts', 'pictures']) {
        const last = host.locator('.bm-match-category').last();
        const title = await last.locator('.bm-item').first().innerText();
        await button(host, 'Choose Long model name 7').click();
        await button(host, `Put to ${title}`).click();
        // Everyone sees the latest change, also if they have not scrolled.
        await expect(ben.locator('.bm-match-category[data-placed]')).toBeInViewport();
        await screenshots(testInfo, `pairs-${name}`, host, ben);
        await button(host, 'Take back').click();
        await button(host, 'Strike').click();
        await button(host, 'Show everything').click();
        await screenshots(testInfo, `pairs-${name}-decided`, host, ben);
        await button(host, 'Finish round').click();
        if (name === 'texts') await button(host, 'Next round').click();
    }
});

test('pairs are created in the Creator', async ({ openApp }, testInfo) => {
    const page = await openApp('Creator');
    await createBattle(page, 'Turns');
    await button(page, 'Add game').click();
    await button(page, 'Taking turns').click();
    await page.getByRole('button', { name: 'Add round' }).click();
    await page.getByRole('textbox', { name: 'Question' }).fill('Models and manufacturers');
    await page.getByRole('radio', { name: 'Match' }).check();
    await button(page, 'Paste pairs').click();
    await page
        .getByRole('textbox', { name: 'Pairs' })
        .fill('Volkswagen | Golf\nVolkswagen | Polo\nOpel | Corsa');
    await button(page, 'Add pairs').click();
    await expect(page.getByRole('textbox', { name: 'Value of Pair 2' })).toHaveValue('Polo');
    await page.getByRole('textbox', { name: 'Category bait 1' }).fill('Opel');
    await expect(page.getByText('A bait looks like a category with a partner.')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 1700 });
    await page.screenshot({ path: testInfo.outputPath('match-creator.png') });
    await page.setViewportSize({ width: 1280, height: 720 });
    for (const name of ['Defaults', 'Inheritance']) {
        await button(page, name).click();
        await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
    }
});

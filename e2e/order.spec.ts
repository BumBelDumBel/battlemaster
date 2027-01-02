import type { Page } from '@playwright/test';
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
} from './support/app.ts';
import { battleFile } from './support/battles.ts';

const FILMS = ['Jaws', 'Alien', 'Speed', 'Up'];
const YEARS = ['1975', '1979', '1994', '2009'];

/** Moves the items with the keyboard until they are in the given order. */
async function sort(page: Page, films: readonly string[]) {
    for (const [place, film] of films.entries()) {
        const item = page.getByRole('button', { name: new RegExp(`: ${film}, place`) });
        for (;;) {
            const current = Number(/place (\d)/.exec((await item.getAttribute('aria-label')) ?? '')?.[1]);
            if (current === place + 1) break;
            await item.press('ArrowUp');
            await expect(item).toHaveAttribute('aria-label', new RegExp(`place ${current - 1}$`));
        }
    }
}

test('items are put in order, and the result is revealed place by place', async ({ openApp }, testInfo) => {
    const items = (films: readonly string[], image?: string) =>
        films.map((text, index) => ({ text, detail: YEARS[index], ...(image && { image }) }));
    const file = await battleFile('order.battle', [
        [
            {
                question: 'Sort these films by their release.',
                answerType: { type: 'order', items: items(FILMS), startLabel: 'oldest', endLabel: 'newest' },
            },
            {
                question: 'And now with pictures.',
                answerType: {
                    type: 'order',
                    items: items(FILMS, 'film.svg'),
                    points: { strategy: 'each', correct: 1 },
                },
            },
        ],
    ]);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    for (const player of [ben, cleo]) {
        await join(player, code, file);
        await getReady(player);
    }
    await button(host, 'Start battle').click();
    await startFirstRound(host);
    const shot = async (name: string) => {
        await host.screenshot({ path: testInfo.outputPath(`${name}-host.png`) });
        await ben.screenshot({ path: testInfo.outputPath(`${name}-player.png`) });
    };

    await expect(ben.getByText('oldest')).toBeVisible();
    // Both see the same order.
    const order = await ben.locator('.bm-order-item').allTextContents();
    await expect(cleo.locator('.bm-order-item')).toHaveText(order);
    // Dragging something to the end must not cause a scrollbar.
    const list = ben.locator('.bm-order ol');
    const last = ben.locator('.bm-order-item').last();
    await ben.locator('.bm-order-item').first().hover();
    await ben.mouse.down();
    const box = await last.boundingBox();
    if (!box) throw new Error('The last item is not visible');
    await ben.mouse.move(box.x + 50, box.y + box.height - 8);
    await ben.mouse.move(box.x + 60, box.y + box.height - 5);
    await expect(last).toHaveAttribute('data-target', 'after');
    expect(await list.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
    await shot('dragging');
    await ben.mouse.up();
    await sort(ben, FILMS);
    await shot('order');
    await button(ben, 'Log in answer').click();
    await expect(ben.getByText('Your order is logged in.')).toBeVisible();

    // Cleo does nothing, which is an answer as well.
    await button(host, 'Close answering').click();
    await expect(ben.locator('.bm-order-table tbody tr')).toHaveCount(4);
    await button(host, 'Reveal the answer of Ben').click();
    await button(host, 'Reveal all players').click();
    await expect(ben.locator('.bm-order-table tbody')).not.toContainText('Jaws');
    await button(host, 'Reveal place 1').last().click();
    await expect(ben.locator('.bm-order-table tbody tr').first()).toContainText('Jaws1975');
    await host.waitForTimeout(400);
    await shot('table');
    await button(host, 'Reveal all places').click();
    await expectPoints(cleo, 'Ben', 1);
    await shot('solution');

    await button(host, 'Next round').click();
    await expect(ben.locator('.bm-order-item img').first()).toBeVisible();
    // The first one is dragged to the end.
    const [first] = await ben.locator('.bm-order-item').allTextContents();
    await ben.locator('.bm-order-item').first().dragTo(ben.locator('.bm-order-item').last());
    await expect(ben.locator('.bm-order-item').last()).toHaveText(first ?? '');
    await shot('pictures');
    await button(host, 'Close answering').click();
    await button(host, 'Reveal all players').click();
    for (const place of [4, 3, 2]) await button(host, `Reveal place ${place}`).first().click();
    await shot('picture-table');
});

test('an order can be edited', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Order');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    await page.getByRole('radio', { name: 'Put in order' }).check();
    for (const [index, film] of FILMS.entries()) {
        await page.getByLabel(`Item ${index + 1}`, { exact: true }).fill(film);
        await page.getByLabel(`Value: Item ${index + 1}`).fill(YEARS[index] ?? '');
    }
    await page.getByLabel('First place means').fill('oldest');
    await button(page, 'Move: Item 1').press('ArrowDown');
    await expect(page.getByLabel('Item 2', { exact: true })).toHaveValue('Jaws');
    await expect(page.getByLabel('Value: Item 2')).toHaveValue('1975');
    await page.getByLabel('Item 1', { exact: true }).fill('Jaws');
    await expect(page.getByText('Two items are the same', { exact: false }).first()).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('editor.png') });
});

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

const CELLS = [
    {
        image: 'tower.svg',
        answer: 'Tower | Eiffel Tower',
        answerMedia: [{ type: 'image', value: 'tower.svg' }],
    },
    { text: 'France', answer: 'Paris' },
    { text: 'Italy', answer: 'Rome | Roma' },
    { image: 'bridge.svg', text: 'Where is it?', answer: 'London' },
    { text: 'Spain', answer: 'Madrid' },
];

test('a board is filled, and revealed cell by cell', async ({ openApp }, testInfo) => {
    const file = await battleFile('field.battle', [
        [
            {
                question: 'What is it?',
                answerType: {
                    type: 'field',
                    columns: 3,
                    cells: CELLS,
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

    await expect(ben.locator('.bm-field-cell[data-covered]')).toHaveCount(5);
    await expect(ben.getByText('France')).toBeHidden();
    await shot('covered');
    await button(host, 'Start').click();

    // The keyboard only stops at the answers.
    const answer = (number: number) => ben.getByLabel(`Answer for cell ${number}`);
    await expect(answer(1)).toBeFocused();
    await ben.keyboard.type('eiffel tower');
    await ben.keyboard.press('Tab');
    await expect(answer(2)).toBeFocused();
    await ben.keyboard.type('Pariss');
    await ben.keyboard.press('Enter');
    await expect(answer(3)).toBeFocused();
    await ben.keyboard.press('Shift+Tab');
    await expect(answer(2)).toBeFocused();
    // From one end to the other.
    await answer(1).focus();
    await ben.keyboard.press('Shift+Tab');
    await expect(answer(5)).toBeFocused();
    await ben.keyboard.press('Tab');
    await expect(answer(1)).toBeFocused();
    await shot('typing');

    await button(ben, 'Enlarge cell 3').click();
    await expect(answer(3)).toBeFocused();
    await expect(answer(1)).toHaveCount(0);
    await ben.keyboard.type('Roma');
    await shot('large');
    await ben.keyboard.press('Tab');
    await expect(answer(4)).toBeFocused();
    await ben.keyboard.press('Shift+Tab');
    await expect(answer(3)).toHaveValue('Roma');
    await ben.keyboard.press('Escape');
    await expect(answer(3)).toBeFocused();
    await expect(answer(1)).toHaveValue('eiffel tower');

    await cleo.getByLabel('Answer for cell 2').fill('Lyon');
    await expect(cleo.locator('.bm-answer', { hasText: '3' })).toBeVisible();
    await button(host, 'Close answering').click();
    await expect(button(host, 'Finish round')).toHaveCount(0);
    await shot('closed');

    // Nothing invisible above the players covers the lowest cells.
    for (const number of [4, 5]) {
        const box = await host
            .locator('.bm-field-cell')
            .nth(number - 1)
            .boundingBox();
        if (!box) throw new Error(`Cell ${number} is not visible`);
        for (let x = 5; x < box.width; x += 15) {
            const [left, top] = [box.x + x, box.y + box.height - 8];
            const isFree = await host.evaluate(
                ([a = 0, b = 0]) => document.elementFromPoint(a, b)?.closest('.bm-field-cell') !== null,
                [left, top],
            );
            expect(isFree, `cell ${number} at ${x}`).toBe(true);
        }
    }

    // First only the cell, then the answers, and then the solution.
    await button(host, 'Next').click();
    await expect(cleo.locator('.bm-field-large')).toBeVisible();
    const tower = cleo.locator('.bm-answer', { hasText: 'eiffel tower' });
    await expect(host.locator('.bm-field-solution')).toHaveText('Tower');
    await shot('opened');
    await expect(tower).toHaveCount(0);
    await button(host, 'Reveal answers').click();
    await expect(tower).toBeVisible();
    await shot('answers');
    await expect(tower).not.toHaveAttribute('data-correct');
    await expect(cleo.locator('.bm-field-solution')).toHaveCount(0);
    await button(host, 'Reveal solution').click();
    await expect(cleo.locator('.bm-field-solution')).toHaveText('Tower');
    await expect(tower).toHaveAttribute('data-correct');
    await shot('tower');
    await button(host, 'Next').click();
    await button(host, 'Reveal answers').click();
    await button(host, 'Reveal solution').click();
    const paris = cleo.locator('.bm-answer', { hasText: 'Pariss' });
    await expect(paris).toHaveAttribute('data-wrong');
    await button(host, 'The answer of Ben is right').click();
    await expect(paris).toHaveAttribute('data-correct');
    await button(host, 'Back to the board').click();
    await expect(cleo.locator('.bm-field-cell[data-revealed]')).toHaveCount(2);
    await expect(ben.locator('.bm-field-cell[data-result="right"]')).toHaveCount(2);
    await expect(cleo.locator('.bm-field-cell[data-result="wrong"]')).toHaveCount(2);
    await shot('revealed');
    await button(host, 'Reveal all').click();
    await button(host, 'Finish round').click();
    await expectPoints(cleo, 'Ben', 3);
    await expectPoints(cleo, 'Cleo', 0);
    await shot('finished');
});

test('a board can be edited', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Board');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    await page.getByRole('radio', { name: 'Board', exact: true }).check();
    await button(page, 'Paste texts').click();
    await page.getByLabel('Cells as text').fill('France | Paris\nItaly | Rome | Roma\nSpain | Madrid');
    await button(page, 'Add cells').click();
    await expect(page.getByLabel('Solution: Cell 2', { exact: true })).toHaveValue('Rome | Roma');
    await expect(page.locator('.bm-field-cell')).toHaveCount(3);
    await page.getByRole('radio', { name: '2', exact: true }).check();
    await page.screenshot({ path: testInfo.outputPath('editor.png'), fullPage: true });
    await page.locator('.bm-field-grid').scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath('preview.png') });
});

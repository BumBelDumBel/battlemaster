import {
    button,
    chooseFile,
    createBattle,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
} from './support/app.ts';
import { battleFile, PICTURE_FILE } from './support/battles.ts';

test('hints follow each other, and are worth less and less', async ({ openApp }, testInfo) => {
    const file = await battleFile('hints.battle', [
        [
            {
                question: 'Which game is this?',
                answer: 'Ocarina of Time',
                answerType: {
                    type: 'hints',
                    hints: [
                        { text: 'It was released in 1998.' },
                        { image: 'sword.svg' },
                        { text: 'The title contains an instrument.', image: 'flute.svg' },
                        { text: 'Its hero wears green.' },
                    ],
                    stepSeconds: null,
                    buzzAgain: 'nextStep',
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
    const hints = ben.locator('.bm-hint');

    await expect(ben.getByText('4 points possible')).toBeVisible();
    // Nothing starts by itself.
    await expect(ben.getByText('The first hint comes as soon as the host starts.')).toBeVisible();
    await expect(hints).toHaveCount(0);
    await expect(button(ben, 'Buzz')).toBeDisabled();
    await expect(button(host, 'Next hint')).toHaveCount(0);
    await shot('waiting');
    await button(host, 'Show first hint').click();
    await expect(hints).toHaveText([/released in 1998/]);
    // The host already sees everything.
    await expect(host.locator('.bm-hint')).toHaveCount(4);
    await expect(host.locator('.bm-hint[data-next] img')).toBeVisible();

    await expect(ben.getByText('The host decides when the next hint comes.')).toBeVisible();

    await button(ben, 'Buzz').click();
    await button(host, 'Wrong').click();
    await expectPoints(cleo, 'Cleo', 1);
    await expect(button(ben, 'Buzz')).toBeDisabled();
    // A new hint must not cause a scrollbar for a moment.
    await ben.evaluate(() => {
        const list = document.querySelector('.bm-hints ol');
        const watch = () => {
            if (list && list.scrollHeight > list.clientHeight) document.body.dataset.scrolled = 'true';
            requestAnimationFrame(watch);
        };
        watch();
    });
    await button(host, 'Next hint').click();
    await expect(hints).toHaveCount(2);
    await expect(button(ben, 'Buzz')).toBeEnabled();
    await button(host, 'Next hint').click();
    await expect(hints).toHaveCount(3);
    await shot('hints');
    await expect(ben.locator('body')).not.toHaveAttribute('data-scrolled');

    // Enlarged, a picture uses most of the screen, but the buzzer stays visible.
    await ben.locator('.bm-hint').nth(2).getByRole('button', { name: 'Enlarge' }).click();
    const image = ben.locator('[data-enlarged] img');
    await expect.poll(async () => (await image.boundingBox())?.height ?? 0).toBeGreaterThan(450);
    await shot('enlarged');

    await button(ben, 'Buzz').click();
    await button(host, 'Correct').click();
    await expectPoints(cleo, 'Ben', 2);
    await expect(ben.locator('.bm-solution')).toHaveText('Ocarina of Time');
    // What would have come next is shown as well.
    await expect(hints).toHaveCount(4);
    await expect(ben.locator('.bm-hint[data-hidden]')).toHaveText([/wears green/]);
    await shot('solution');
});

test('hints can be edited with pictures, and reordered', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await createBattle(page, 'Hints');
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await button(page, 'Add round').click();
    await page.getByRole('radio', { name: 'Hints' }).check();
    await expect(page.getByLabel(/^Hint \d+$/)).toHaveCount(10);
    await page.getByLabel('Hint 1', { exact: true }).fill('First');
    await page.getByLabel('Hint 2', { exact: true }).fill('Second');
    await chooseFile(page, 'Picture: Hint 1', PICTURE_FILE);
    await expect(button(page, 'Picture: Hint 1').locator('img')).toBeVisible();

    await button(page, 'Move: Hint 1').press('ArrowDown');
    await expect(page.getByLabel('Hint 2', { exact: true })).toHaveValue('First');
    await expect(button(page, 'Picture: Hint 2').locator('img')).toBeVisible();
    await button(page, 'Remove: Hint 10').click();
    await expect(page.getByLabel(/^Hint \d+$/)).toHaveCount(9);
    await page.screenshot({ path: testInfo.outputPath('editor.png') });
    await button(page, 'Remove Picture: Hint 2').click();
    await expect(page.locator('ol img')).toHaveCount(0);
});

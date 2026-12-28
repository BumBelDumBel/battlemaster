import {
    answer,
    button,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
    tile,
} from './support/app.ts';
import { battleFile } from './support/battles.ts';

test('the new answer types, live points, timers and match point', async ({ openApp }, testInfo) => {
    const file = await battleFile('types.battle', [
        [
            { question: 'Yes?', answer: 'no', answerType: { type: 'yesNo' } },
            {
                question: 'Which are even?',
                answerType: {
                    type: 'multipleChoice',
                    pick: 'any',
                    options: [1, 2, 3, 4].map((n) => ({ text: `Number ${n}`, correct: n % 2 === 0 })),
                    timer: { start: 'first', seconds: 10, autoLogin: true },
                },
            },
            { question: 'Which color?', answer: '#FF0000', answerType: { type: 'color' } },
            {
                question: 'When?',
                answer: '2000-01-10',
                answerType: {
                    type: 'estimation',
                    unitType: 'date',
                    points: { strategy: 'ranked', closest: 1, bonus: 2 },
                },
            },
            {
                question: 'Name planets',
                answer: ['Mars', 'Venus'],
                answerType: {
                    type: 'multibuzzer',
                    points: { correct: 2, wrongEffect: 'lose', wrong: 1 },
                },
            },
        ],
    ]);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    await join(ben, code, file);
    await getReady(ben);
    await join(cleo, code, file);
    await getReady(cleo);
    await button(host, 'Start battle').click();
    // It is the only game, so both could win the battle with it.
    await expect(ben.locator('.bm-announcement-match-point')).toContainText('Ben and Cleo');
    await startFirstRound(host);
    const shot = async (name: string) => {
        for (const [who, page] of [
            ['host', host],
            ['player', ben],
        ] as const) {
            await page.screenshot({ path: testInfo.outputPath(`${name}-${who}.png`) });
        }
    };

    // Selecting is not enough, it has to be logged in.
    await button(ben, 'No').click();
    await expect(answer(host, 'Ben')).toHaveText('No');
    await button(ben, 'Yes').click();
    await button(ben, 'Log in answer').click();
    await button(cleo, 'No').click();
    await shot('yesno');
    await button(cleo, 'Log in answer').click();
    await button(host, 'Close answering').click();
    await button(host, 'Reveal solution').click();
    await expect(ben.getByText('Cleo gets the point')).toBeVisible();
    await button(host, 'Next round').click();

    // The timer of the first player closes answering, and also logs in what Cleo has chosen.
    await button(ben, /Number 2/).click();
    await button(ben, /Number 4/).click();
    await button(ben, 'Log in answer').click();
    await expect(cleo.locator('.bm-countdown-number')).toBeVisible();
    await button(cleo, /Number 1/).click();
    await shot('choice');
    await expect(cleo.locator('.bm-turn-glow')).toBeVisible();
    await expect(cleo.locator('.bm-turn-glow[data-ticking]')).toBeVisible({ timeout: 15_000 });
    await shot('ticking');
    // It stays red for one second, in which answers still count, and fades when answering is closed.
    await expect(cleo.locator('.bm-turn-glow[data-over]')).toBeVisible({ timeout: 15_000 });
    await expect(cleo.locator('.bm-countdown[data-over]')).toBeVisible();
    await shot('time-up');
    await expect(host.getByText('Answering is closed.')).toBeVisible({ timeout: 15_000 });
    await expect(cleo.locator('.bm-turn-glow[data-fading]')).toHaveCSS('opacity', '0');
    await expect(answer(host, 'Cleo')).toHaveText('A');
    await button(host, 'Reveal solution').click();
    await expect(ben.locator('.bm-option[data-correct]')).toHaveCount(2);
    await expect(cleo.getByText('Ben gets the point')).toBeVisible();
    await button(host, 'Next round').click();

    await ben.getByLabel('Your answer').fill('#fe0000');
    await button(ben, 'Log in answer').click();
    await cleo.getByLabel('Saturation and brightness').click();
    await expect(answer(host, 'Cleo')).toContainText('Distance');
    await shot('color');
    await button(cleo, 'Log in answer').click();
    await button(host, 'Close answering').click();
    await button(host, 'Reveal solution').click();
    await expect(answer(cleo, 'Ben')).toContainText('Distance: 1');
    await expect(answer(cleo, 'Ben')).toHaveCSS('background-color', 'rgb(254, 0, 0)');
    await expect(cleo.locator('.bm-solution')).toHaveCSS('background-color', 'rgb(255, 0, 0)');
    await expect(cleo.locator('.bm-solution')).toHaveCSS('color', 'rgb(0, 0, 0)');
    await shot('color-solved');
    await expectPoints(cleo, 'Ben', 2);
    await button(host, 'Next round').click();

    await ben.getByLabel('Your answer').fill('2000-01-10');
    await button(ben, 'Log in answer').click();
    await cleo.getByLabel('Your answer').fill('2000-01-12');
    await shot('date');
    await button(cleo, 'Log in answer').click();
    await button(host, 'Close answering').click();
    await button(host, 'Reveal solution').click();
    await expect(answer(ben, 'Cleo')).toContainText('2 days too late');
    await expect(ben.getByText('Ben +3')).toBeVisible();
    await expect(ben.locator('.bm-solution')).toHaveText('10 January 2000');
    await button(host, 'Next round').click();

    // Points change during the round, which only ends when the host closes it.
    await expect(tile(cleo, 'Ben')).toHaveAttribute('data-match-point', 'game');
    await expect(tile(cleo, 'Ben').locator('.bm-match-point-glow')).toBeVisible();
    await button(cleo, 'Buzz').click();
    await shot('multibuzzer');
    await host.getByLabel('Venus').check();
    await expectPoints(ben, 'Cleo', 3);
    await expect(ben.getByRole('list', { name: 'Found answers' })).toHaveText('Venus');
    await button(cleo, 'Buzz').click();
    await button(host, 'Wrong').click();
    await expectPoints(ben, 'Cleo', 2);
    await button(ben, 'Buzz').click();
    await button(host, 'Correct').click();
    await expectPoints(ben, 'Ben', 7);
    await button(host, 'Close round').click();
    await host.getByRole('dialog').getByRole('button', { name: 'Close round' }).click();
    await expect(ben.getByRole('list', { name: 'Solution' })).toContainText('Mars');
    await expect(cleo.getByText('Ben +2, Cleo +1')).toBeVisible();
    await shot('finished');
});

test('rounds inherit points and timers, and everything can be edited', async ({ openApp }, testInfo) => {
    const page = await openApp('Ada');
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill('Types');
    await button(page, 'Create new battle').click();
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    await page.getByLabel('Show the rules before the game').uncheck();
    await expect(page.getByLabel('Rules (optional)')).toBeDisabled();
    await button(page, 'Add round').click();
    await page.getByRole('radio', { name: 'Multiple choice' }).check();
    await page.getByRole('textbox', { name: 'Answer A' }).fill('Right');
    await page.getByRole('textbox', { name: 'Answer B' }).fill('Wrong');
    await page.getByRole('checkbox', { name: 'Correct' }).first().check();
    await button(page, 'Add answer').click();
    await button(page, 'Move answer C up').click();
    await expect(page.getByRole('textbox', { name: 'Answer C' })).toHaveValue('Wrong');
    await button(page, 'Remove answer B').click();
    const points = page.getByRole('radiogroup', { name: 'Points' });
    await expect(points.getByRole('radio', { name: 'Inherit' })).toBeChecked();
    await expect(page.getByText('Correct +1')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('creator-options.png') });

    // The types that are used are open.
    await button(page, 'Inheritance').click();
    const section = page.getByRole('region', { name: 'Multiple choice' });
    await expect(page.getByRole('region', { name: 'Color' }).getByLabel('Bonus if exact')).toBeHidden();
    await section.getByLabel('Correct answer').fill('5');
    await page.screenshot({ path: testInfo.outputPath('creator-inheritance.png') });
    await page.getByRole('button', { name: /^Round 1/ }).click();
    await expect(page.getByText('Correct +5')).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(page.getByRole('heading', { name: 'Inheritance' })).toBeVisible();
    await expect(section.getByLabel('Correct answer')).toHaveValue('1');

    // Own values start with the inherited ones, and what has no effect cannot be changed.
    await button(page, 'Add round').click();
    await points.getByRole('radio', { name: 'Own values' }).check();
    await expect(page.getByLabel('Correct answer')).toHaveValue('1');
    await expect(page.getByLabel('How many points')).toBeDisabled();
    await page.getByRole('radio', { name: 'Player loses points' }).check();
    await expect(page.getByLabel('How many points')).toBeEnabled();
    const banned = page.getByRole('checkbox', { name: 'Whoever answered wrongly may not buzz again' });
    await expect(banned).toBeEnabled();
    await page.getByRole('checkbox', { name: 'Open the buzzers again after a wrong answer' }).uncheck();
    await expect(banned).toBeDisabled();

    // Units: a filter becomes an own selection as soon as a single unit is changed.
    await page.getByRole('radio', { name: 'Estimation' }).check();
    await page.getByLabel('What is estimated').selectOption('Length');
    const units = page.getByRole('radiogroup', { name: 'Units for players' });
    await expect(units.getByRole('radio', { name: 'Only answer unit' })).toBeChecked();
    await units.getByRole('radio', { name: 'Imperial' }).check();
    const miles = page.getByRole('checkbox', { name: 'mi (miles)' });
    await expect(miles).toBeChecked();
    await miles.uncheck();
    await expect(units.getByRole('radio', { name: 'Own selection' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'ft (feet)' })).toBeChecked();
    await page.screenshot({ path: testInfo.outputPath('creator-units.png') });
    const solution = page.getByRole('textbox', { name: 'Answer', exact: true });
    await solution.pressSequentially('1.255');
    await expect(solution).toHaveValue('1.25');
    await solution.blur();
    await page.getByLabel('Maximum decimals').selectOption('Up to 1 decimal');
    await expect(
        page.getByText('The answer has more decimals than the maximum below.').first(),
    ).toBeVisible();
    await solution.press('End');
    await solution.press('Backspace');
    await expect(solution).toHaveValue('1.2');
    await expect(page.getByText('The answer has more decimals than the maximum below.')).toHaveCount(0);
    await page.getByLabel('What is estimated').selectOption('Date');
    await expect(units).toBeHidden();
    await expect(page.getByLabel('Maximum decimals')).toBeHidden();
    await page.getByLabel('Answer', { exact: true }).fill('1969-07-20');
    await page.getByRole('radio', { name: 'Yes / No' }).check();
    await page.getByRole('radio', { name: 'No', exact: true }).check();
    await expect(page.getByRole('radio', { name: 'No', exact: true })).toBeChecked();
});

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
    await page.getByLabel('Show before the game').uncheck();
    await expect(page.getByLabel('Rules (optional)')).toBeDisabled();
    await button(page, 'Add round').click();
    await page.getByRole('radio', { name: 'Multiple choice' }).check();
    await page.getByRole('textbox', { name: 'Answer A' }).fill('Right');
    await page.getByRole('textbox', { name: 'Answer B' }).fill('Wrong');
    await page.getByRole('checkbox', { name: 'Correct' }).first().check();
    await button(page, 'Add answer').click();
    const handle = (letter: string) => button(page, `Move answer ${letter}`);
    const texts = () =>
        page
            .locator('main li input[type=text]')
            .evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
    await handle('C').dragTo(handle('A'));
    expect(await texts()).toEqual(['', 'Right', 'Wrong']);
    await handle('A').dragTo(handle('C'));
    expect(await texts()).toEqual(['Right', 'Wrong', '']);
    // Each move can be undone on its own.
    await page.keyboard.press('Control+z');
    expect(await texts()).toEqual(['', 'Right', 'Wrong']);
    await handle('A').press('ArrowDown');
    expect(await texts()).toEqual(['Right', '', 'Wrong']);
    await expect(handle('B')).toBeFocused();
    await button(page, 'Remove answer B').click();
    const points = page.getByRole('radiogroup', { name: 'Points' });
    await expect(points.getByRole('radio', { name: 'Inherit' })).toBeChecked();
    await expect(page.getByText('Correct +1')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('creator-options.png') });

    // The types that are used are open.
    await button(page, 'Inheritance').click();
    const section = page.getByRole('region', { name: 'Multiple choice' });
    await expect(page.getByRole('region', { name: 'Color' }).getByLabel('Exact bonus')).toBeHidden();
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
    await expect(page.getByLabel('Amount')).toBeDisabled();
    await page.getByRole('radio', { name: 'Loses points' }).check();
    await expect(page.getByLabel('Amount')).toBeEnabled();
    const banned = page.getByRole('checkbox', { name: 'Player is out' });
    await expect(banned).toBeEnabled();
    await page.getByRole('checkbox', { name: 'Buzzers reopen' }).uncheck();
    await expect(banned).toBeDisabled();

    // Units: a filter becomes an own selection as soon as a single unit is changed.
    await page.getByRole('radio', { name: 'Estimation' }).check();
    await page.getByLabel('Quantity').selectOption('Length');
    const units = page.getByRole('radiogroup', { name: 'Player units' });
    await expect(units.getByRole('radio', { name: 'Same unit' })).toBeChecked();
    await units.getByRole('radio', { name: 'Imperial' }).check();
    const miles = page.getByRole('checkbox', { name: 'mi (miles)' });
    await expect(miles).toBeChecked();
    await miles.uncheck();
    await expect(units.getByRole('radio', { name: 'Custom' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'ft (feet)' })).toBeChecked();
    await page.screenshot({ path: testInfo.outputPath('creator-units.png') });
    const solution = page.getByRole('textbox', { name: 'Answer', exact: true });
    await solution.pressSequentially('1.255');
    await expect(solution).toHaveValue('1.25');
    await solution.blur();
    const decimals = page.getByLabel('Max. decimals');
    await decimals.press('ArrowDown');
    await expect(decimals).toHaveValue('1');
    await expect(page.getByText('The answer has more decimals than the maximum.').first()).toBeVisible();
    await solution.press('End');
    await solution.press('Backspace');
    await expect(solution).toHaveValue('1.2');
    await expect(page.getByText('The answer has more decimals than the maximum.')).toHaveCount(0);
    // One more than 10 is no limit.
    await decimals.fill('10');
    await decimals.press('ArrowUp');
    await expect(decimals).toHaveValue('∞');
    await decimals.press('ArrowDown');
    await expect(decimals).toHaveValue('10');
    await page.getByLabel('Quantity').selectOption('Date');
    await expect(units).toBeHidden();
    await expect(page.getByLabel('Max. decimals')).toBeHidden();
    await page.getByLabel('Answer', { exact: true }).fill('1969-07-20');
    await page.getByRole('radio', { name: 'Yes / No' }).check();
    await page.getByRole('radio', { name: 'No', exact: true }).check();
    await expect(page.getByRole('radio', { name: 'No', exact: true })).toBeChecked();
});

test('nothing moves when something is chosen, and only the page scrolls', async ({ openApp }) => {
    const page = await openApp('Ada');
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill('Still');
    await button(page, 'Create new battle').click();

    /** Chooses everything there is, and compares the places of all controls and headings. */
    const chooseAll = async (isExcluded: RegExp) => {
        const places = () =>
            page.locator('main').evaluate((main) =>
                [...main.querySelectorAll('h2, h3, input, textarea, select, button')]
                    .map((element) => {
                        const { x, y } = element.getBoundingClientRect();
                        return `${element.tagName} ${Math.round(x)} ${Math.round(y)}`;
                    })
                    .join('\n'),
            );
        const choices = page
            .locator('main')
            .locator('input[type=radio]:visible, input[type=checkbox]:visible');
        const count = await choices.count();
        expect(count).toBeGreaterThan(2);
        for (const index of Array.from({ length: count }, (_, i) => i)) {
            const choice = choices.nth(index);
            const group = await choice.evaluate(
                (input) =>
                    input.closest('[role=radiogroup]')?.parentElement?.textContent ??
                    input.parentElement?.textContent ??
                    '',
            );
            if (isExcluded.test(group) || (await choice.isDisabled())) continue;
            await choice.scrollIntoViewIfNeeded();
            const before = await places();
            await choice.click();
            expect(await places(), group).toBe(before);
        }
        // Everything outside of the page fits into the window.
        expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0);
    };

    await chooseAll(/^Win condition/);
    await button(page, 'Add game').click();
    await button(page, 'Simple question-answer').click();
    // The title of the page changes with it.
    await chooseAll(/^Win condition|^Tiebreaker/);
    await button(page, 'Defaults').click();
    await chooseAll(/^Answer type|^Points|^Timer/);
    await button(page, 'Inheritance').click();
    await page.locator('summary').first().click();
    await chooseAll(/^Answer type/);
    await button(page, 'Add round').click();
    for (const type of ['Buzzer', 'Yes / No', 'Multiple choice', 'Estimation']) {
        await page.getByRole('radio', { name: type, exact: true }).check();
        if (type === 'Estimation') await page.getByLabel('Quantity').selectOption('Length');
        for (const name of ['Points', 'Timer']) {
            const group = page.getByRole('radiogroup', { name, exact: true });
            await group.getByRole('radio', { name: 'Own values' }).check();
        }
        // Problems are shown, and disappear when something is chosen.
        await page.getByRole('textbox', { name: 'Question' }).focus();
        await page.getByRole('textbox', { name: 'Answer hint (optional)' }).focus();
        await chooseAll(/^Answer type|^Points|^Timer|^Tiebreaker/);
    }
});

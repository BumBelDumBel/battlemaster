import {
    button,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
} from './support/app.ts';
import { battleFile } from './support/battles.ts';

test('a tolerance grows until someone is close enough', async ({ openApp }, testInfo) => {
    const file = await battleFile('tolerance.battle', [
        [
            {
                question: 'When was the first email sent?',
                answer: 1971,
                answerType: {
                    type: 'tolerance',
                    unitType: 'year',
                    steps: [0, 1, 3, 10],
                    stepSeconds: 5,
                    start: 'manual',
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
    const tolerance = ben.locator('.bm-tolerance-current');

    // Everyone can buzz before it grows. What the host types is not visible for anyone else.
    await expect(tolerance).toHaveText('± 0 years');
    await expect(host.getByText('Accepted now: 1971')).toBeVisible();
    await button(ben, 'Buzz').click();
    await expect(host.getByLabel('What was said')).toBeFocused();
    await host.keyboard.type('1974');
    await shot('guess');
    // The button already says what the app will decide.
    await expect(button(host, 'Check: wrong')).toBeVisible();
    await host.keyboard.press('Enter');
    await expect(host.locator('.bm-guess')).toHaveText('Ben1974');
    await expectPoints(cleo, 'Cleo', 1);
    await expect(cleo.locator('.bm-guess')).toHaveCount(0);
    await expect(ben.getByText('1974')).toHaveCount(0);

    // Ben has to wait for the next step, which comes by itself.
    await expect(button(ben, 'Buzz')).toBeDisabled();
    await expect(ben.getByText('You can buzz again after the next step.')).toBeVisible();
    await button(host, 'Start growth').click();
    await shot('growing');
    await expect(tolerance).toHaveText('± 1 year');
    await expect(button(ben, 'Buzz')).toBeEnabled();
    await host.getByLabel('Go on after 5 seconds').uncheck({ force: true });
    await button(host, 'Next step').click();
    await expect(tolerance).not.toHaveText('± 1 year');
    await button(ben, 'Buzz').click();
    await host.getByLabel('What was said').fill('1974');
    await button(host, 'Check: correct').click();

    await expect(ben.locator('.bm-solution')).toHaveText('1971');
    await expect(ben.locator('.bm-guess').last()).toHaveText('Ben19743 years too late');
    await expect(ben.getByText(/Ben/).filter({ hasText: 'get the point' })).toBeVisible();
    await shot('solution');
});

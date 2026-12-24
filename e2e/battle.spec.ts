import type { Page } from '@playwright/test';
import {
    button,
    buzz,
    chooseFile,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    putFile,
    readFile,
    readJoinCode,
    startFirstRound,
    test,
    tile,
} from './support/app.ts';
import { battleFile, BUZZER, exampleBattle, INPUT, METERS } from './support/battles.ts';

const inParallel = (pages: readonly Page[], action: (page: Page, index: number) => Promise<void>) =>
    Promise.all(pages.map(action));

test('a battle with all answer types is played to the end', async ({ openApp }) => {
    const file = await battleFile('test.battle', [
        [
            { question: 'Who?', answer: 'Me', answerType: BUZZER },
            { question: 'Capital of France?', answer: 'Paris', answerType: INPUT },
        ],
        [{ question: 'How high?', answer: 100, answerType: METERS }],
    ]);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    await expect(button(host, 'Start battle')).toBeDisabled();
    await join(ben, code, file);
    await getReady(ben);
    // The code may be typed in lower case and with spaces.
    await join(cleo, ` ${code.toLowerCase().slice(0, 3)} ${code.toLowerCase().slice(3)}`, file);
    await expect(button(host, 'Start battle')).toBeDisabled();
    await getReady(cleo);
    await button(host, 'Start battle').click();

    await inParallel([host, ben, cleo], (page) =>
        expect(page.locator('.bm-announcement-name')).toHaveText('Game A'),
    );

    // Nobody sees the question before the host has explained the game.
    await expect(ben.getByText('Buzzer: be the first to buzz')).toBeVisible({ timeout: 15_000 });
    await expect(ben.getByText('Typed answer: everyone types')).toBeVisible();
    await inParallel([host, ben, cleo], (page) => expect(page.getByText('Who?')).toBeHidden());
    await startFirstRound(host);

    // Buzzer: a wrong answer, and then the other player gets the chance.
    await expect(host.getByText('Round 1 of 2')).toBeVisible();
    await expect(button(host, 'Next round')).toBeHidden();
    await buzz(host, ben, 'Wrong');
    await expect(ben.getByText('You already answered wrongly.')).toBeVisible();
    await expect(button(ben, 'Buzz')).toBeDisabled();
    await expect(button(cleo, 'Buzz')).toBeEnabled();
    await cleo.keyboard.press('Space');
    await expect(cleo.getByText('Your turn!')).toBeVisible();
    await expect(ben.getByText('Cleo has buzzed')).toBeVisible();
    await expect(ben.getByText('Solution')).toBeHidden();
    await button(host, 'Correct').click();
    await expect(ben.getByText('Cleo gets the point')).toBeVisible();
    await expect(ben.locator('.bm-solution')).toContainText('Me');
    await inParallel([host, ben, cleo], (page) => expectPoints(page, 'Cleo', { round: 1, battle: 0 }));
    await button(host, 'Next round').click();

    // Typed answers: the host decides, and can overrule the suggestion.
    await ben.getByLabel('Your answer').fill('  paris ');
    await button(ben, 'Log in answer').click();
    await expect(ben.getByText('You answered:')).toBeVisible();
    await expect(tile(cleo, 'Ben')).toContainText('Answered');
    await expect(cleo.getByText('paris')).toBeHidden();
    await cleo.getByLabel('Your answer').fill('Pariss');
    await cleo.getByLabel('Your answer').press('Enter');
    await expect(host.getByText('Everyone has answered.')).toBeVisible();
    await button(host, 'Close answering').click();
    await expect(button(host, 'Mark the answer of Ben as correct')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(host, 'Mark the answer of Cleo as wrong')).toHaveAttribute('aria-pressed', 'true');
    await button(host, 'Mark the answer of Cleo as correct').click();
    await button(host, 'Confirm').click();
    await expect(ben.getByText('Ben and Cleo get the point')).toBeVisible();
    await expectPoints(ben, 'Cleo', { round: 2 });
    await expectPoints(ben, 'Ben', { round: 1 });
    await button(host, 'Finish game').click();
    await inParallel([host, ben], (page) => expect(page.getByText('Cleo wins Game A')).toBeVisible());
    await button(host, 'Start next game').click();
    await startFirstRound(host);

    // Estimation in different units: 0.09 km is closer to 100 m than 120 m.
    await expect(ben.getByText('How high?')).toBeVisible({ timeout: 15_000 });
    await ben.getByLabel('Unit').selectOption({ label: 'Kilometers (km)' });
    await ben.getByLabel('Your answer').pressSequentially('0.09');
    await button(ben, 'Log in answer').click();
    await cleo.getByLabel('Your answer').pressSequentially('120');
    await button(cleo, 'Log in answer').click();
    await button(host, 'Close answering').click();
    await expect(host.locator('.bm-answer').first()).toContainText('Ben');
    await button(host, 'Confirm').click();
    await expectPoints(cleo, 'Ben', { round: 1, battle: 0 });
    await button(host, 'Finish game').click();

    // The second game counts two points.
    await inParallel([host, ben, cleo], (page) =>
        expect(page.getByText('Ben wins the battle!')).toBeVisible(),
    );
    await button(ben, 'Back to main menu').click();
    await expect(button(ben, /^Join/)).toBeVisible();
});

test('a tie for the win is only decided when the host finishes the battle', async ({ openApp }) => {
    const file = await battleFile('test.battle', [[{ question: 'Who?', answer: 'Me', answerType: BUZZER }]]);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const pages = [host, ben, cleo];
    /** Host and players are always there, for everyone. */
    const expectEveryone = () =>
        inParallel(pages, async (page) => {
            await expect(page.locator('.bm-host-tile')).toContainText('Host');
            await expect(page.locator('.bm-host-tile .bm-avatar')).toBeInViewport({ ratio: 1 });
            for (const name of ['Ben', 'Cleo']) {
                await expect(tile(page, name).locator('.bm-avatar')).toBeInViewport({ ratio: 1 });
            }
        });

    const code = await openLobby(host, file);
    await inParallel([ben, cleo], async (page) => {
        await join(page, code, file);
        await getReady(page);
    });
    await expectEveryone();
    await button(host, 'Start battle').click();
    await expect(ben.locator('.bm-announcement-name')).toBeVisible();
    await expectEveryone();
    await expect(button(host, 'Start round 1')).toBeVisible({ timeout: 15_000 });
    await expectEveryone();
    await startFirstRound(host);
    await expect(button(ben, 'Buzz')).toBeEnabled();
    await expectEveryone();
    await button(host, 'End round without a point').click();
    await button(host, 'Finish game').click();
    await expect(host.getByRole('dialog', { name: 'Tie in this game' })).toBeVisible();
    await button(host, 'All of them win').click();

    await expect(ben.getByText(/(Ben and Cleo|Cleo and Ben) win Game A/)).toBeVisible();
    await expectEveryone();
    await expect(host.getByRole('dialog')).toBeHidden();
    await button(host, 'Finish battle').click();
    const dialog = host.getByRole('dialog', { name: 'Tie for the win' });
    await dialog.getByRole('button', { name: 'Back' }).click();
    await expect(dialog).toBeHidden();
    await button(host, 'Finish battle').click();
    await button(host, 'Cleo wins').click();
    await inParallel(pages, (page) => expect(page.getByText('Cleo wins the battle!')).toBeVisible());
    await expectEveryone();

    // The code of a battle that is over is not offered anymore.
    await button(ben, 'Back to main menu').click();
    await button(ben, /^Join/).click();
    await expect(ben.getByLabel('Join code')).toHaveValue('');
});

test('the top bar hides during the battle', async ({ openApp }) => {
    const file = await battleFile('test.battle', [[{ question: 'Who?', answer: 'Me', answerType: BUZZER }]]);
    const [host, ben] = await Promise.all([openApp('Host'), openApp('Ben')]);
    const code = await openLobby(host, file);
    await join(ben, code, file);
    await getReady(ben);
    const bar = (page: Page) => page.locator('.bm-top-bar');
    await expect(bar(ben)).toBeInViewport({ ratio: 1 });
    await button(host, 'Start battle').click();

    await inParallel([host, ben], async (page) => {
        await page.mouse.move(800, 450);
        await expect(bar(page)).not.toBeInViewport();
        await page.mouse.move(800, 1);
        await expect(bar(page)).toBeInViewport({ ratio: 1 });
        // It also stays while using it.
        await page.getByLabel('Volume').click();
        await page.mouse.move(800, 30);
        await expect(bar(page)).toBeInViewport({ ratio: 1 });
        await page.mouse.move(800, 450);
        await expect(bar(page)).not.toBeInViewport();

        await page.mouse.move(800, 1);
        await bar(page).getByRole('button', { name: 'Back' }).click();
        await button(page, 'Cancel').click();
        await page.mouse.move(800, 450);
        await expect(bar(page)).not.toBeInViewport();
    });
    await expect(ben.locator('.bm-ping')).toHaveText(/^\d+ ms$/);
    await expect(ben.locator('.bm-ping')).toBeInViewport({ ratio: 1 });
    await expect(host.locator('.bm-ping')).toHaveCount(0);
});

test('a player who reloads the page is back in the running round', async ({ openApp }) => {
    const file = await battleFile('test.battle', [
        [
            { question: 'First?', answer: 'x', answerType: BUZZER },
            { question: 'Second?', answer: 'y', answerType: INPUT },
        ],
    ]);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    await inParallel([ben, cleo], async (page) => {
        await join(page, code, file);
        await getReady(page);
    });
    await button(host, 'Start battle').click();
    await startFirstRound(host);
    await expect(button(ben, 'Buzz')).toBeEnabled({ timeout: 15_000 });
    await buzz(host, ben, 'Correct');
    await button(host, 'Next round').click();
    await ben.getByLabel('Your answer').fill('my answer');
    await button(ben, 'Log in answer').click();
    await expect(ben.getByText('You answered: my answer')).toBeVisible();

    await ben.reload();
    await expect(tile(host, 'Ben')).toContainText('Not connected');
    // Neither the code nor the file have to be entered again.
    await button(ben, /^Join/).click();
    await expect(ben.getByLabel('Join code')).toHaveValue(code);
    await button(ben, 'Join').click();
    await expect(ben.getByText('You answered: my answer')).toBeVisible();
    await expectPoints(ben, 'Ben', { round: 1 });
    await expect(tile(host, 'Ben')).not.toContainText('Not connected');

    // Someone who was not part of the battle is refused.
    const stranger = await openApp('Stranger');
    await join(stranger, code);
    await expect(stranger.getByText('This battle is already running')).toBeVisible();

    // The same name from an unknown browser needs the permission of the host.
    await cleo.context().close();
    const newCleo = await openApp('Cleo');
    await expect(tile(host, 'Cleo')).toContainText('Not connected', { timeout: 20_000 });
    await join(newCleo, code);
    await button(host, 'Yes, let them in').click();
    await chooseFile(newCleo, 'Choose .battle file', file);
    await expect(newCleo.getByText('Second?')).toBeVisible();
});

test('the host can resume the battle from the progress file after a reload', async ({ openApp }) => {
    const file = await battleFile('test.battle', [
        [
            { question: 'First?', answer: 'x', answerType: BUZZER },
            { question: 'Second?', answer: 'y', answerType: BUZZER },
        ],
    ]);
    const [host, ben] = await Promise.all([openApp('Host', { savesFiles: true }), openApp('Ben')]);
    await putFile(host, file);
    await button(host, /^Host/).click();
    await chooseFile(host, 'Choose .battle file', file.name);
    await expect(button(host, 'Open lobby')).toBeDisabled();
    await button(host, 'Choose location').click();
    await button(host, 'Open lobby').click();
    const code = await readJoinCode(host);
    await join(ben, code, file);
    await getReady(ben);
    await button(host, 'Start battle').click();
    await startFirstRound(host);
    await expect(button(ben, 'Buzz')).toBeEnabled({ timeout: 15_000 });
    await buzz(host, ben, 'Correct');
    await button(host, 'Next round').click();
    await expect(ben.getByText('Second?')).toBeVisible();
    const saved = JSON.parse((await readFile(host, 'Test battle.bpg')).toString()) as Record<string, unknown>;
    expect(saved).toMatchObject({ formatVersion: 1, currentGame: { index: 0, roundIndex: 1 } });

    host.once('dialog', (dialog) => void dialog.accept());
    await host.reload();
    await expect(ben.getByText('Trying to reconnect')).toBeVisible({ timeout: 20_000 });

    await button(host, /^Host/).click();
    await chooseFile(host, 'Choose .battle file', file.name);
    await chooseFile(host, 'Choose .bpg file', 'Test battle.bpg');
    await expect(host.getByText('The battle continues with Ben.')).toBeVisible();
    await button(host, 'Open lobby and resume').click();
    expect(await readJoinCode(host)).toBe(code);
    await expect(tile(host, 'Ben')).not.toContainText('Not connected', { timeout: 20_000 });
    await expect(button(host, 'Resume battle')).toBeDisabled();
    await getReady(ben);
    await button(host, 'Resume battle').click();
    await expect(ben.getByText('It continues with round 2 of 2.')).toBeVisible({ timeout: 15_000 });
    await startFirstRound(host);

    await expect(ben.getByText('Second?')).toBeVisible({ timeout: 20_000 });
    await expectPoints(ben, 'Ben', { round: 1 });
    await buzz(host, ben, 'Correct');
    await expectPoints(host, 'Ben', { round: 2 });
    await button(host, 'Finish game').click();
    await expect(ben.getByText('Ben wins the battle!')).toBeVisible();
});

test('a player with a different battle file cannot get ready', async ({ openApp }) => {
    const games = (answer: string) => [[{ question: 'Who?', answer, answerType: BUZZER }]];
    const file = await battleFile('test.battle', games('Me'));
    const otherFile = await battleFile('test.battle', games('You'));
    const [host, ben] = await Promise.all([openApp('Host'), openApp('Ben')]);
    const code = await openLobby(host, file);
    await join(ben, code, otherFile);
    await expect(ben.getByText('This is not the same file the host uses.')).toBeVisible();
    await expect(button(ben, "I'm ready")).toBeHidden();
    await expect(tile(host, 'Ben')).toContainText('File missing');
    await expect(button(host, 'Start battle')).toBeDisabled();

    await chooseFile(ben, 'Choose .battle file', file);
    await getReady(ben);
    await expect(button(host, 'Start battle')).toBeEnabled();
});

test('joining with a wrong code explains what to do', async ({ openApp }) => {
    const page = await openApp('Ben');
    await join(page, 'ABC');
    await expect(page.getByText('A code has 6 letters and digits')).toBeVisible();
    await button(page, 'Cancel').click();
    await join(page, 'ABCDEF');
    await expect(page.getByText('There is no battle with this code.')).toBeVisible({ timeout: 20_000 });
});

test('eight players play the example battle', async ({ openApp }, testInfo) => {
    test.setTimeout(180_000);
    const file = await exampleBattle();
    const names = ['Ada', 'Ben', 'Cleo', 'Dimitri', 'Esra', 'Finn', 'Greta', 'Maximilian the First'];
    const [host, ...players] = await Promise.all(['Quizmaster', ...names].map((name) => openApp(name)));
    const [ada, ben, cleo] = players;
    if (!host || !ada || !ben || !cleo) throw new Error('Missing players');
    const screenshot = async (name: string) => {
        await host.screenshot({ path: testInfo.outputPath(`${name}-host.png`) });
        await ada.screenshot({ path: testInfo.outputPath(`${name}-player.png`) });
    };
    const isPlaying = (page: Page, kind: 'video' | 'audio') =>
        page.locator(kind).evaluate((media: HTMLMediaElement) => !media.paused && media.currentTime > 0);

    const code = await openLobby(host, file);
    await inParallel(players, async (page) => {
        await join(page, code, file);
        await getReady(page);
    });
    await screenshot('1-lobby');
    await button(host, 'Start battle').click();
    await expect(ada.locator('.bm-announcement-name')).toHaveText('Quick on the buzzer');
    await screenshot('2-announcement');
    await expect(button(host, 'Start round 1')).toBeVisible({ timeout: 20_000 });
    await screenshot('2-intro');
    await startFirstRound(host);

    // Round 1: everyone buzzes at the same time, and exactly one is first.
    await inParallel(players, (page) => expect(button(page, 'Buzz')).toBeEnabled({ timeout: 20_000 }));
    await inParallel(players, (page) => button(page, 'Buzz').dispatchEvent('pointerdown', { button: 0 }));
    await expect(button(host, 'Correct')).toBeVisible();
    await screenshot('3-buzzed');
    await expect(host.locator('.bm-player-tile[data-buzzed]')).toHaveCount(1);
    await button(host, 'Wrong').click();
    await button(host, 'End round without a point').click();
    await button(host, 'Next round').click();

    // Round 2: a picture.
    await expect(ada.getByRole('img', { name: 'Picture' })).toBeVisible();
    await screenshot('4-picture');
    await buzz(host, ada, 'Correct');
    await button(host, 'Next round').click();

    // Round 3: music that plays for everyone.
    await expect(ada.locator('audio')).toBeAttached();
    await button(host, 'Play').click();
    await inParallel([host, ada, cleo], async (page) => {
        await expect.poll(() => isPlaying(page, 'audio')).toBe(true);
    });
    await screenshot('5-audio');
    await buzz(host, ada, 'Correct');
    await expect.poll(() => isPlaying(ada, 'audio')).toBe(false);
    await screenshot('6-solution');
    await button(host, 'Next round').click();

    // Round 4 decides the game, because three points are enough.
    await buzz(host, ada, 'Correct');
    await button(host, 'Finish game').click();
    await expect(ada.getByText('Ada wins Quick on the buzzer')).toBeVisible();
    await screenshot('7-game-results');
    await button(host, 'Start next game').click();
    await startFirstRound(host);

    const answerAll = async (answerOf: (index: number) => string) => {
        await inParallel(players, async (page, index) => {
            await page.getByLabel('Your answer').fill(answerOf(index), { timeout: 20_000 });
            await button(page, 'Log in answer').click();
        });
        await expect(host.getByText('Everyone has answered.')).toBeVisible();
        await button(host, 'Close answering').click();
    };

    await answerAll((index) => (index === 1 ? 'Canberra' : 'Sydney'));
    await screenshot('8-judging');
    // The host sees all answers at once.
    await expect(host.locator('.bm-answer')).toHaveCount(8);
    await expect(host.locator('.bm-answer').last()).toBeInViewport({ ratio: 0.95 });
    await button(host, 'Confirm').click();
    await button(host, 'Next round').click();

    await expect(ada.getByTestId('video-cover')).toBeVisible();
    await button(host, 'Play').click();
    await inParallel([host, ada, cleo], async (page) => {
        await expect.poll(() => isPlaying(page, 'video')).toBe(true);
    });
    await expect(ada.getByTestId('video-cover')).toBeHidden();
    const positions = await Promise.all(
        [host, ada, cleo].map((page) =>
            page.locator('video').evaluate((media: HTMLMediaElement) => media.currentTime),
        ),
    );
    expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(0.7);
    await screenshot('9-video');
    await answerAll((index) => (index === 1 ? 'Mandelbrot' : 'Newton'));
    await button(host, 'Confirm').click();

    // With two of three points, nobody can catch up anymore.
    await button(host, 'Finish game').click();
    await button(host, 'Start next game').click();
    await startFirstRound(host);

    for (const base of [800, 168, 88]) {
        await answerAll((index) => String(base + index * 3));
        await screenshot(`10-estimation-${base}`);
        await button(host, 'Confirm').click();
        await expect(ada.locator('.bm-solution')).toBeVisible();
        await button(host, base === 88 ? 'Finish game' : 'Next round').click();
    }

    // Different players were the closest each time, so the host has to decide.
    await expect(host.getByRole('dialog', { name: 'Tie in this game' })).toBeVisible();
    await expect(ada.getByText("It's a tie!")).toBeVisible();
    await screenshot('11-tie');
    await button(host, 'Ada wins').click();
    await inParallel([host, ...players], (page) =>
        expect(page.getByText('Ada wins the battle!')).toBeVisible(),
    );
    await screenshot('12-battle-results');
});

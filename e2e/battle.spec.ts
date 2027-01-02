import type { Page } from '@playwright/test';
import {
    answer,
    button,
    buzz,
    chooseFile,
    expect,
    endRound,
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
    const games = [
        [
            { question: 'Who?', answer: 'Me', answerType: BUZZER },
            { question: 'Capital of France?', answer: 'Paris', answerType: INPUT },
        ],
        [{ question: 'How high?', answer: 100, answerType: METERS }],
    ];
    const file = await battleFile('test.battle', games, 0, 0, { showRules: true });
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    const playerCount = host.locator('.bm-player-count');
    await expect(playerCount).toHaveText('0 players, 1 to 8 possible');
    await expect(playerCount).toHaveAttribute('data-status', 'tooFew');
    await expect(button(host, 'Start battle')).toBeDisabled();
    await join(ben, code, file);
    await getReady(ben);
    // The code may be typed in lower case and with spaces.
    await join(cleo, ` ${code.toLowerCase().slice(0, 3)} ${code.toLowerCase().slice(3)}`, file);
    await expect(button(host, 'Start battle')).toBeDisabled();
    await getReady(cleo);
    await expect(playerCount).toHaveText('2 players, 1 to 8 possible');
    await expect(playerCount).not.toHaveAttribute('data-status');
    await host.screenshot({ path: 'test-results/lobby-host.png' });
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
    await expect(host.getByText('Round 1 / 2')).toBeVisible();
    await expect(button(host, 'Next round')).toBeHidden();
    await buzz(host, ben, 'Wrong');
    await expect(ben.getByText('You may not buzz anymore')).toBeVisible();
    await expect(button(ben, 'Buzz')).toBeDisabled();
    await expect(button(cleo, 'Buzz')).toBeEnabled();
    await cleo.keyboard.press('Space');
    await expect(ben.getByText('Cleo has buzzed')).toBeVisible();
    await expect(cleo.locator('.bm-turn-glow')).toBeVisible();
    await expect(ben.locator('.bm-turn-glow')).toBeHidden();
    // The timer is shown to everyone, but nothing happens at its end.
    await button(host, 'Start timer').click();
    await inParallel([host, ben, cleo], async (page) => {
        await expect(page.locator('.bm-countdown-tick[data-lit]')).toHaveCount(5);
    });
    await expect(cleo.locator('.bm-turn-glow[data-over]')).toBeVisible();
    await expect(button(host, 'Restart timer')).toBeVisible();
    await expect(ben.locator('.bm-solution')).toBeHidden();
    await button(host, 'Correct').click();
    await expect(ben.getByText('Cleo gets the point')).toBeVisible();
    await expect(ben.locator('.bm-solution')).toContainText('Me');
    await inParallel([host, ben, cleo], (page) => expectPoints(page, 'Cleo', 1));
    await button(host, 'Next round').click();

    // Typed answers: the host decides, and can overrule the suggestion.
    await ben.getByLabel('Your answer').fill('  paris ');
    // The host can already read along.
    await expect(answer(host, 'Ben')).toHaveText('paris');
    await expect(answer(cleo, 'Ben')).toBeHidden();
    await button(ben, 'Log in answer').click();
    await expect(ben.getByText('You answered:')).toBeVisible();
    await expect(answer(cleo, 'Ben')).toHaveText('Logged in');
    await expect(cleo.locator('.bm-player-tile[data-answered]')).toHaveCount(1);
    await expect(host.locator('.bm-player-tile[data-answered]')).toHaveCount(1);

    // The host has mercy, and Ben continues with the same text.
    await button(host, 'Edit').click();
    await button(host, 'Free the answer of Ben').click();
    await button(host, 'Done').click();
    await expect(ben.getByLabel('Your answer')).toHaveValue('paris');
    await button(ben, 'Log in answer').click();
    await cleo.getByLabel('Your answer').fill('Pariss');
    await cleo.getByLabel('Your answer').press('Enter');
    await expect(host.getByText('Everyone has answered.')).toBeVisible();
    await button(host, 'Close answering').click();
    await button(host, 'Reveal the answer of Cleo').click();
    await expect(answer(ben, 'Cleo')).toHaveText('Pariss');
    await expect(answer(cleo, 'Ben')).toHaveText('Logged in');
    await button(host, 'Reveal solution').click();
    await expect(answer(cleo, 'Ben')).toHaveText('paris');
    await expect(cleo.locator('.bm-solution')).toContainText('Paris');
    await expect(button(host, 'Point for Ben')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(host, 'Point for Cleo')).toHaveAttribute('aria-pressed', 'false');
    await button(host, 'Point for Cleo').click();
    await button(host, 'Confirm').click();
    await expect(ben.getByText('Ben and Cleo get the point')).toBeVisible();
    await expectPoints(ben, 'Cleo', 2);
    await expectPoints(ben, 'Ben', 1);
    await button(host, 'Finish game').click();
    await inParallel([host, ben], (page) => expect(page.getByText('Cleo wins Game A')).toBeVisible());
    await button(host, 'Start next game').click();
    await startFirstRound(host);

    // Estimation in different units: 0.09 km is closer to 100 m than 120 m.
    await expect(ben.getByText('How high?')).toBeVisible({ timeout: 15_000 });
    await ben.getByLabel('Unit').selectOption({ label: 'km (kilometers)' });
    await ben.getByLabel('Your answer').pressSequentially('0.09');
    await button(ben, 'Log in answer').click();
    await cleo.getByLabel('Your answer').pressSequentially('120');
    // Cleo has forgotten to log in, but the answer still counts.
    await expect(answer(host, 'Cleo')).toContainText('+20 m off');
    await cleo.getByLabel('Your answer').press('Backspace');
    await cleo.getByLabel('Your answer').press('5');
    // Right after the last key, so the host cannot know about it yet.
    await button(host, 'Close answering').click();
    await expect(cleo.getByText('You answered: 125 m')).toBeVisible();
    await button(host, 'Reveal solution').click();
    await expect(answer(cleo, 'Ben')).toContainText('0.09 km');
    await expect(answer(cleo, 'Ben')).toContainText('= 90 m');
    await expect(answer(cleo, 'Ben')).toContainText('-10 m off');
    await expectPoints(cleo, 'Ben', 1);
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
    await endRound(host);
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

test('the host can correct points and ban players during a round', async ({ openApp }) => {
    const file = await battleFile('test.battle', [
        [
            { question: 'Who?', answer: 'Me', answerType: BUZZER },
            { question: 'Again?', answer: 'Yes', answerType: BUZZER },
        ],
    ]);
    const [host, ben] = await Promise.all([openApp('Host'), openApp('Ben')]);
    const code = await openLobby(host, file);
    await join(ben, code, file);
    await getReady(ben);
    await button(host, 'Start battle').click();
    await startFirstRound(host);
    await expect(button(ben, 'Buzz')).toBeEnabled();

    await button(host, 'Edit').click();
    await button(host, 'One more round point for Ben').click();
    await expectPoints(ben, 'Ben', 1);
    await button(host, 'Ban Ben from buzzing').click();
    await expect(button(ben, 'Buzz')).toBeDisabled();
    await expect(tile(ben, 'Ben')).toContainText('Banned');
    await expect(tile(host, 'Ben')).toContainText('Banned');
    await button(host, 'Allow Ben to buzz again').click();
    await expect(button(ben, 'Buzz')).toBeEnabled();
    await button(host, 'Ban Ben from buzzing').click();
    await button(host, 'Done').click();

    // A ban ends with the round.
    await endRound(host);
    await expect(ben.getByText('Nobody gets the point.')).toBeVisible();
    await button(host, 'Next round').click();
    await buzz(host, ben, 'Correct');
    await expectPoints(ben, 'Ben', 2);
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
        await bar(page).getByRole('button', { name: 'Settings' }).click();
        await page.getByLabel('Game Question Sounds').click();
        await expect(bar(page)).toBeInViewport({ ratio: 1 });
        await page.mouse.move(800, 450);
        await page.keyboard.press('Escape');
        await expect(page.getByLabel('Game Question Sounds')).toBeHidden();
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
    await ben.getByLabel('Your answer').fill('my ans');
    await expect(answer(host, 'Ben')).toHaveText('my ans');

    // What was typed is still there, although it was not logged in.
    await ben.reload();
    await button(ben, /^Join/).click();
    await button(ben, 'Join').click();
    await expect(ben.getByLabel('Your answer')).toHaveValue('my ans');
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
    await expectPoints(ben, 'Ben', 1);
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
    // It is saved in the background, and cannot be read while the browser replaces the file.
    await expect(async () => {
        const saved: unknown = JSON.parse((await readFile(host, 'Test battle.bpg')).toString());
        expect(saved).toMatchObject({ formatVersion: 3, currentGame: { index: 0, roundIndex: 1 } });
    }).toPass({ timeout: 10_000 });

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
    await button(host, 'Log').click();
    const log = host.getByRole('log');
    await expect(log).toContainText('Ben +1 for a right answer (now 1)');
    await expect(log).toContainText('The interrupted round starts again.');
    await expect(ben.getByText('It continues with round 2 of 2.')).toBeVisible({ timeout: 15_000 });
    await startFirstRound(host);

    await expect(ben.getByText('Second?')).toBeVisible({ timeout: 20_000 });
    await expectPoints(ben, 'Ben', 1);
    await buzz(host, ben, 'Correct');
    await expectPoints(host, 'Ben', 2);
    await button(host, 'Finish game').click();
    await expect(ben.getByText('Ben wins the battle!')).toBeVisible();
});

test('the host can follow the battle in the log', async ({ openApp }) => {
    const file = await battleFile('test.battle', [
        [
            { question: 'First?', answer: 'x', answerType: BUZZER },
            { question: 'Second?', answer: 'y', answerType: BUZZER },
        ],
    ]);
    const [host, ben] = await Promise.all([openApp('Host'), openApp('Ben')]);
    const code = await openLobby(host, file);
    await button(host, 'Log').click();
    const log = host.getByRole('log');
    await expect(log).toContainText('Nothing has happened yet.');
    await join(ben, code, file);
    await expect(log).toContainText('Ben has joined');
    await getReady(ben);
    await host.screenshot({ path: 'test-results/log-lobby.png' });
    await button(host, 'Start battle').click();
    await startFirstRound(host);

    // It stays open, and everything else can still be used.
    await buzz(host, ben, 'Correct');
    await expect(log.getByRole('heading')).toHaveText(['Lobby', 'Game 1: Game A', 'Round 1']);
    await expect(log).toContainText('Ben +1 for a right answer (now 1)');
    await expect(log.getByText('The round is over')).toBeInViewport();
    await host.screenshot({ path: 'test-results/log-round.png' });
    await button(host, 'Next round').click();

    await host.getByRole('checkbox', { name: 'Players' }).uncheck();
    await expect(log.getByText('Ben has joined')).toBeHidden();
    await expect(log.getByText('Ben has buzzed')).toBeHidden();
    await button(host, 'Close log').click();
    await expect(log).toBeHidden();
    await button(host, 'Log').click();
    await expect(log.getByText('Ben has joined')).toBeHidden();
    await expect(ben.getByRole('button', { name: 'Log' })).toHaveCount(0);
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

test('eight players play the example battle', { tag: '@graphics' }, async ({ openApp }, testInfo) => {
    test.setTimeout(240_000);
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
    await endRound(host);
    await button(host, 'Next round').click();

    // Round 2: a picture.
    await expect(ada.getByRole('img', { name: 'Picture' })).toBeVisible();
    await screenshot('4-picture');
    // An enlarged picture leaves room for the buzzer, and the space bar still works.
    const picture = ada.getByRole('img', { name: 'Picture' });
    const smallWidth = (await picture.boundingBox())?.width ?? 0;
    await button(ada, 'Enlarge').click();
    const large = await picture.boundingBox();
    const buzzer = await button(ada, 'Buzz').boundingBox();
    expect(large?.width).toBeGreaterThan(smallWidth * 1.2);
    expect((large?.y ?? 0) + (large?.height ?? 0)).toBeLessThan(buzzer?.y ?? 0);
    await screenshot('4-picture-enlarged');
    await ada.keyboard.press('Space');
    await button(host, 'Correct').click();
    await expect(button(ada, 'Enlarge')).toBeVisible();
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

    const answerAll = async (answerOf: (index: number) => string, alreadyAnswered: Page[] = []) => {
        await inParallel(players, async (page, index) => {
            if (alreadyAnswered.includes(page)) return;
            await page.getByLabel('Your answer').fill(answerOf(index), { timeout: 20_000 });
            await button(page, 'Log in answer').click();
        });
        await expect(host.getByText('Everyone has answered.')).toBeVisible();
        await button(host, 'Close answering').click();
    };

    await answerAll((index) => (index === 1 ? 'Canberra' : 'Sydney'));
    await screenshot('8-judging');
    await button(host, 'Edit').click();
    await screenshot('8-edit');
    await button(host, 'Done').click();
    // The host sees all answers at once.
    await expect(host.locator('.bm-answer')).toHaveCount(8);
    await expect(host.locator('.bm-answer').last()).toBeInViewport({ ratio: 0.95 });
    await button(host, 'Reveal solution').click();
    await screenshot('8-solution');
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

    // Everyone enlarges the video on their own, and can still do everything else.
    await button(host, 'Enlarge').click();
    // Nothing is darkened for the host, as this would end in front of the right side.
    const veilOf = (page: Page) =>
        page.locator('[data-enlarged]').evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(await veilOf(host)).toBe('rgba(0, 0, 0, 0)');
    await button(ada, 'Enlarge').click();
    await expect(button(cleo, 'Enlarge')).toBeVisible();
    await ada.getByLabel('Your answer').fill('Newton');
    await button(ada, 'Log in answer').click();
    await expect(host.locator('.bm-player-tile[data-answered]')).toHaveCount(1);
    await expect(cleo.locator('.bm-player-tile[data-answered]')).toHaveCount(1);
    // The highlight starts with a short flash.
    await cleo.waitForTimeout(800);
    await cleo.screenshot({ path: testInfo.outputPath('9-video-logged-in.png') });
    await screenshot('9-video-enlarged');
    await button(host, 'Make smaller again').click();
    await button(ada, 'Make smaller again').click();
    await answerAll((index) => (index === 1 ? 'Mandelbrot' : 'Newton'), [ada]);
    await button(host, 'Reveal solution').click();
    await button(host, 'Confirm').click();

    // With two of three points, nobody can catch up anymore.
    await button(host, 'Finish game').click();
    await button(host, 'Start next game').click();
    await startFirstRound(host);

    for (const base of [800, 168, 88]) {
        await answerAll((index) => String(base + index * 3));
        await button(host, 'Reveal solution').click();
        await screenshot(`10-estimation-${base}`);
        await expect(ada.locator('.bm-solution')).toBeVisible();
        await button(host, base === 88 ? 'Finish game' : 'Next round').click();
    }

    // Different players were the closest each time, so the host has to decide.
    await expect(host.getByRole('dialog', { name: 'Tie in this game' })).toBeVisible();
    await expect(ada.getByText("It's a tie!")).toBeVisible();
    await screenshot('11-tie');
    await button(host, 'Ada wins').click();
    await button(host, 'Start next game').click();
    await startFirstRound(host);

    // The other answer types also have to fit on the screen.
    await expect(ada.getByText('Is a day on Venus')).toBeVisible();
    await screenshot('13-yes-no');
    await endRound(host);
    await button(host, 'Next round').click();
    await expect(ada.locator('.bm-option')).toHaveCount(6);
    await screenshot('14-multiple-choice');
    await endRound(host);
    await button(host, 'Next round').click();
    await screenshot('15-date');
    await endRound(host);
    await button(host, 'Next round').click();
    await screenshot('16-color');
    await endRound(host);
    await button(host, 'Next round').click();
    await button(ada, 'Buzz').click();
    await host.getByLabel('Saturn').check();
    await expectPoints(ada, 'Ada', 1);
    await screenshot('17-multibuzzer');
    await button(host, 'Close round').click();
    await host.getByRole('dialog').getByRole('button', { name: 'Close round' }).click();
    await button(host, 'Next round').click();

    // A tolerance that grows until someone is close enough.
    await button(host, 'Next step').click();
    await expect(ada.locator('.bm-tolerance-current')).toHaveText('± 1 year');
    await button(ada, 'Buzz').click();
    await host.getByLabel('What was said').fill('1972');
    await screenshot('18-tolerance');
    await button(host, 'Check: correct').click();
    await expect(ada.locator('.bm-solution')).toHaveText('1971');
    await button(host, 'Finish game').click();
    // Without a graphics card, nine maps are too much for the computers that run the checks. The tiles of
    // those who leave stay, so the map still has as little space as with eight players.
    const remaining = [ada, ben, cleo];
    await inParallel(
        players.filter((page) => !remaining.includes(page)),
        (page) => page.close(),
    );
    await inParallel([ben, cleo], (page) => page.setViewportSize({ width: 480, height: 270 }));
    await button(host, 'Start next game').click();
    await startFirstRound(host);

    await expect(host.locator('.bm-player-tile')).toHaveCount(8);
    // With eight players, the map has the least space. Only Ada answers, and is the closest.
    await expect(ada.getByRole('region', { name: 'Map' })).toBeVisible();
    await expect(async () => {
        await ada.mouse.click(800, 330);
        await expect(button(ada, 'Log in answer')).toBeEnabled({ timeout: 500 });
    }).toPass();
    await button(ada, 'Log in answer').click();
    await screenshot('19-map');
    await button(host, 'Close answering').click();
    await button(host, 'Reveal solution').click();
    await expectPoints(ada, 'Ada', 1);
    await screenshot('20-map-solution');
    for (const next of ['Next round', 'Next round']) {
        await button(host, next).click();
        await expect(ada.getByRole('region', { name: 'Map' })).toBeVisible();
        await endRound(host);
    }
    await button(host, 'Finish game').click();
    await inParallel([host, ...remaining], (page) =>
        expect(page.getByText('Ada wins the battle!')).toBeVisible(),
    );
    await screenshot('12-battle-results');
});

test('tiebreaker rounds decide a tie, unless the host does', async ({ openApp }) => {
    const question = (text: string) => ({ question: text, answer: 'Yes', answerType: BUZZER });
    const file = await battleFile(
        'test.battle',
        [
            [question('Regular A'), question('Tiebreaker A')],
            [question('Regular B'), question('Tiebreaker B')],
        ],
        1,
    );
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    for (const page of [ben, cleo]) {
        await join(page, code, file);
        await getReady(page);
    }
    await button(host, 'Start battle').click();

    await startFirstRound(host);
    await expect(ben.getByText('Round 1 / 1')).toBeVisible();
    await endRound(host);
    await button(host, 'Start tiebreaker').click();
    await expect(ben.getByText('Tiebreaker 1', { exact: true })).toBeVisible();
    await expect(ben.getByText('Tiebreaker A')).toBeVisible();
    await buzz(host, cleo, 'Correct');
    await button(host, 'Finish game').click();
    await expect(ben.getByText('Cleo wins Game A')).toBeVisible();

    await button(host, 'Start next game').click();
    await startFirstRound(host);
    await endRound(host);
    await button(host, 'Decide directly').click();
    await button(host, 'Back').last().click();
    await expect(button(host, 'Start tiebreaker')).toBeVisible();
    await button(host, 'Decide directly').click();
    await button(host, 'Ben wins').click();
    await expect(cleo.getByText('Ben wins the battle!')).toBeVisible();
});

test('a tiebreaker game decides a tied battle, unless the host does', async ({ openApp }) => {
    const question = (text: string) => ({ question: text, answer: 'Yes', answerType: BUZZER });
    const file = await battleFile('test.battle', [[question('Regular')], [question('Decider')]], 0, 1);
    const [host, ben, cleo] = await Promise.all([openApp('Host'), openApp('Ben'), openApp('Cleo')]);
    const code = await openLobby(host, file);
    for (const page of [ben, cleo]) {
        await join(page, code, file);
        await getReady(page);
    }
    await button(host, 'Start battle').click();
    await startFirstRound(host);
    await endRound(host);
    await button(host, 'Finish game').click();
    await button(host, 'All of them win').click();

    await expect(host.getByText('There is a tie for first place.')).toBeVisible();
    await button(host, 'Decide directly').click();
    await expect(host.getByRole('dialog', { name: 'Tie for the win' })).toBeVisible();
    await button(host, 'Back').last().click();
    await button(host, 'Start tiebreaker game').click();
    await expect(ben.getByText('Tiebreaker game', { exact: true })).toBeVisible();
    await startFirstRound(host);
    await expect(ben.getByText('Decider')).toBeVisible();
    await buzz(host, cleo, 'Correct');
    await button(host, 'Finish game').click();
    await expect(ben.getByText('Cleo wins the battle!')).toBeVisible();
});

test('number and unit look like one field, and ending a round has to be confirmed', async ({ openApp }) => {
    const goals = { type: 'estimation', unitType: 'custom', unit: 'Goals' };
    const file = await battleFile('test.battle', [
        [
            { question: 'How high?', answer: 100, answerType: METERS },
            { question: 'How many?', answer: 3, answerType: goals },
        ],
    ]);
    const [host, ben] = await Promise.all([openApp('Host'), openApp('Ben')]);
    await join(ben, await openLobby(host, file), file);
    await getReady(ben);
    await button(host, 'Start battle').click();
    await startFirstRound(host);

    const expectOneField = async (name: string) => {
        const number = await ben.getByLabel('Your answer').boundingBox();
        const unit = await ben.locator('.bm-center .bm-input').last().boundingBox();
        if (!number || !unit) throw new Error('A field is missing');
        // The borders lie on top of each other.
        const overlap = number.x + number.width - unit.x;
        expect(overlap).toBeGreaterThan(1);
        expect(overlap).toBeLessThan(5);
        expect(unit.y).toBeCloseTo(number.y, 0);
        expect(unit.height).toBeCloseTo(number.height, 0);
        await ben.locator('.bm-center').screenshot({ path: `test-results/${name}.png` });
    };
    await expect(ben.getByText('How high?')).toBeVisible();
    await expectOneField('unit-dropdown');

    // Nobody has answered yet.
    const dialog = host.getByRole('dialog', { name: 'End this round?' });
    await button(host, 'End round').click();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('alert')).toBeHidden();
    await button(host, 'Cancel').click();
    await expect(dialog).toBeHidden();
    await expect(host.locator('.bm-solution')).toBeHidden();

    await ben.getByLabel('Your answer').pressSequentially('5');
    await button(ben, 'Log in answer').click();
    await button(host, 'End round').click();
    await expect(dialog.getByRole('alert')).toContainText('Ben has already logged in an answer');
    await host.screenshot({ path: 'test-results/end-round.png' });
    await button(host, 'End without points').click();
    await expect(dialog).toBeHidden();
    await expectPoints(ben, 'Ben', 0);
    await button(host, 'Next round').click();

    await expect(ben.getByText('How many?')).toBeVisible();
    await expect(ben.locator('.bm-center')).toContainText('Goals');
    await expectOneField('unit-custom');
});

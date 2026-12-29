import { firefox } from '@playwright/test';
import {
    button,
    buzz,
    chooseFile,
    expect,
    expectPoints,
    getReady,
    join,
    openLobby,
    startFirstRound,
    test,
} from './support/app.ts';
import { exampleBattle } from './support/battles.ts';

test('Firefox can open, play and save the files of a battle', async ({ openApp }) => {
    const browser = await firefox.launch();
    try {
        const page = await openApp('Ada', { browser });
        await button(page, /^Create/).click();
        await chooseFile(page, 'Open .battle file', await exampleBattle());
        await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Journey through space and time');

        await button(page, 'Game 1: Quick on the buzzer').click();
        await button(page, 'Round 2: Flag').click();
        const picture = page.getByRole('img', { name: 'Picture' });
        await expect
            .poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
            .toBeGreaterThan(1);
        await button(page, 'Round 3: Melody').click();
        const readDuration = (media: HTMLMediaElement) => media.duration;
        await expect.poll(() => page.locator('audio').evaluate(readDuration)).toBeGreaterThan(10);
        await button(page, 'Game 2: Write it down').click();
        await button(page, 'Round 2: Fractal').click();
        await expect.poll(() => page.locator('video').evaluate(readDuration)).toBeGreaterThan(7);

        // Firefox can open menus when the button is pressed, and releasing it must not close them.
        await button(page, 'Round 2: Fractal').click({ button: 'right' });
        await page.getByRole('menuitem', { name: 'Duplicate round' }).click();
        await expect(button(page, 'Round 3: Fractal')).toBeVisible();

        const download = page.waitForEvent('download');
        await button(page, 'Save').click();
        expect((await download).suggestedFilename()).toMatch(/\.battle$/);
    } finally {
        await browser.close();
    }
});

test('host and player can use different browsers', async ({ openApp }) => {
    const browser = await firefox.launch({
        firefoxUserPrefs: {
            'media.autoplay.default': 0,
            // Firefox and Chromium hide local addresses behind temporary names. The tests must not depend on
            // whether the computer can resolve them.
            'media.peerconnection.ice.obfuscate_host_addresses': false,
        },
    });
    try {
        const file = await exampleBattle();
        const [host, ben] = await Promise.all([openApp('Host'), openApp('Ben', { browser })]);
        const code = await openLobby(host, file);
        await join(ben, code, file);
        await getReady(ben);
        await button(host, 'Start battle').click();
        await startFirstRound(host);
        await expect(button(ben, 'Buzz')).toBeEnabled({ timeout: 15_000 });
        await buzz(host, ben, 'Correct');
        await expectPoints(ben, 'Ben', 1);
        await button(host, 'Next round').click();
        await buzz(host, ben, 'Correct');
        await button(host, 'Next round').click();
        await button(host, 'Play').click();
        await expect
            .poll(() => ben.locator('audio').evaluate((audio: HTMLMediaElement) => audio.currentTime))
            .toBeGreaterThan(0.5);
    } finally {
        await browser.close();
    }
});

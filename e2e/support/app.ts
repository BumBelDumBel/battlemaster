import {
    expect,
    test as base,
    type Browser,
    type BrowserContext,
    type Locator,
    type Page,
    type TestInfo,
} from '@playwright/test';
import type { TestFile } from './battles.ts';

interface AppOptions {
    savesFiles?: boolean;
    /** The browser of the project, if left out. */
    browser?: Browser;
}

interface AppFixtures {
    /** Opens the app in an own browser profile, like another person on another computer would. */
    openApp: (username: string, options?: AppOptions) => Promise<Page>;
}

export const test = base.extend<AppFixtures>({
    openApp: async ({ browser }, use, { retry }) => {
        const contexts: BrowserContext[] = [];
        const problems: string[] = [];
        await use(async (username, { savesFiles = false, browser: ownBrowser = browser } = {}) => {
            const context = await newContext(ownBrowser, savesFiles);
            contexts.push(context);
            const page = await context.newPage();
            // Screenshots are only for looking at them, and take long without a graphics card. GitHub only keeps
            // those of failed tests, so it is enough to take them when a test is repeated.
            if (process.env.CI && retry === 0) page.screenshot = () => Promise.resolve(Buffer.alloc(0));
            page.on('pageerror', (error) => problems.push(`${username}: ${error.message}`));
            page.on('console', (message) => {
                if (message.type() === 'error') problems.push(`${username}: ${message.text()}`);
            });
            await page.goto('/');
            await page.getByLabel('Username').fill(username);
            await page.getByRole('button', { name: 'Save name' }).click();
            return page;
        });
        await Promise.all(contexts.map((context) => context.close()));
        expect(problems, 'errors in the console').toEqual([]);
    },
});

export { expect };

/**
 * The file dialogs of the operating system cannot be controlled by tests. With `savesFiles`, they are
 * replaced by files in the private file system of the browser, which are written in exactly the same way.
 * Without it, the app sees a browser like Firefox, which can only open files.
 */
async function newContext(browser: Browser, savesFiles: boolean): Promise<BrowserContext> {
    const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
    await context.addInitScript((canSave) => {
        const pickers = window as unknown as Record<string, unknown>;
        if (!canSave) {
            delete pickers.showOpenFilePicker;
            delete pickers.showSaveFilePicker;
            return;
        }
        const handle = async (name: string, create: boolean) =>
            (await navigator.storage.getDirectory()).getFileHandle(name, { create });
        pickers.showSaveFilePicker = ({ suggestedName }: { suggestedName: string }) =>
            handle(suggestedName, true);
        pickers.showOpenFilePicker = async () => [
            await handle(localStorage.getItem('test-file') ?? '', false),
        ];
    }, savesFiles);
    return context;
}

/** Puts a file on the "disk" of a page that was opened with `savesFiles`. */
export async function putFile(page: Page, { name, buffer }: TestFile): Promise<void> {
    await page.evaluate(
        async ([fileName, content]) => {
            const directory = await navigator.storage.getDirectory();
            const handle = await directory.getFileHandle(fileName, { create: true });
            const stream = await handle.createWritable();
            await stream.write(Uint8Array.from(atob(content), (character) => character.charCodeAt(0)));
            await stream.close();
        },
        [name, buffer.toString('base64')] as const,
    );
}

export async function readFile(page: Page, name: string): Promise<Buffer> {
    const content = await page.evaluate(async (fileName) => {
        const directory = await navigator.storage.getDirectory();
        const file = await (await directory.getFileHandle(fileName)).getFile();
        return Array.from(new Uint8Array(await file.arrayBuffer()));
    }, name);
    return Buffer.from(content);
}

/** Clicks on a button that opens a file dialog, and chooses the file. */
export async function chooseFile(page: Page, button: string, file: TestFile | string): Promise<void> {
    if (typeof file === 'string') {
        // It was put on the "disk" before.
        await page.evaluate((name) => localStorage.setItem('test-file', name), file);
        await page.getByRole('button', { name: button, exact: true }).click();
        return;
    }
    const dialog = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: button, exact: true }).click();
    await (await dialog).setFiles(file);
}

/** Opens a lobby and returns its join code. */
export async function openLobby(page: Page, file: TestFile): Promise<string> {
    await page.getByRole('button', { name: /^Host/ }).click();
    await chooseFile(page, 'Choose .battle file', file);
    await page.getByRole('button', { name: 'Open lobby' }).click();
    return readJoinCode(page);
}

export async function readJoinCode(page: Page): Promise<string> {
    const code = page.getByLabel('Join code');
    await expect(code).toHaveText(/^[A-Z2-9]{6}$/);
    return (await code.textContent()) ?? '';
}

export async function join(page: Page, code: string, file?: TestFile): Promise<void> {
    await page.getByRole('button', { name: /^Join/ }).click();
    await page.getByLabel('Join code').fill(code);
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    if (file) await chooseFile(page, 'Choose .battle file', file);
}

export async function getReady(page: Page): Promise<void> {
    // Everything for the maps is loaded before, which takes long if many players do it on the same computer.
    await page.getByRole('button', { name: "I'm ready" }).click({ timeout: 40_000 });
    await expect(page.getByRole('button', { name: 'Not ready after all' })).toBeVisible();
}

export const button = (page: Page | Locator, name: string | RegExp) =>
    page.getByRole('button', { name, exact: true });

/** The tile of a player, which contains the name, the state, the points and the answer. */
export const tile = (page: Page, name: string) =>
    page.locator('.bm-player-tile').filter({ has: page.getByText(name, { exact: true }) });

export const answer = (page: Page, name: string) => tile(page, name).locator('.bm-answer');

export async function expectPoints(page: Page, name: string, roundPoints: number): Promise<void> {
    // Some games show dots instead of a number, but both have the same description.
    const label = new RegExp(`^${roundPoints} round points?$`);
    await expect(tile(page, name).getByRole('img', { name: label })).toBeVisible();
}

/** Waits for the end of the announcement, and leaves the explanation of the game. */
export async function startFirstRound(host: Page): Promise<void> {
    await host.getByRole('button', { name: /^Start round/ }).click({ timeout: 20_000 });
}

export async function endRound(host: Page): Promise<void> {
    await button(host, 'End round').click();
    await button(host, 'End without points').click();
}

/** Buzzes, and lets the host decide. */
export async function buzz(host: Page, player: Page, verdict: 'Correct' | 'Wrong'): Promise<void> {
    await button(player, 'Buzz').click();
    await button(host, verdict).click();
}

export async function createBattle(page: Page, name: string): Promise<void> {
    await button(page, /^Create/).click();
    await page.getByLabel('Name of the new battle').fill(name);
    await button(page, 'Create new battle').click();
}

export type OpenApp = (username: string) => Promise<Page>;

/** Everyone has joined, and the first round has started. */
export async function startBattle(openApp: OpenApp, file: TestFile, names: string[]) {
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
export async function screenshots(testInfo: TestInfo, name: string, host: Page, player?: Page) {
    for (const [who, page] of [['host', host] as const, ...(player ? [['player', player] as const] : [])]) {
        const size = page.viewportSize();
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(400);
        await page.screenshot({ path: testInfo.outputPath(`${name}-${who}.png`) });
        if (size) await page.setViewportSize(size);
    }
}

/** Lets a test move the clock of the host, which is the only one that counts. */
export const withClock =
    (openApp: OpenApp): OpenApp =>
    async (name) => {
        const page = await openApp(name);
        if (name === 'Host') await page.clock.install();
        return page;
    };

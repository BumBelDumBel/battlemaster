/** Numbers the attempts of this page to join, so that the host can recognize those that arrive late. */
export class JoinAttempts {
    readonly #pageId: string;
    #count = 0;

    /** @param pageId Has to be different for each tab, and after each reload. */
    constructor(pageId: string) {
        this.#pageId = pageId;
    }

    next(): { pageId: string; attempt: number } {
        return { pageId: this.#pageId, attempt: ++this.#count };
    }
}

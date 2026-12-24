const MEASUREMENTS = 5;

/** Measures the time a message takes to a player and back. */
export class PingMeter {
    #nextId = 0;
    #sent = new Map<number, number>();
    #measured: number[] = [];

    /** Returns the id to be sent with the ping. */
    start(now: number): number {
        const id = this.#nextId++;
        this.#sent.set(id, now);
        return id;
    }

    /** The player has answered the ping with the given id. */
    finish(id: number, now: number): void {
        const start = this.#sent.get(id);
        if (start === undefined) return;
        for (const older of this.#sent.keys()) if (older <= id) this.#sent.delete(older);
        this.#measured = [...this.#measured, now - start].slice(-MEASUREMENTS);
    }

    get average(): number | null {
        if (this.#measured.length === 0) return null;
        return Math.round(this.#measured.reduce((sum, value) => sum + value, 0) / this.#measured.length);
    }
}

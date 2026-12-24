/** Time and randomness, so that both can be controlled in tests. */
export interface System {
    /** Milliseconds, as in Date.now(). */
    now(): number;
    uuid(): string;
    /** A random whole number from 0 up to (not including) the limit. */
    random(limit: number): number;
    /** Runs a function once. Returns a function to cancel it. */
    after(milliseconds: number, run: () => void): () => void;
    /** Runs a function repeatedly. Returns a function to stop it. */
    every(milliseconds: number, run: () => void): () => void;
}

export interface Logger {
    trace(message: string, ...details: unknown[]): void;
    info(message: string, ...details: unknown[]): void;
    warn(message: string, ...details: unknown[]): void;
    error(message: string, ...details: unknown[]): void;
}

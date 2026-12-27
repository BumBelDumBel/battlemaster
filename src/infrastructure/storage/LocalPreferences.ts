import type { Preferences } from '@/application/ports/storage.ts';
import { usernameSchema } from '@/domain/players/username.ts';

const PREFIX = 'battlemaster.';
const DEFAULT_VOLUME = 0.7;

/** If the browser does not allow storage, values are at least remembered until the page is closed. */
export class LocalPreferences implements Preferences {
    readonly #fallback = new Map<string, string>();

    #read(key: string): string | null {
        try {
            return localStorage.getItem(PREFIX + key) ?? this.#fallback.get(key) ?? null;
        } catch {
            return this.#fallback.get(key) ?? null;
        }
    }

    #write(key: string, value: string): void {
        this.#fallback.set(key, value);
        try {
            localStorage.setItem(PREFIX + key, value);
        } catch {
            // See above.
        }
    }

    #forget(key: string): void {
        this.#fallback.delete(key);
        try {
            localStorage.removeItem(PREFIX + key);
        } catch {
            // See above.
        }
    }

    get username(): string | null {
        return usernameSchema.safeParse(this.#read('username')).data ?? null;
    }

    get lastJoinCode(): string | null {
        return this.#read('lastJoinCode');
    }

    #readVolume(key: string): number {
        const volume = Number(this.#read(key) ?? DEFAULT_VOLUME);
        return volume >= 0 && volume <= 1 ? volume : DEFAULT_VOLUME;
    }

    get volume(): number {
        return this.#readVolume('volume');
    }

    get soundEffectsVolume(): number {
        return this.#readVolume('soundEffectsVolume');
    }

    get typingSoundsVolume(): number {
        return this.#readVolume('typingSoundsVolume');
    }

    get playerId(): string {
        const existing = this.#read('playerId');
        if (existing) return existing;
        const created = crypto.randomUUID();
        this.#write('playerId', created);
        return created;
    }
    remember(changes: Parameters<Preferences['remember']>[0]): void {
        for (const [key, value] of Object.entries(changes)) {
            if (value === null) this.#forget(key);
            else this.#write(key, String(value));
        }
    }
}

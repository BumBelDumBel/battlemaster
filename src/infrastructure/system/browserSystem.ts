import type { System } from '@/application/ports/system.ts';

export const browserSystem: System = {
    now: () => Date.now(),
    uuid: () => crypto.randomUUID(),
    random(limit) {
        // Numbers above the last full multiple of the limit would make small results more likely.
        const range = 2 ** 32 - (2 ** 32 % limit);
        const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
        return value < range ? value % limit : browserSystem.random(limit);
    },
    after(milliseconds, run) {
        const timer = setTimeout(run, milliseconds);
        return () => clearTimeout(timer);
    },
    every(milliseconds, run) {
        const timer = setInterval(run, milliseconds);
        return () => clearInterval(timer);
    },
};

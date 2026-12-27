import { useState } from 'react';
import type { MediaPart } from '../logic/schema.ts';

interface Entry {
    /** Stays the same if the part is moved, or gets another file. */
    key: number;
    part: MediaPart;
}

/** Edits the media files of a question. The editor of each round needs its own instance (React key). */
export function useMediaParts(parts: readonly MediaPart[], onChange: (parts: MediaPart[]) => void) {
    const [entries, setEntries] = useState<Entry[]>(() => parts.map((part, key) => ({ key, part })));

    const update = (changed: Entry[]) => {
        setEntries(changed);
        onChange(changed.map(({ part }) => part));
    };

    return {
        entries,
        add(added: readonly MediaPart[]) {
            const nextKey = Math.max(-1, ...entries.map(({ key }) => key)) + 1;
            update([...entries, ...added.map((part, index) => ({ key: nextKey + index, part }))]);
        },
        change(index: number, part: MediaPart) {
            update(entries.map((entry, i) => (i === index ? { ...entry, part } : entry)));
        },
        move(from: number, to: number) {
            const moved = [...entries];
            moved.splice(to, 0, ...moved.splice(from, 1));
            update(moved);
        },
        remove(index: number) {
            update(entries.filter((_, i) => i !== index));
        },
    };
}

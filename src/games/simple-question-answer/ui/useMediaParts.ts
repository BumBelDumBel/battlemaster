import { useState } from 'react';

interface Entry<Part> {
    /** Stays the same if the part is moved, or gets another file. */
    key: number;
    part: Part;
}

/** Edits the media files of a question or an answer. The editor of each round needs its own instance (React key). */
export function useMediaParts<Part>(parts: readonly Part[], onChange: (parts: Part[]) => void) {
    const [entries, setEntries] = useState<Entry<Part>[]>(() => parts.map((part, key) => ({ key, part })));

    const update = (changed: Entry<Part>[]) => {
        setEntries(changed);
        onChange(changed.map(({ part }) => part));
    };

    return {
        entries,
        add(added: readonly Part[]) {
            const nextKey = Math.max(-1, ...entries.map(({ key }) => key)) + 1;
            update([...entries, ...added.map((part, index) => ({ key: nextKey + index, part }))]);
        },
        change(index: number, part: Part) {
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

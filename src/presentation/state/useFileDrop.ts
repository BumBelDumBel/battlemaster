import { useState, type DragEvent } from 'react';
import type { NamedFile } from '@/application/ports/files.ts';

export function hasFiles(event: Pick<DragEvent, 'dataTransfer'>): boolean {
    return event.dataTransfer.types.includes('Files');
}

/**
 * Makes an element accept files from the computer. If such elements are nested, the inner one goes first.
 *
 * @param onDrop Returns false if the files are left to the outer element.
 */
export function useFileDrop(onDrop: (files: NamedFile[]) => boolean) {
    const [isOver, setIsOver] = useState(false);
    return {
        'data-drop': isOver || undefined,
        onDragOver(event: DragEvent) {
            if (!hasFiles(event)) return;
            setIsOver(!event.isDefaultPrevented());
            event.preventDefault();
        },
        onDragLeave(event: DragEvent) {
            const { currentTarget, relatedTarget } = event;
            if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) setIsOver(false);
        },
        onDrop(event: DragEvent) {
            setIsOver(false);
            if (!hasFiles(event) || event.isDefaultPrevented()) return;
            const files = [...event.dataTransfer.files].map((file) => ({ name: file.name, content: file }));
            if (onDrop(files)) event.preventDefault();
        },
    };
}

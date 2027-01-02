import { describe, expect, it } from 'vitest';
import { limitView, MAX_IMAGE_ZOOM, pictureSize, spotAt, WHOLE_IMAGE, zoomAt } from './imageView.ts';

const FRAME = { width: 800, height: 400 };

describe('the view of a picture', () => {
    it('shows all of it at first', () => {
        expect(pictureSize(FRAME, 1, 1)).toEqual({ width: 400, height: 400 });
        expect(pictureSize(FRAME, 4, 1)).toEqual({ width: 800, height: 200 });
        expect(spotAt(WHOLE_IMAGE, FRAME, 1, { x: -200, y: 200 })).toEqual({ x: 0, y: 1 });
    });

    it('zooms at the position of the mouse', () => {
        const offset = { x: 300, y: 100 };
        const zoomed = zoomAt(WHOLE_IMAGE, FRAME, 2, offset, 2);
        expect(zoomed.zoom).toBe(2);
        const [before, after] = [WHOLE_IMAGE, zoomed].map((view) => spotAt(view, FRAME, 2, offset));
        expect(after?.x).toBeCloseTo(before?.x ?? 0);
        expect(after?.y).toBeCloseTo(before?.y ?? 0);
        expect(zoomAt(zoomed, FRAME, 2, offset, 100).zoom).toBe(MAX_IMAGE_ZOOM);
        expect(zoomAt(zoomed, FRAME, 2, offset, 0.01)).toEqual(WHOLE_IMAGE);
    });

    it('never leaves the picture', () => {
        const limited = limitView({ zoom: 2, center: { x: 3, y: -1 } }, FRAME, 2);
        expect(limited.center).toEqual({ x: 0.75, y: 0.25 });
        // At twice the size, a square is exactly as wide as the frame.
        expect(limitView({ zoom: 2, center: { x: 0, y: 1 } }, FRAME, 1).center).toEqual({ x: 0.5, y: 0.75 });
    });
});

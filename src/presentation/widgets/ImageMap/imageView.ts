import type { Spot } from '@/domain/geo/flat.ts';

/** Which part of a picture is visible. */
export interface ImageView {
    /** 1 if the whole picture is visible. */
    zoom: number;
    /** What is in the middle. */
    center: Spot;
}

export const MAX_IMAGE_ZOOM = 8;
export const WHOLE_IMAGE: ImageView = { zoom: 1, center: { x: 0.5, y: 0.5 } };

interface Size {
    width: number;
    height: number;
}

const limit = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** The size of the picture on the screen, which fits into the frame without zoom. */
export function pictureSize({ width, height }: Size, ratio: number, zoom: number): Size {
    const fitting = Math.min(width, height * ratio) * zoom;
    return { width: fitting, height: fitting / ratio };
}

/** There is never an empty space at a side if the picture is larger than the frame. */
export function limitView({ zoom, center }: ImageView, frame: Size, ratio: number): ImageView {
    const limited = limit(zoom, 1, MAX_IMAGE_ZOOM);
    const picture = pictureSize(frame, ratio, limited);
    const limitSide = (value: number, visible: number) =>
        visible >= 1 ? 0.5 : limit(value, visible / 2, 1 - visible / 2);
    return {
        zoom: limited,
        center: {
            x: limitSide(center.x, frame.width / picture.width),
            y: limitSide(center.y, frame.height / picture.height),
        },
    };
}

/** @param offset From the middle of the frame, in pixels. */
export function spotAt(view: ImageView, frame: Size, ratio: number, offset: { x: number; y: number }): Spot {
    const picture = pictureSize(frame, ratio, view.zoom);
    return {
        x: view.center.x + offset.x / picture.width,
        y: view.center.y + offset.y / picture.height,
    };
}

/** What is below the mouse stays there. */
export function zoomAt(
    view: ImageView,
    frame: Size,
    ratio: number,
    offset: { x: number; y: number },
    factor: number,
): ImageView {
    const zoom = limit(view.zoom * factor, 1, MAX_IMAGE_ZOOM);
    const fixed = spotAt(view, frame, ratio, offset);
    const picture = pictureSize(frame, ratio, zoom);
    return limitView(
        { zoom, center: { x: fixed.x - offset.x / picture.width, y: fixed.y - offset.y / picture.height } },
        frame,
        ratio,
    );
}

export const isOnPicture = ({ x, y }: Spot) => x >= 0 && x <= 1 && y >= 0 && y <= 1;

/** Precise enough for every picture, and short in the file. */
export function roundSpot({ x, y }: Spot): Spot {
    const round = (value: number) => Math.round(limit(value, 0, 1) * 1e5) / 1e5;
    return { x: round(x), y: round(y) };
}

import { describe, expect, it } from 'vitest';
import { clipPosition, controlClip, seekClip, stopAllClips } from './clips.ts';

describe('clips', () => {
    it('keeps the position when stopping and continues from there', () => {
        let clips = controlClip({}, 'a', 'play', 1000);
        expect(clipPosition(clips.a!, 3500)).toBe(2.5);
        clips = controlClip(clips, 'a', 'stop', 3500);
        expect(clipPosition(clips.a!, 9000)).toBe(2.5);
        clips = controlClip(clips, 'a', 'play', 10_000);
        expect(clipPosition(clips.a!, 11_000)).toBe(3.5);
    });

    it('starts from the beginning with restart, and after the end', () => {
        const playing = controlClip({}, 'a', 'play', 0);
        expect(clipPosition(controlClip(playing, 'a', 'restart', 5000).a!, 6000)).toBe(1);
        const ended = controlClip(playing, 'a', 'ended', 5000);
        expect(ended.a).toMatchObject({ playing: false, position: 5 });
        expect(controlClip(ended, 'a', 'play', 6000).a).toEqual({ playing: true, position: 0, since: 6000 });
    });

    it('goes to another position, without starting or stopping', () => {
        expect(seekClip({}, 'a', 3, 1000).a).toMatchObject({ playing: false, position: 3 });
        const playing = seekClip(controlClip({}, 'a', 'play', 0), 'a', 7, 1000);
        expect(clipPosition(playing.a!, 2000)).toBe(8);
        // From the end, it does not start from the beginning anymore.
        const ended = controlClip(playing, 'a', 'ended', 5000);
        expect(controlClip(seekClip(ended, 'a', 2, 6000), 'a', 'play', 7000).a).toMatchObject({
            position: 2,
        });
    });

    it('only plays one clip at a time', () => {
        const clips = controlClip(controlClip({}, 'a', 'play', 0), 'b', 'play', 1000);
        expect(clips).toMatchObject({ a: { playing: false, position: 1 }, b: { playing: true } });
    });

    it('does not change anything without need', () => {
        const clips = controlClip({}, 'a', 'play', 0);
        expect(controlClip(clips, 'a', 'play', 1000)).toBe(clips);
        const stopped = stopAllClips(clips, 1000);
        expect(stopAllClips(stopped, 2000)).toBe(stopped);
        expect(controlClip(stopped, 'a', 'stop', 2000)).toBe(stopped);
        expect(stopAllClips(clips, 1000, ['a'])).toBe(clips);
    });
});

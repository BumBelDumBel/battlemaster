import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Clip } from '@/domain/media/clips.ts';
import { render } from '@/testing/render.tsx';
import { ClipPlayer } from './ClipPlayer.tsx';

const assets = { load: () => Promise.resolve(new Blob(['video'])) };
const stopped: Clip = { playing: false, position: 0, since: 0 };
const playing: Clip = { playing: true, position: 2, since: 1000 };

let play: Mock<() => Promise<void>>;
let pause: Mock<() => void>;

beforeEach(() => {
    // jsdom cannot play anything.
    play = vi.fn(() => Promise.resolve());
    pause = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause);
    URL.createObjectURL = () => 'blob:test';
    URL.revokeObjectURL = () => undefined;
});
afterEach(() => vi.restoreAllMocks());

async function show(clip: Clip, onCommand?: () => void, onSeek?: (position: number) => void) {
    const element = (current: Clip, phase = 'open', isCovered = !current.playing) => (
        <ClipPlayer
            kind="video"
            assets={assets}
            path="clip.mp4"
            clip={current}
            hostNow={() => 4000}
            phase={phase}
            onCommand={onCommand}
            onSeek={onSeek}
            isCovered={isCovered}
        />
    );
    const { container, rerender } = render(element(clip));
    await act(async () => {
        await Promise.resolve();
    });
    const video = container.querySelector('video');
    if (!video) throw new Error('There is no video');
    const change = async (next: Clip, phase?: string, isCovered?: boolean) => {
        await act(async () => {
            rerender(element(next, phase, isCovered));
            await Promise.resolve();
        });
    };
    return { video, change };
}

describe('ClipPlayer', () => {
    it('has a menu for the host, but not for players', async () => {
        // jsdom does not know popovers, and always hides them.
        HTMLElement.prototype.showPopover = vi.fn();
        const onCommand = vi.fn();
        const { video, change } = await show(playing, onCommand);
        fireEvent.contextMenu(video);
        await userEvent.click(screen.getByRole('menuitem', { name: 'Stop', hidden: true }));
        expect(onCommand).toHaveBeenCalledWith('stop');
        expect(screen.queryByRole('menu', { hidden: true })).not.toBeInTheDocument();
        await change(stopped);
        fireEvent.contextMenu(video);
        expect(screen.getByRole('menuitem', { name: 'Play', hidden: true })).toBeInTheDocument();
        cleanup();
        const { video: ofPlayer } = await show(playing);
        fireEvent.contextMenu(ofPlayer);
        expect(screen.queryByRole('menu', { hidden: true })).not.toBeInTheDocument();
    });

    it('hides a stopped video from players', async () => {
        const { change } = await show(stopped);
        expect(screen.getByTestId('video-cover')).toBeInTheDocument();
        await change(playing);
        expect(screen.queryByTestId('video-cover')).not.toBeInTheDocument();
    });

    it('shows a stopped video if it is not covered, and tells the host if it is', async () => {
        const { change } = await show(stopped);
        await change(stopped, 'open', false);
        expect(screen.queryByTestId('video-cover')).not.toBeInTheDocument();
        cleanup();
        await show(stopped, vi.fn());
        expect(screen.getByText('Hidden for players')).toBeInTheDocument();
    });

    it('goes to another position by dragging and with the keyboard', async () => {
        const onSeek = vi.fn();
        const { video } = await show(stopped, vi.fn(), onSeek);
        Object.defineProperty(video, 'duration', { value: 20 });
        fireEvent.loadedMetadata(video);
        const bar = screen.getByRole('slider', { name: 'Position' });
        fireEvent.change(bar, { target: { value: '7' } });
        fireEvent.change(bar, { target: { value: '8' } });
        fireEvent.change(bar, { target: { value: '30' } });
        // Not everything is sent while dragging, but the final position is.
        expect(onSeek).toHaveBeenCalledTimes(1);
        fireEvent.pointerUp(window);
        expect(onSeek).toHaveBeenLastCalledWith(19.9);
        fireEvent.keyDown(bar, { key: 'ArrowLeft', shiftKey: true });
        expect(onSeek).toHaveBeenLastCalledWith(expect.closeTo(14.9));
    });

    it('starts at the position the host has reached in the meantime', async () => {
        const { video, change } = await show(stopped);
        await change(playing);
        expect(play).toHaveBeenCalled();
        // It has been playing for 3 of the 4 seconds, and started 2 seconds into the clip.
        expect(video.currentTime).toBeCloseTo(5);
    });

    it('goes exactly to the position of the host when stopped, so that delays do not add up', async () => {
        const { video, change } = await show(playing);
        // Not worth a jump while playing, but every start would add a bit more.
        video.currentTime = 4.9;
        await change({ playing: false, position: 5, since: 4000 });
        expect(pause).toHaveBeenCalled();
        expect(video.currentTime).toBe(5);
        await change({ playing: true, position: 5, since: 3900 });
        expect(video.currentTime).toBe(5);
    });

    it('offers a button if the browser refuses to play sound', async () => {
        play.mockRejectedValue(new DOMException('No click yet', 'NotAllowedError'));
        await show(playing);
        const activate = await screen.findByRole('button', { name: 'Activate sound' });
        play.mockResolvedValue();
        await userEvent.click(activate);
        expect(screen.queryByRole('button', { name: 'Activate sound' })).not.toBeInTheDocument();
    });

    it('does not offer to play a clip that the host has stopped', async () => {
        play.mockRejectedValue(new DOMException('No click yet', 'NotAllowedError'));
        const { change } = await show(playing);
        await screen.findByRole('button', { name: 'Activate sound' });
        await change({ playing: false, position: 3, since: 2000 });
        expect(screen.queryByRole('button', { name: 'Activate sound' })).not.toBeInTheDocument();
        expect(screen.getByTestId('video-cover')).toBeInTheDocument();
    });

    it('can be enlarged by a click, until the next phase', async () => {
        const { video, change } = await show(stopped);
        await userEvent.click(screen.getByRole('button', { name: 'Enlarge' }));
        expect(video.closest('[data-enlarged]')).not.toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'Make smaller again' }));
        expect(video.closest('[data-enlarged]')).toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'Enlarge' }));
        await userEvent.keyboard('{Escape}');
        expect(video.closest('[data-enlarged]')).toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'Enlarge' }));
        await change(stopped, 'solved');
        expect(video.closest('[data-enlarged]')).toBeNull();
    });

    it('lets players change their volume', async () => {
        const { video } = await show(playing);
        expect(screen.queryByRole('button', { name: 'Stop' })).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Volume'), { target: { value: '0.25' } });
        expect(video.volume).toBe(0.25);
    });

    it('never mutes a clip completely, because browsers would delay it', async () => {
        const { video } = await show(playing);
        fireEvent.change(screen.getByLabelText('Volume'), { target: { value: '0' } });
        expect(screen.getByLabelText('Volume')).toHaveValue('0');
        expect(video.volume).toBeGreaterThan(0);
        expect(video.volume).toBeLessThan(0.001);
        expect(video.muted).toBe(false);
    });

    it('has controls for the host only', async () => {
        const onCommand = vi.fn();
        await show(stopped, onCommand);
        expect(screen.queryByTestId('video-cover')).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Play' }));
        expect(onCommand).toHaveBeenCalledWith('play');
    });
});

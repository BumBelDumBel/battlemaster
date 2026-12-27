import { act, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render } from '@/testing/render.tsx';
import { formatDuration, QuestionTimer } from './QuestionTimer.tsx';

beforeEach(() => void vi.useFakeTimers({ now: 10_000 }));
afterEach(() => void vi.useRealTimers());

it('formats minutes, and hours if necessary', () => {
    const texts = [-5, 0, 999, 65_000, 3_599_000, 3_725_000].map(formatDuration);
    expect(texts).toEqual(['0:00', '0:00', '0:00', '1:05', '59:59', '1:02:05']);
});

it('counts until the round is finished', () => {
    const { rerender } = render(<QuestionTimer time={{ since: 10_000, until: null }} />);
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('0:00');
    act(() => void vi.advanceTimersByTime(62_300));
    expect(timer).toHaveTextContent('1:02');
    rerender(<QuestionTimer time={{ since: 10_000, until: 73_000 }} />);
    act(() => void vi.advanceTimersByTime(60_000));
    expect(timer).toHaveTextContent('1:03');
});

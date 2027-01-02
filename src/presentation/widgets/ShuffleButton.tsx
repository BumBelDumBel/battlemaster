import { shuffled } from '@/domain/shuffle.ts';
import { useTexts } from '../i18n/texts.ts';
import { Button } from './Button.tsx';

interface ShuffleButtonProps {
    /** How many items there are. */
    count: number;
    onShuffle(shuffle: <T>(items: readonly T[]) => T[]): void;
}

const mix = <T,>(items: readonly T[]) => shuffled(items, (limit) => Math.floor(Math.random() * limit));

/** Mixes a list once. It is played in the order that everyone can see in the Creator. */
export function ShuffleButton({ count, onShuffle }: ShuffleButtonProps) {
    const t = useTexts();
    return (
        <Button icon="shuffle" disabled={count < 2} onClick={() => onShuffle(mix)}>
            {t('creator.shuffle')}
        </Button>
    );
}

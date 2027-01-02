import type { ReactNode } from 'react';
import type { PlayerInfo } from '@/application/protocol/battleView.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import type { RoundState } from '../logic/round.ts';
import { spotTargetOf, type ImagePinType, type Round } from '../logic/schema.ts';
import { ImageButtons, ImageScene, spotPinsOf, useImageView } from './ImageScene.tsx';

interface HostImageProps {
    round: Round;
    answerType: ImagePinType;
    state: RoundState;
    players: readonly PlayerInfo[];
    assets: AssetSource;
    isSolved: boolean;
    children: ReactNode;
}

/** The host sees the solution and all pins from the beginning. */
export function HostImage({ round, answerType, state, players, assets, isSolved, children }: HostImageProps) {
    const control = useImageView(isSolved);
    const { answers, drafts } = state;
    return (
        <ImageScene
            answerType={answerType}
            control={control}
            assets={assets}
            pins={[
                ...spotPinsOf(players, answers, { hasNames: true, isDraft: false }),
                ...spotPinsOf(players, drafts, { hasNames: true, isDraft: true }),
            ]}
            target={spotTargetOf(round.answer)}
            controls={<ImageButtons answerType={answerType} control={control} />}
        >
            {children}
        </ImageScene>
    );
}

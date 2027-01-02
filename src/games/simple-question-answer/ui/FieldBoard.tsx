import type { CSSProperties, ReactNode } from 'react';
import type { Clips } from '@/domain/media/clips.ts';
import type { ClipCommand } from '@/domain/media/clips.ts';
import { nameOfEntry } from '@/domain/texts/matching.ts';
import type { AssetSource } from '@/presentation/gameModules/gameUi.ts';
import { ClipPlayer } from '@/presentation/widgets/ClipPlayer.tsx';
import { Icon } from '@/presentation/widgets/Icon.tsx';
import { ItemCard } from '@/presentation/widgets/ItemCard.tsx';
import { MediaArea, QuestionImage } from '@/presentation/widgets/Question.tsx';
import { cellMediaId, rowsOf } from '../logic/field.ts';
import type { FieldCell, FieldType } from '../logic/schema.ts';
import styles from './FieldBoard.module.css';
import { useGameTexts } from './texts.ts';

interface CellAction {
    label: string;
    onClick(): void;
}

interface FieldGridProps {
    answerType: Pick<FieldType, 'cells' | 'columns'>;
    assets: AssetSource;
    /** Nobody should see anything before the host starts. */
    isCovered?: boolean;
    /** What a click on a cell does. */
    actionOf?(index: number): CellAction | undefined;
    /** Everyone can see the solution of these cells. */
    revealed?: readonly number[];
    /** What the answer of the player is worth, for the outline of a cell. */
    resultOf?(index: number): 'right' | 'wrong' | undefined;
    /** Shown below the content of the cell. */
    children(cell: FieldCell, index: number): ReactNode;
}

/** All cells. The last row is centered if it is not full. */
export function FieldGrid(props: FieldGridProps) {
    const { answerType, assets, isCovered = false, actionOf, revealed = [], resultOf, children } = props;
    const { cells, columns } = answerType;
    const t = useGameTexts();
    return (
        <section
            className={`${styles.grid} bm-field-grid`}
            aria-label={t('field.grid')}
            style={{ '--columns': columns } as CSSProperties}
        >
            {rowsOf(cells, columns).map((row, rowIndex) => (
                <div key={rowIndex} className={styles.row}>
                    {row.map((cell, column) => {
                        const index = rowIndex * columns + column;
                        const action = isCovered ? undefined : actionOf?.(index);
                        // Pictures are already loaded, so that nobody has to wait for them later.
                        const content = <ItemCard text={cell.text} image={cell.image} assets={assets} />;
                        return (
                            <div
                                key={index}
                                role="group"
                                aria-label={t('field.cell', { number: index + 1 })}
                                className={`${styles.cell} bm-field-cell`}
                                data-covered={isCovered || undefined}
                                data-revealed={revealed.includes(index) || undefined}
                                data-result={resultOf?.(index)}
                            >
                                {action ? (
                                    <button
                                        type="button"
                                        className={styles.content}
                                        aria-label={action.label}
                                        // With Tab, players go from one answer to the next.
                                        tabIndex={-1}
                                        onClick={action.onClick}
                                    >
                                        {content}
                                    </button>
                                ) : (
                                    <div className={styles.content} aria-hidden={isCovered}>
                                        {content}
                                    </div>
                                )}
                                {isCovered && <span className={styles.number}>{index + 1}</span>}
                                {children(cell, index)}
                            </div>
                        );
                    })}
                </div>
            ))}
        </section>
    );
}

interface CellSolutionProps {
    cell: FieldCell;
    /** Only the host sees it until now. */
    isHidden?: boolean;
}

export function CellSolution({ cell, isHidden = false }: CellSolutionProps) {
    const t = useGameTexts();
    return (
        <p
            className={`${styles.solution} bm-field-solution`}
            data-hidden={isHidden || undefined}
            title={isHidden ? t('field.notRevealed') : undefined}
        >
            <Icon name={isHidden ? 'hidden' : 'check'} />
            <span>{nameOfEntry(cell.answer)}</span>
        </p>
    );
}

interface LargeCellProps {
    cell: FieldCell;
    index: number;
    assets: AssetSource;
    children?: ReactNode;
}

/** A single cell with as much space as possible. */
export function LargeCell({ cell, index, assets, children }: LargeCellProps) {
    const t = useGameTexts();
    return (
        <section
            className={`${styles.large} bm-field-large`}
            aria-label={t('field.cell', { number: index + 1 })}
        >
            <ItemCard
                text={cell.text}
                image={cell.image}
                assets={assets}
                className={styles.largeItem}
                isWhole
            />
            {children}
        </section>
    );
}

interface OpenedCellProps extends LargeCellProps {
    /** Before that, there are neither the solution nor its media. */
    isRevealed: boolean;
    clips: Clips;
    hostNow(): number;
    /** Only for the host. */
    control?: {
        command(id: string, command: ClipCommand): void;
        seek(id: string, position: number): void;
    };
}

/** What everyone sees as soon as the host has opened a cell. The host always sees its solution. */
export function OpenedCell({ isRevealed, clips, hostNow, control, ...props }: OpenedCellProps) {
    const { cell, index, assets } = props;
    const answerMedia = isRevealed ? (cell.answerMedia ?? []) : [];
    return (
        <div className={styles.revealed} data-media={answerMedia.length > 0 || undefined}>
            <LargeCell {...props}>
                {(isRevealed || control) && <CellSolution cell={cell} isHidden={!isRevealed} />}
            </LargeCell>
            {answerMedia.length > 0 && (
                <MediaArea of="answer">
                    {answerMedia.map(({ type, value }, position) => {
                        const id = cellMediaId(index, position);
                        const shared = { assets, path: value, phase: `cell ${index}` };
                        return type === 'image' ? (
                            <QuestionImage key={id} {...shared} />
                        ) : (
                            <ClipPlayer
                                key={id}
                                {...shared}
                                kind={type}
                                clip={clips[id]}
                                hostNow={hostNow}
                                onCommand={control && ((command) => control.command(id, command))}
                                onSeek={control && ((seconds) => control.seek(id, seconds))}
                            />
                        );
                    })}
                </MediaArea>
            )}
        </div>
    );
}

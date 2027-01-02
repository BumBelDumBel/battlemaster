import { useEffect, useState } from 'react';
import { addCorner, middleOfSpot, MIN_CORNERS, type Spot, type SpotTarget } from '@/domain/geo/flat.ts';
import { hasCrossingEdges } from '@/domain/geo/shapes.ts';
import type { AssetSource, MediaImporter } from '@/presentation/gameModules/gameUi.ts';
import { pictureRatio } from '@/presentation/state/pictureRatio.ts';
import type { ImportedFile } from '@/presentation/state/useMediaImport.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { ChoiceField, Switch } from '@/presentation/widgets/Choices.tsx';
import { Field, TextField } from '@/presentation/widgets/Fields.tsx';
import { ImageMap, WHOLE_IMAGE, type ShapeCorners } from '@/presentation/widgets/ImageMap/ImageMap.tsx';
import { MediaField } from '@/presentation/widgets/MediaField.tsx';
import { Notice } from '@/presentation/widgets/Notice.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { ProblemArea } from '@/presentation/widgets/ProblemArea.tsx';
import { isSpotTooSmall } from '../logic/editing.ts';
import type { ImagePinType } from '../logic/schema.ts';
import { common } from '@/presentation/widgets/commonValue.ts';
import styles from './Editor.module.css';
import { MixedItems } from '@/presentation/widgets/ItemsEditor.tsx';
import { useGameTexts } from './texts.ts';

export interface SpotAnswer {
    /** Null if there is none yet. */
    target: SpotTarget | null;
    /** The rounds have different ones. */
    isMixed: boolean;
    /** Null removes the answer. */
    onChange(target: SpotTarget | null): void;
}

interface ImagePinEditorProps {
    /** More than one if several rounds are edited together. */
    values: readonly ImagePinType[];
    onChange(change: (value: ImagePinType) => ImagePinType): void;
    /** Both are missing if the picture is only chosen later. */
    answer?: SpotAnswer | undefined;
    media?: MediaImporter | undefined;
}

/** The pictures of a round, and what has to be found on them. */
export function ImagePinEditor({ values, onChange, answer, media }: ImagePinEditorProps) {
    const t = useGameTexts();
    const [isReplaced, setIsReplaced] = useState(false);
    const [first] = values;
    const image = common(values, (value) => value.image);
    const solutionImage = common(values, (value) => value.solutionImage);
    if (!first) return null;
    if (!media || !answer) return <p className={styles.addHint}>{t('imagePin.imageLater')}</p>;
    if (image.isMixed || solutionImage.isMixed) return <MixedItems text={t('imagePin.different')} />;

    const changeImage = async ({ path }: ImportedFile) => {
        const ratio = await pictureRatio(media, path);
        setIsReplaced(answer.target !== null);
        onChange(({ ratio: _old, ...value }) => ({
            ...value,
            image: path,
            ...(ratio !== null && { ratio }),
        }));
    };
    const removeSolutionImage = () => onChange(({ solutionImage: _old, ...value }) => value);
    return (
        <div className={styles.mapPart}>
            <FieldRow>
                <ProblemArea name="pinImage">
                    <MediaField
                        kind="image"
                        accepts="image"
                        label={t('imagePin.image')}
                        path={image.value}
                        media={media}
                        onChange={(file) => void changeImage(file)}
                    />
                </ProblemArea>
                <MediaField
                    kind="image"
                    accepts="image"
                    label={t('imagePin.solutionImage')}
                    path={solutionImage.value}
                    media={media}
                    onChange={({ path }) => onChange((value) => ({ ...value, solutionImage: path }))}
                    onRemove={removeSolutionImage}
                />
            </FieldRow>
            <p className={styles.addHint}>{t('imagePin.solutionImageHint')}</p>
            {image.value !== undefined && (
                <SpotTools
                    key={image.value}
                    image={image.value}
                    settings={first}
                    assets={media}
                    answer={{
                        ...answer,
                        onChange: (target) => {
                            setIsReplaced(false);
                            answer.onChange(target);
                        },
                    }}
                    isReplaced={isReplaced}
                />
            )}
        </div>
    );
}

/** Whether the solution picture has other proportions than the first one. */
function useIsStretched(assets: AssetSource, { solutionImage, ratio }: ImagePinType): boolean {
    const [measured, setMeasured] = useState<{ path: string; ratio: number | null } | null>(null);
    useEffect(() => {
        if (solutionImage === undefined) return;
        let isCurrent = true;
        void pictureRatio(assets, solutionImage).then((found) => {
            if (isCurrent) setMeasured({ path: solutionImage, ratio: found });
        });
        return () => {
            isCurrent = false;
        };
    }, [assets, solutionImage]);
    if (!measured?.ratio || measured.path !== solutionImage || ratio === undefined) return false;
    // Both can be rounded to whole pixels.
    return Math.abs(measured.ratio / ratio - 1) > 0.01;
}

const TOOLS = ['point', 'draw'] as const;
type Tool = (typeof TOOLS)[number];

/** How close to an edge a click adds a corner to it, in shares of the longer side. */
const EDGE_REACH = 0.015;

const isCrossing = (outline: readonly Spot[]) => hasCrossingEdges(outline.map(({ x, y }) => [x, y]));

interface SpotToolsProps {
    image: string;
    settings: ImagePinType;
    assets: AssetSource;
    answer: SpotAnswer;
    isReplaced: boolean;
}

/** The picture, and all ways to mark something on it. */
function SpotTools({ image, settings, assets, answer, isReplaced }: SpotToolsProps) {
    const t = useGameTexts();
    const { target } = answer;
    const { ratio = 1, solutionImage } = settings;
    const [view, setView] = useState(WHOLE_IMAGE);
    const [tool, setTool] = useState<Tool>(target?.type === 'area' ? 'draw' : 'point');
    const [drawing, setDrawing] = useState<ShapeCorners | null>(null);
    const [showsSolution, setShowsSolution] = useState(true);
    const isStretched = useIsStretched(assets, settings);

    const saved = target?.type === 'area' ? target.outlines : [];
    const shapes = tool === 'draw' ? (drawing ?? { outlines: saved, isOpen: false }) : null;
    const hasCrossing =
        drawing?.outlines.some((outline, index) => {
            const isOpen = drawing.isOpen && index === drawing.outlines.length - 1;
            return !isOpen && isCrossing(outline);
        }) ?? false;
    const name = target?.name;

    const change = (changed: SpotTarget | null) => {
        setDrawing(null);
        answer.onChange(changed);
    };
    /** Only closed shapes without crossing edges are saved. */
    const changeShapes = (outlines: readonly (readonly Spot[])[], isOpen: boolean) => {
        if (isOpen || outlines.some(isCrossing)) setDrawing({ outlines, isOpen });
        else if (outlines.length === 0) change(null);
        else {
            change({
                type: 'area',
                outlines: outlines.map((outline) => [...outline]),
                ...(name && { name }),
            });
        }
    };
    /** Keeps the radius and the name. */
    const changePoint = ({ x, y }: Spot) => {
        const radius = target?.type === 'point' ? target.radius : undefined;
        change({ type: 'point', x, y, ...(radius !== undefined && { radius }), ...(name && { name }) });
    };
    const clickImage = (spot: Spot) => {
        if (!shapes) {
            changePoint(spot);
            return;
        }
        const { outlines, isOpen } = shapes;
        const last = outlines.at(-1);
        if (isOpen && last) {
            changeShapes(outlines.with(-1, [...last, spot]), true);
            return;
        }
        const added = addCorner(outlines, spot, ratio, EDGE_REACH / view.zoom);
        if (added) changeShapes(added, false);
        else changeShapes([...outlines, [spot]], true);
    };
    const clickCorner = (position: number, index: number) => {
        const outline = shapes?.outlines[position];
        if (!shapes || !outline) return;
        const { outlines, isOpen } = shapes;
        const isUnfinished = isOpen && position === outlines.length - 1;
        if (isUnfinished && index === 0) {
            if (outline.length >= MIN_CORNERS) changeShapes(outlines, false);
            return;
        }
        // Nothing is left of a triangle without one of its corners.
        const removesAll = !isUnfinished && outline.length <= MIN_CORNERS;
        changeShapes(
            removesAll
                ? outlines.toSpliced(position, 1)
                : outlines.with(position, outline.toSpliced(index, 1)),
            isOpen,
        );
    };
    const moveCorner = (position: number, index: number, spot: Spot) => {
        const outline = shapes?.outlines[position];
        if (shapes && outline) {
            changeShapes(shapes.outlines.with(position, outline.with(index, spot)), shapes.isOpen);
        }
    };

    const isTiny = target !== null && !answer.isMixed && isSpotTooSmall(target, settings);
    const toolHint = tool === 'draw' && shapes?.outlines.length && !shapes.isOpen ? 'drawn' : tool;
    return (
        <>
            <Field
                name="answer"
                label={t('editor.answer')}
                hint={`${t(`imagePin.toolHints.${toolHint}`)} ${t('imagePin.zoomHint')}`}
                isGroup
            >
                {() => (
                    <>
                        <FieldRow>
                            <ChoiceField
                                label={t('map.tool')}
                                hidesLabel
                                value={tool}
                                options={TOOLS.map((value) => ({
                                    value,
                                    label: t(`imagePin.tools.${value}`),
                                }))}
                                onChange={(chosen) => {
                                    setTool(chosen);
                                    setDrawing(null);
                                }}
                            />
                            {isTiny && (
                                <Button
                                    icon="map"
                                    onClick={() => {
                                        setTool('point');
                                        change({
                                            type: 'point',
                                            ...middleOfSpot(target),
                                            ...(name && { name }),
                                        });
                                    }}
                                >
                                    {t('map.useAsPoint')}
                                </Button>
                            )}
                            <Button icon="restart" onClick={() => setView(WHOLE_IMAGE)}>
                                {t('play.resetMap')}
                            </Button>
                        </FieldRow>
                        <div className={styles.picturePreview}>
                            <ImageMap
                                path={image}
                                topPath={showsSolution ? solutionImage : undefined}
                                ratio={ratio}
                                assets={assets}
                                label={t('play.imageMap')}
                                view={view}
                                onView={setView}
                                target={target?.type === 'point' ? target : tool === 'draw' ? null : target}
                                shapes={shapes}
                                onPlace={clickImage}
                                onMoveTarget={tool === 'point' ? changePoint : undefined}
                                onMoveCorner={moveCorner}
                                onClickCorner={clickCorner}
                            />
                        </div>
                    </>
                )}
            </Field>
            {solutionImage !== undefined && (
                <Switch
                    label={t('imagePin.showPreview')}
                    checked={showsSolution}
                    onChange={setShowsSolution}
                />
            )}
            {isReplaced && <Notice tone="warning">{t('imagePin.replaced')}</Notice>}
            {isStretched && <Notice tone="warning">{t('imagePin.stretched')}</Notice>}
            {hasCrossing && <Notice tone="error">{t('map.crossing')}</Notice>}
            {drawing && (
                <div>
                    <Button icon="restart" onClick={() => setDrawing(null)}>
                        {t('map.startOver')}
                    </Button>
                </div>
            )}
            {target && (
                <FieldRow>
                    {target.type === 'point' && (
                        <NumberField
                            label={t('imagePin.radius')}
                            hint={t('imagePin.radiusHint')}
                            value={target.radius === undefined ? null : toPercent(target.radius)}
                            maxDecimals={2}
                            accepts={(value) => value === null || (value > 0 && value <= 100)}
                            onChange={(radius) => {
                                const { radius: _old, ...rest } = target;
                                change(radius === null ? rest : { ...rest, radius: fromPercent(radius) });
                            }}
                        />
                    )}
                    <TextField
                        label={t('imagePin.name')}
                        hint={t('map.nameHint')}
                        value={target.name ?? ''}
                        onChange={(text) => {
                            const { name: _old, ...rest } = target;
                            change(text === '' ? rest : { ...rest, name: text });
                        }}
                    />
                </FieldRow>
            )}
            {(target !== null || answer.isMixed) && (
                <div>
                    <Button icon="delete" onClick={() => change(null)}>
                        {t('map.remove')}
                    </Button>
                </div>
            )}
        </>
    );
}

/** Without the tiny mistakes of calculating with decimals. */
const toPercent = (share: number) => Math.round(share * 1e4) / 100;
const fromPercent = (percent: number) => Math.round(percent * 100) / 1e4;

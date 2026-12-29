import { useState } from 'react';
import { parsePlace } from '@/domain/geo/format.ts';
import type { Place, Target } from '@/domain/geo/targets.ts';
import { Button } from '@/presentation/widgets/Button.tsx';
import { FieldRow } from '@/presentation/widgets/Card.tsx';
import { TextField } from '@/presentation/widgets/Fields.tsx';
import { NumberField } from '@/presentation/widgets/NumberField.tsx';
import { useGameTexts } from './texts.ts';

/** Nothing on the globe is further away. */
const MAX_RADIUS = 20_000;

interface TargetFieldsProps {
    target: Target | null;
    /** The rounds have different ones. */
    isMixed: boolean;
    onChange(target: Target | null): void;
    onPlace(place: Place): void;
}

/** What can be written about the place on the map. */
export function TargetFields({ target, isMixed, onChange, onPlace }: TargetFieldsProps) {
    const t = useGameTexts();
    const point = target?.type === 'point' ? target : null;
    return (
        <>
            <FieldRow>
                <CoordinatesField
                    // A click on the map replaces what was typed.
                    key={point ? `${point.lat},${point.lng}` : 'none'}
                    place={point}
                    isMixed={isMixed}
                    onPlace={onPlace}
                />
                {point && (
                    <NumberField
                        label={t('map.radius')}
                        hint={t('map.radiusHint')}
                        value={point.radius ?? null}
                        maxDecimals={2}
                        accepts={(value) => value === null || (value > 0 && value <= MAX_RADIUS)}
                        onChange={(radius) => {
                            const { radius: _old, ...rest } = point;
                            onChange(radius === null ? rest : { ...rest, radius });
                        }}
                    />
                )}
                {target && (
                    <TextField
                        label={t('map.name')}
                        hint={t('map.nameHint')}
                        value={target.name ?? ''}
                        onChange={(name) => {
                            const { name: _old, ...rest } = target;
                            onChange(name === '' ? rest : { ...rest, name });
                        }}
                    />
                )}
            </FieldRow>
            {(target ?? isMixed) && (
                <div>
                    <Button icon="delete" onClick={() => onChange(null)}>
                        {t('map.remove')}
                    </Button>
                </div>
            )}
        </>
    );
}

interface CoordinatesFieldProps {
    place: Place | null;
    isMixed: boolean;
    onPlace(place: Place): void;
}

function CoordinatesField({ place, isMixed, onPlace }: CoordinatesFieldProps) {
    const t = useGameTexts();
    const [text, setText] = useState(place ? `${place.lat}, ${place.lng}` : '');
    const [isLeft, setIsLeft] = useState(false);
    const isWrong = text.trim() !== '' && !parsePlace(text);
    const apply = () => {
        setIsLeft(true);
        const parsed = parsePlace(text);
        if (parsed && (parsed.lat !== place?.lat || parsed.lng !== place.lng)) onPlace(parsed);
    };
    return (
        <TextField
            label={t('map.coordinates')}
            placeholder={t('map.coordinatesExample')}
            error={isLeft && isWrong ? t('map.coordinatesWrong') : null}
            value={text}
            isMixed={isMixed && text === ''}
            onChange={setText}
            onBlur={apply}
            onKeyDown={(event) => {
                if (event.key !== 'Enter') return;
                event.preventDefault();
                apply();
            }}
        />
    );
}

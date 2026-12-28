import type { WinCondition, WinConditionType } from '@/domain/battle/winCondition.ts';
import { useTexts } from '../../i18n/texts.ts';
import { FieldRow } from '../../widgets/Card.tsx';
import { ChoiceField } from '../../widgets/Choices.tsx';
import { IntegerField } from '../../widgets/NumberField.tsx';

const TYPES: readonly WinConditionType[] = ['firstToReach', 'bestOf', 'playAll'];
const DEFAULT_VALUE = 3;

interface WinConditionEditorProps {
    /** Points and units of a game are rounds, those of a battle are games. */
    of: 'game' | 'battle';
    value: WinCondition;
    onChange(value: WinCondition): void;
}

export function WinConditionEditor({ of, value, onChange }: WinConditionEditorProps) {
    const t = useTexts();
    const number = value.type === 'playAll' ? DEFAULT_VALUE : value.value;

    const changeType = (type: WinConditionType) => {
        onChange(type === 'playAll' ? { type } : { type, value: number });
    };
    const valueLabel = () => {
        if (value.type === 'firstToReach') {
            return of === 'game' ? t('creator.roundPointsToReach') : t('creator.battlePointsToReach');
        }
        return of === 'game' ? t('creator.roundsToPlay') : t('creator.gamesToPlay');
    };

    return (
        <FieldRow>
            <ChoiceField
                label={t('creator.winCondition')}
                value={value.type}
                options={TYPES.map((type) => ({
                    value: type,
                    label: t(`creator.winConditions.${type}`),
                    hint: t(`creator.winConditionHints.${type}`),
                }))}
                onChange={changeType}
            />
            {value.type !== 'playAll' && (
                <IntegerField
                    label={valueLabel()}
                    name="winValue"
                    min={1}
                    value={value.value}
                    onChange={(changed) => onChange({ ...value, value: changed })}
                />
            )}
        </FieldRow>
    );
}

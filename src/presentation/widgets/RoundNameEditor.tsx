import type { RoundEditorProps } from '../gameModules/gameUi.ts';
import { useTexts } from '../i18n/texts.ts';
import { common } from './commonValue.ts';
import { TextField } from './Fields.tsx';

interface WithShortName {
    shortName?: string | undefined;
}

type RoundNameEditorProps<Round> = Pick<RoundEditorProps<unknown, Round>, 'rounds' | 'onChange'>;

/** The name of a round in the list of rounds. Part of the title of the page. */
export function RoundNameEditor<Round extends WithShortName>({
    rounds,
    onChange,
}: RoundNameEditorProps<Round>) {
    const t = useTexts();
    return (
        <TextField
            label={t('roundName.label')}
            hidesLabel
            placeholder={t('roundName.label')}
            title={t('roundName.hint')}
            {...common(rounds, ({ shortName }) => shortName ?? '')}
            onChange={(text) =>
                onChange(
                    ({ shortName: _old, ...rest }) =>
                        (text === '' ? rest : { ...rest, shortName: text }) as Round,
                )
            }
        />
    );
}

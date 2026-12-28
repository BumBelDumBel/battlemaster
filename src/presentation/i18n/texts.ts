import i18next, { type i18n } from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { en, type AppTexts } from './en.ts';

/**
 * All texts of the app are in `en.ts`, those of a game in the folder of the game. To add a language,
 * add a file next to each of them and list it in `LANGUAGES` and in the `texts` of the games.
 */

export interface TextTree {
    [key: string]: string | TextTree;
}

export const LANGUAGES = { en } satisfies Record<string, TextTree>;
export type Language = keyof typeof LANGUAGES;

const APP_NAMESPACE = 'app';

/** `results.left_one` and `results.left_other` are both used as `results.left`. */
type WithoutPlural<Key extends string> = Key extends `${infer Base}_${'zero' | 'one' | 'other'}` ? Base : Key;

export type TextKey<Texts> = {
    [Key in keyof Texts & string]: Texts[Key] extends string
        ? WithoutPlural<Key>
        : `${Key}.${TextKey<Texts[Key]>}`;
}[keyof Texts & string];

export type Translate<Texts> = (key: TextKey<Texts>, values?: Record<string, string | number>) => string;

export function createI18n(gameTexts: Record<string, Record<Language, TextTree>>): i18n {
    const languages = Object.keys(LANGUAGES) as Language[];
    const instance = i18next.createInstance();
    void instance.use(initReactI18next).init({
        lng: 'en',
        fallbackLng: 'en',
        defaultNS: APP_NAMESPACE,
        interpolation: { escapeValue: false }, // React already does this.
        resources: Object.fromEntries(
            languages.map((language) => [
                language,
                {
                    [APP_NAMESPACE]: LANGUAGES[language],
                    ...Object.fromEntries(
                        Object.entries(gameTexts).map(([type, texts]) => [type, texts[language]]),
                    ),
                },
            ]),
        ),
    });
    return instance;
}

/** Creates a hook that only accepts existing keys of the given texts. */
export function createTextsHook<Texts>(namespace: string): () => Translate<Texts> {
    return function useNamespaceTexts() {
        const { t } = useTranslation(namespace);
        return t as unknown as Translate<Texts>;
    };
}

export const useTexts = createTextsHook<AppTexts>(APP_NAMESPACE);

/** For texts of a game when it is not known which game it is. */
export function useGameText(): (gameType: string, key: string) => string {
    const { t } = useTranslation();
    return (gameType, key) => t(key, { ns: gameType });
}

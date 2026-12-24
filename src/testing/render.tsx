import { render as renderPlain, type RenderResult } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { gameModules } from '@/games/registry.ts';
import { createI18n } from '@/presentation/i18n/texts.ts';

const i18n = createI18n(Object.fromEntries(gameModules.map(({ logic, ui }) => [logic.type, ui.texts])));

/** Renders with the English texts of the app. */
export function render(element: ReactNode): RenderResult {
    return renderPlain(element, {
        wrapper: ({ children }) => <I18nextProvider i18n={i18n}>{children}</I18nextProvider>,
    });
}

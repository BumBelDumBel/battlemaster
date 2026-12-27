import './configureZod.ts';
import '@fontsource-variable/big-shoulders/wght.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@/presentation/styles/variables.css';
import '@/presentation/styles/base.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import { gameModules } from '@/games/registry.ts';
import { createI18n } from '@/presentation/i18n/texts.ts';
import { ServicesContext } from '@/presentation/state/services.ts';
import { useVolume } from '@/presentation/state/volume.ts';
import { CrashBoundary } from '@/presentation/views/CrashScreen.tsx';
import { App } from './App.tsx';
import { createServices } from './createServices.ts';

const services = createServices();
const i18n = createI18n(Object.fromEntries(gameModules.map(({ logic, ui }) => [logic.type, ui.texts])));

const { volume, soundEffectsVolume, typingSoundsVolume } = services.preferences;
useVolume.setState({ volume, soundEffectsVolume, typingSoundsVolume });
useVolume.subscribe(({ setVolume: _, ...volumes }) => services.preferences.remember(volumes));

const root = document.getElementById('root');
if (!root) throw new Error('The root element is missing');
createRoot(root).render(
    <StrictMode>
        <I18nextProvider i18n={i18n}>
            <CrashBoundary logger={services.logger}>
                <ServicesContext value={services}>
                    <App />
                </ServicesContext>
            </CrashBoundary>
        </I18nextProvider>
    </StrictMode>,
);

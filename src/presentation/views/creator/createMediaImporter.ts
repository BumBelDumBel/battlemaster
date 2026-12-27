import type { BattleEditor, ImportTarget } from '@/application/editing/BattleEditor.ts';
import type { MediaImporter } from '../../gameModules/gameUi.ts';

/** Access to the files of the battle, or of one of its games. */
export function createMediaImporter(editor: BattleEditor, target: ImportTarget): MediaImporter {
    return {
        choose: (accepts, many) => editor.chooseMedia(accepts, many),
        add: (accepts, file) => editor.addMedia(accepts, target, file),
        load(path) {
            const { draft } = editor.store.getState();
            const { assets } =
                target.type === 'battle' ? draft : (draft.games.find(({ key }) => key === target.key) ?? {});
            const asset = assets?.get(path);
            return asset ? Promise.resolve(asset) : Promise.reject(new Error(`${path} is missing`));
        },
    };
}

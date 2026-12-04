import { KeybindingManager, Command as CommandBase } from '@the_dissidents/tauri-keybinding';

export type CommandContext = 'Generic';

export class Command extends CommandBase<CommandContext> {

}

export const Keybinding = new KeybindingManager<CommandContext, Command>({
    contexts: ['Generic'],
    getContext: () => 'Generic',
});

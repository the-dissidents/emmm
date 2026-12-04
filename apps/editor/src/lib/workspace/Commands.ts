import { $_ } from "$lib/I18n";
import { Interface } from "$lib/Interface.svelte";
import { Debug } from "@the_dissidents/tauri-debug";
import { Command, Keybinding } from "../Keybinding";
import { MovableDocument } from "./Document.svelte";
import { Workspace } from "./Workspace.svelte";
import { CommandBinding } from "@the_dissidents/tauri-keybinding";

export const WorkspaceCommands = {
    newDocument: new Command([
        CommandBinding.from(['CmdOrCtrl+N'])
    ], {
        name: () => $_('file.new'),
        call: () => void Workspace.newDocument()
    }),

    editLibrary: new Command([
        CommandBinding.from(['CmdOrCtrl+Alt+L'])
    ], {
        name: () => $_('sync.edit-library'),
        call: () => Workspace.openDocument(Workspace.library)
    }),

    editStylesheet: new Command([
        CommandBinding.from(['CmdOrCtrl+Alt+S'])
    ], {
        name: () => $_('sync.edit-stylesheet'),
        call: () => Workspace.openDocument(Workspace.stylesheet)
    }),

    openDocument: new Command([
        CommandBinding.from(['CmdOrCtrl+O'])
    ], {
        name: () => $_('file.open'),
        call: async () => {
            try {
                await Workspace.askOpenDocument();
            } catch (e) {
                Interface.status.set($_('file.msg.error-open', { values: { error: String(e) } }));
            }
        }
    }),

    saveActiveDocument: new Command([
        CommandBinding.from(['CmdOrCtrl+S'])
    ], {
        name: () => $_('file.save'),
        isApplicable: () => !!Workspace.active,
        call: async () => {
            const doc = Workspace.active;
            Debug.assert(!!doc);
            try {
                if (await doc.save()) Interface.status.set(
                    $_('file.msg.saved', { values: { path: doc.path ?? doc.name } }));
            } catch (e) {
                Interface.status.set($_('file.msg.error-save', { values: { error: String(e) } }));
            }
        }
    }),

    saveActiveDocumentAs: new Command([
        CommandBinding.from(['CmdOrCtrl+Shift+S'])
    ], {
        name: () => $_('file.save-as'),
        isApplicable: () => Workspace.active instanceof MovableDocument,
        call: async () => {
            const doc = Workspace.active;
            Debug.assert(doc instanceof MovableDocument);
            try {
                if (await doc.saveAs()) Interface.status.set($_('file.msg.saved', { values: { path: doc.path ?? doc.name } }));
            } catch (e) {
                Interface.status.set($_('file.msg.error-save', { values: { error: String(e) } }));
            }
        }
    }),
} satisfies Record<string, Command>;

Keybinding.register(WorkspaceCommands);

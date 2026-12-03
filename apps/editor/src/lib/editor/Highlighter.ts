import { RangeSet, RangeSetBuilder, StateEffect } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, ViewUpdate, WidgetType, type DecorationSet } from "@codemirror/view";
import * as emmm from "@the_dissidents/libemmm";
import { emmmDocument, type EmmmParseData } from "./ParseData";
import { Debug } from '@the_dissidents/tauri-debug';

type Range = {
    start: number,
    end: number,
    deco: Decoration
};

const WBR = new class WordBreakWidget extends WidgetType {
    toDOM(): HTMLElement {
        const elem = document.createElement('span');
        elem.innerText = '\u200b';
        return elem;
    }
};

function highlightArgument(
    arg: emmm.ModifierArgument, base: string,
    ranges: Range[]
) {
    function highlight(cls: string, start: number, end: number) {
        ranges.push({ start, end, deco: Decoration.mark({ class: cls }) });
    }

    function wordBreak(at: number) {
        ranges.push({ start: at, end: at, deco: Decoration.widget({
            widget: WBR
        })});
    }

    wordBreak(arg.location.end);

    arg.content.forEach((x) => {
        switch (x.type) {
            case emmm.NodeType.Text:
                return highlight(base + ' em-args', x.location.start, x.location.end);
            case emmm.NodeType.Escaped:
                highlight(base + ' em-escape', x.location.start, x.location.start+1);
                return highlight(base + ' em-args', x.location.start+1, x.location.end);
            case emmm.NodeType.Interpolation:
                const p1 = x.argument.location.start;
                const p2 = x.argument.location.end;
                if (p1 == p2)
                    return highlight(base + ' em-interp', x.location.start, x.location.end);
                else {
                    highlight(base + ' em-interp', x.location.start, p1);
                    highlightArgument(x.argument, base, ranges);
                    return highlight(base + ' em-interp', p2, x.location.end);
                }
            default:
                return;
        }
    });
}

function highlightNode(
    node: emmm.DocumentNode, base: string,
    ranges: Range[], source: emmm.SourceDescriptor
) {
    if (node.type !== emmm.NodeType.Root
     && node.location.source != source) return 0;

    function highlight(cls: string, start: number, end: number) {
        ranges.push({ start, end, deco: Decoration.mark({ class: cls }) });
    }
    switch (node.type) {
        case emmm.NodeType.Root:
        case emmm.NodeType.Paragraph:
            node.content.forEach((x) => highlightNode(x, base, ranges, source));
            return;
        case emmm.NodeType.Group:
            const contentStart = node.content[0]?.location.start ?? node.location.end;
            const contentEnd = node.content.at(-1)?.location.end ?? node.location.start;
            highlight('em-modifier', node.location.start, contentStart);
            highlight('em-modifier', contentEnd, node.location.end);
            node.content.forEach((x) => highlightNode(x, base, ranges, source));
            return;
        case emmm.NodeType.Preformatted:
            return highlight(base + ' em-pre', node.location.start, node.location.end);
        case emmm.NodeType.Text:
            return highlight(base + ' em-text', node.location.start, node.location.end);
        case emmm.NodeType.Escaped:
            highlight(base + ' em-escape', node.location.start, node.location.start+1);
            return highlight(base + ' em-text', node.location.start+1, node.location.end);
        case emmm.NodeType.SystemModifier:
        case emmm.NodeType.InlineModifier:
        case emmm.NodeType.BlockModifier:
            if (node.mod.roleHint)
                base += ' em-role-' + node.mod.roleHint;
            const cls = (node.type == emmm.NodeType.SystemModifier
                ? 'em-system' : 'em-modifier') + base;

            highlight(cls, node.head.start, node.head.end);
            node.arguments.positional.forEach((x) => highlightArgument(x, base, ranges));
            node.arguments.named.forEach((x) => highlightArgument(x, base, ranges));

            if (node.type == emmm.NodeType.InlineModifier
             && node.mod.slotType == emmm.ModifierSlotType.Preformatted)
            {
                highlight(base + ' em-pre',
                    node.head.end, node.location.actualEnd ?? node.location.end);
            } else {
                node.content.forEach((x) => highlightNode(x, base, ranges, source));
            }
            if (node.location.actualEnd)
                highlight(cls, node.location.actualEnd, node.location.end);
            return;
        default:
            Debug.never(node);
    }
}

const refreshHighlighting = StateEffect.define<void>();

export const emmmHighlighter = ViewPlugin.fromClass(class {
    decorations: DecorationSet = RangeSet.empty;
    private highlightedDocument: EmmmParseData | undefined;
    private refreshTimer: ReturnType<typeof setTimeout> | undefined;

    make(doc: EmmmParseData) {
        let ranges: Range[] = [];
        highlightNode(doc.data.root, '', ranges, doc.data.root.source);

        ranges.sort((a, b) => a.start - b.start);
        let builder = new RangeSetBuilder<Decoration>();
        ranges.forEach((x) => builder.add(x.start, x.end, x.deco));
        this.decorations = builder.finish();
        this.highlightedDocument = doc;
    }

    constructor(private view: EditorView) {
        const doc = view.state.field(emmmDocument);
        if (!doc) return;
        this.make(doc);
    }

    update(update: ViewUpdate) {
        // Keep existing marks aligned without rebuilding the composing DOM.
        if (update.docChanged)
            this.decorations = this.decorations.map(update.changes);

        const doc = update.state.field(emmmDocument);
        if (doc && doc !== this.highlightedDocument && !update.view.compositionStarted)
            this.make(doc);
    }

    cancelRefresh() {
        if (this.refreshTimer !== undefined) {
            clearTimeout(this.refreshTimer);
            this.refreshTimer = undefined;
        }
    }

    scheduleRefresh() {
        this.cancelRefresh();
        // Let CodeMirror finish handling compositionend and flush pending text.
        // Ending composition does not necessarily change the document again.
        this.refreshTimer = setTimeout(() => {
            this.refreshTimer = undefined;
            if (!this.view.compositionStarted)
                this.view.dispatch({ effects: refreshHighlighting.of(undefined) });
        }, 0);
    }

    destroy() {
        this.cancelRefresh();
    }
}, {
    decorations: v => v.decorations,
    eventHandlers: {
        compositionstart() { this.cancelRefresh(); },
        compositionend() { this.scheduleRefresh(); },
    },
})

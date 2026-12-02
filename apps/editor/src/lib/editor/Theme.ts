import { EditorView } from "@codemirror/view";

export const emmmTheme = [
    EditorView.baseTheme({
        "&": {
            width: '100%',
            maxWidth: '60em',
            lineHeight: '120%',
            "&.cm-focused": {
                outline: 'none'
            }
        },
        "&light": {
            color: "var(--text-light)",
            backgroundColor: "var(--box-back-light)",
        },
        "&dark": {
            color: "var(--text-dark)",
            backgroundColor: "var(--page-background-dark)",
        },
        ".cm-gutters": {
            fontSize: '85%',
            fontFamily: 'Roboto Mono, Menlo, Consolas, 等线, monospace',
            padding: '0 5px 0 10px',
            // use margin to pad here instead
            marginRight: "15px",
            justifyContent: "right",
            minWidth: '50px',
            border: "none",
            backgroundColor: "var(--editor-accent-light)",
            color: "var(--text-light)",
        },
        "&dark .cm-gutters": {
            backgroundColor: "var(--editor-accent-dark)",
            color: "var(--text-dark)",
        },
        ".cm-content": {
            caretColor: "var(--text-light)",
            fontFamily: 'Roboto Mono, Menlo, Consolas, 等线, monospace',
        },
        "&dark .cm-content": {
            caretColor: "var(--text-dark)",
        },
        "&light .cm-activeLine": {
            backgroundColor: "color-mix(in srgb, var(--editor-accent-light) 13%, transparent)",
        },
        "&dark .cm-activeLine": {
            backgroundColor: "color-mix(in srgb, var(--text-dark) 10%, transparent)",
        },
        "&light .cm-selectionBackground": {
            backgroundColor: "color-mix(in srgb, var(--editor-accent-light) 40%, transparent)",
        },
        "&dark .cm-selectionBackground": {
            backgroundColor: "color-mix(in srgb, var(--accent2-border-dark) 40%, transparent) !important",
        },
        ".cm-line": {
            padding: '0 15px 0 0',
            paddingLeft: 'calc(var(--hanging) + var(--normal))',
            textIndent: 'calc(var(--hanging) * -1)',
            position: 'relative'
        },
        ".fu-indentation-container": {
            display: 'contents'
        },
        ".fu-indentation": {
            width: 'calc(var(--normal) - 2px)',
            borderBottom: '2px dotted var(--separator-light)',
            position: 'absolute',
            left: '1px',
            top: '0.5lh'
        },
        "&dark .fu-indentation": {
            borderBottomColor: 'var(--separator-dark)',
        },
        ".fu-hanging-visualizer": {
            borderLeft: '4px solid var(--separator-light)',
            position: 'absolute',
            left: 'calc(var(--hanging) - 1ch - 4px)',
            top: 'calc(1lh + 2px)',
            bottom: '0',
        },
        "&dark .fu-hanging-visualizer": {
            borderLeftColor: 'var(--separator-dark)',
        },
        ".cm-cursor, .cm-dropCursor": {
            borderLeftWidth: '1.5px'
        },
        ".cm-cursor": {
            display: 'block',
        },
        "&.cm-focused .cm-selectionBackground, ::selection": {
            backgroundColor: "#074"
        },
        ".cm-highlightSpace": {
            backgroundImage: "radial-gradient(circle at 50% 55%, var(--box-back-light) 15%, transparent 5%)"
        },
        "&dark .cm-highlightSpace": {
            backgroundImage: "radial-gradient(circle at 50% 55%, var(--page-background-dark) 15%, transparent 5%)"
        },

        ".em-pre": {
            fontFamily: 'Courier',
            wordBreak: 'break-all'
        },
        ".em-args": {
            color: 'var(--h5-text-light)'
        },
        "&dark .em-args": {
            color: 'var(--h5-text-dark)'
        },
        ".em-escape": {
            color: 'var(--disabled-text-light)'
        },
        "&dark .em-escape": {
            color: 'var(--disabled-text-dark)'
        },
        ".em-interp": {
            color: 'darkorange',
            fontWeight: '600'
        },
        ".em-system": {
            color: 'palevioletred',
            fontWeight: '600'
        },
        ".em-modifier": {
            color: 'steelblue',
            fontWeight: '600'
        },
        ":where(.em-role-link)": {
            color: 'darkblue',
            textDecoration: 'underline',
            textDecorationColor: 'var(--h5-text-light)'
        },
        "&dark :where(.em-role-link)": {
            color: 'lightblue',
            textDecorationColor: 'var(--h5-text-dark)',
        },
        ".em-role-emphasis": {
            fontStyle: 'italic'
        },
        ".em-role-keyword": {
            fontWeight: 'bold'
        },
        ".em-role-highlight": {
            backgroundColor: '#ff9'
        },
        "&dark .em-role-highlight": {
            backgroundColor: '#660'
        },
        ".em-role-commentary": {
            color: 'var(--h5-text-light)',
        },
        "&dark .em-role-commentary": {
            color: 'var(--h5-text-dark)',
        },
        ".em-role-pre": {
            fontFamily: 'Courier',
            wordBreak: 'break-all'
        },
        ":where(.em-role-heading)": {
            color: 'Crimson',
            fontWeight: 'bold'
        },
        ".em-role-comment": {
            color: 'darkgreen',
            fontStyle: 'italic'
        },
        "&dark .em-role-comment": {
            color: 'var(--accent1-border-dark)',
        },

        ".fu-structure-container": {
            height: '100%',
            textAlign: 'right'
        },
        ".fu-structure": {
            display: 'inline-block',
            boxSizeing: 'content-box',
            width: '6px',
            height: '100%',
        },
        ".fu-Top": {
            boxShadow: '0 0.5px 0 white inset, 0 -0.5px 0 white',
            transform: 'translate(0, 6px)',
        },
        ".fu-Bottom": {
            boxShadow: '0 -0.5px 0 white inset, 0 0.5px 0 white',
            transform: 'translate(0, -6px)',
        },
        ".fu-Vertical": {
            boxShadow: '-1px 0 0 white',
            transform: 'translate(50%, 0)',
        },
        ".fu-Begin, .fu-TopJoin": {
            boxShadow: '-1px -0.5px 0 white, 0 0.5px 0 white inset',
            transform: 'translate(50%, 6px)',
        },
        ".fu-End, .fu-BottomJoin": {
            boxShadow: '-1px 0.5px 0 white, 0 -0.5px 0 white inset',
            transform: 'translate(50%, -6px)',
        },
        ".cm-tooltip": {
            border: 'none',
            boxShadow: '3px 2px 5px 0px var(--shadow-light)',
            borderRadius: '4px',
            backgroundColor: 'var(--box-back-light)',
            color: 'var(--text-light)',
            overflow: 'hidden',
            fontSize: '85%'
        },
        "&dark .cm-tooltip": {
            boxShadow: '3px 2px 5px 0px var(--shadow-dark)',
            backgroundColor: 'var(--page-background-dark)',
            color: 'var(--text-dark)',
        },
    })
];

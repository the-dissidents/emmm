import { pseudoElementOriginSelector, splitSelectorList } from "./pseudo-selector.js";
import { calculateSpecificity, compareSpecificity, Specificity } from "./specificity.js";
import { DOMUtil } from "./util.js";

const DEFAULT_INHERITED_PROPERTIES = [
    'border-collapse', 'border-spacing', 'caption-side', 'color', 'cursor',
    'direction', 'empty-cells', 'font-family', 'font-size', 'font-style',
    'font-variant', 'font-weight', 'font-size-adjust', 'font-stretch', 'font',
    'letter-spacing', 'line-height', 'list-style-image', 'list-style-position',
    'list-style-type', 'list-style', 'orphans', 'quotes', 'tab-size',
    'text-align', 'text-align-last', 'text-decoration-color', 'text-indent',
    'text-justify', 'text-shadow', 'text-transform', 'visibility', 'white-space',
    'widows', 'word-break', 'word-spacing', 'word-wrap',
];

const PRESERVED_WHITE_SPACE = new Set([
    "pre",
    "pre-wrap",
    "pre-line",
    "break-spaces",
]);

const PRESERVED_WHITE_SPACE_COLLAPSE = new Set([
    "preserve",
    "preserve-breaks",
]);

const NON_CONTENT_TAGS = "script, style, title, br";

export type InlineCssOptions = {
    removeStyleTags?: boolean,
    removeClasses?: boolean,
    filter?: (el: HTMLElement) => boolean,
};

type Rule = {
    rule: CSSStyleRule;
    specificity: Specificity;
    sourceOrder: number;
};

type PseudoElement = '::before' | '::after';

type PseudoRule = Rule & {
    pseudo: PseudoElement;
    originSelector: string;
};

type PseudoData = {
    text: string;
    styles: Map<string, { value: string; priority: string }>;
};

const PSEUDO_ELEMENTS: PseudoElement[] = ['::before', '::after'];

function collectRules(doc: Document): Rule[] {
    const allRules: Rule[] = [];
    doc.querySelectorAll('style').forEach(style => {
        Array.from(style.sheet?.cssRules ?? []).forEach(rule => {
            if (rule.constructor.name == 'CSSStyleRule') {
                const styleRule = rule as CSSStyleRule;
                allRules.push({
                    rule: styleRule,
                    specificity: calculateSpecificity(styleRule.selectorText),
                    sourceOrder: allRules.length,
                });
            }
        });
    });
    return allRules;
}

function collectPseudoRules(doc: Document): PseudoRule[] {
    const pseudoRules: PseudoRule[] = [];

    for (const base of collectRules(doc)) {
        for (const selector of splitSelectorList(base.rule.selectorText)) {
            for (const pseudo of PSEUDO_ELEMENTS) {
                const originSelector = pseudoElementOriginSelector(
                    selector, pseudo.slice(2) as 'before' | 'after');
                if (originSelector === null) continue;
                pseudoRules.push({
                    rule: base.rule,
                    specificity: calculateSpecificity(selector),
                    sourceOrder: base.sourceOrder,
                    pseudo,
                    originSelector,
                });
            }
        }
    }

    return pseudoRules;
}

function sortRulesByCascade(rules: Rule[]): void {
    rules.sort((a, b) => {
        const specCompare = compareSpecificity(a.specificity, b.specificity);
        return specCompare !== 0 ? specCompare : a.sourceOrder - b.sourceOrder;
    });
}

function cascadeDeclarations(rules: Rule[]) {
    const finalStyles = new Map<string, { value: string; priority: string }>();

    rules.forEach(({ rule }) => {
        [...rule.style].forEach(propName => {
            const value = rule.style.getPropertyValue(propName);
            const priority = rule.style.getPropertyPriority(propName);

            const existing = finalStyles.get(propName);
            if (!existing || priority === 'important' || existing.priority !== 'important') {
                finalStyles.set(propName, { value, priority });
            }
        });
    });

    return finalStyles;
}

function matchesOrigin(element: HTMLElement, selector: string): boolean {
    if (selector === '*') return true;
    try {
        return element.matches(selector);
    } catch (_) {
        return false;
    }
}

function pseudoDeclarations(
    element: HTMLElement,
    pseudo: PseudoElement,
    rules: PseudoRule[]
): Map<string, { value: string; priority: string }> {
    const matching = rules.filter(
        rule => rule.pseudo === pseudo && matchesOrigin(element, rule.originSelector));
    sortRulesByCascade(matching);
    return cascadeDeclarations(matching);
}

export function inlineBeforeAfter(win: Window) {
    const doc = win.document;
    const body = doc.body;
    if (!body) return;

    const pseudoRules = collectPseudoRules(doc);
    const pending = new Map<HTMLElement, { before?: PseudoData; after?: PseudoData }>();

    // Snapshot the pseudo content and styles before mutating the DOM.
    for (const element of [body, ...body.querySelectorAll<HTMLElement>('*')]) {
        const before = getPseudo(element, '::before');
        const after = getPseudo(element, '::after');
        if (before || after) pending.set(element, { before, after });
    }

    for (const [element, { before, after }] of pending) {
        if (before) {
            const span = createPseudoSpan(before);
            element.insertBefore(span, element.firstChild);
        }
        if (after) {
            const span = createPseudoSpan(after);
            element.appendChild(span);
        }
    }

    function getPseudo(element: HTMLElement, pseudo: PseudoElement): PseudoData | undefined {
        const content = win
            .getComputedStyle(element, pseudo)
            .getPropertyValue('content')
            .trim();

        if (!content || content === 'none' || content === 'normal') return;

        return {
            text: DOMUtil.parseCssContent(content),
            styles: pseudoDeclarations(element, pseudo, pseudoRules),
        };
    }

    function createPseudoSpan(data: PseudoData): HTMLSpanElement {
        const span = doc.createElement('span');

        data.styles.forEach(({ value, priority }, prop) => {
            // `content` belongs to the pseudo-element, not the replacement span.
            if (prop.toLowerCase() !== 'content')
                span.style.setProperty(prop, value, priority);
        });

        span.textContent = data.text;
        return span;
    }
}

export function convertNewlines(win: Window, root?: Node) {
    const doc = win.document;
    root ??= doc.body;

    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const toProcess: Text[] = [];

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node as Text;
        const parent = text.parentElement;
        if (!parent
         || !/[\r\n]/.test(text.data)
         || text.data.trim() === ""
         || parent.closest(NON_CONTENT_TAGS)) continue;

        const style = win.getComputedStyle(parent);
        const whiteSpaceCollapse = style
            .getPropertyValue("white-space-collapse").trim();

        const preservesBreaks =
               PRESERVED_WHITE_SPACE.has(style.whiteSpace)
            || PRESERVED_WHITE_SPACE_COLLAPSE.has(whiteSpaceCollapse);

        if (preservesBreaks)
            toProcess.push(text);
    }

    for (const text of toProcess) {
        const content: (Node | string)[] = [];
        const parts = text.data.split(/\r\n?|\n/);

        parts.forEach((part, index) => {
            if (index > 0)
                content.push(doc.createElement("br"));
            if (part)
                content.push(part);
        });

        text.replaceWith(...content);
        console.log(content);
    }
}

export function inlineCss(doc: Document, options: InlineCssOptions = {}) {
    const allRules = collectRules(doc);

    const allElements = [doc.body, ...Array.from(doc.body.querySelectorAll<HTMLElement>('*'))];
    allElements.forEach(element => {
        if (element.matches(NON_CONTENT_TAGS)) return;

        const matchingRules: Rule[] =
            allRules.filter(x => element.matches(x.rule.selectorText));

        sortRulesByCascade(matchingRules);

        const finalStyles = cascadeDeclarations(matchingRules);

        finalStyles.forEach(({ value, priority }, prop) => {
            element.style.setProperty(prop, value, priority);
        });
    });

    const filtered = options.filter ?  allElements.filter(options.filter) : allElements;
    if (options.filter) {
        function simulateInheritance(el: HTMLElement) {
            if (el !== doc.body && filtered.find((x) => x.contains(el))) {
                const computed = getComputedStyle(el);
                if (computed.display !== 'contents' && computed.display !== 'none')
                    for (const prop of DEFAULT_INHERITED_PROPERTIES) {
                        if (el.style.getPropertyValue(prop) === ''
                         && el.parentElement?.style.getPropertyValue(prop) === '')
                        {
                            el.style.setProperty(prop, computed.getPropertyValue(prop), '');
                        }
                    }
            }

            for (const child of el.children) {
                const ch = child as HTMLElement;
                simulateInheritance(ch);
            }
        }
        simulateInheritance(doc.body);
    }

    if (options.removeStyleTags)
        doc.querySelectorAll('style').forEach(
            style => style.parentNode?.removeChild(style));

    if (options.removeClasses)
        doc.body.querySelectorAll('*').forEach(
            elem => elem.removeAttribute('class'));

    return filtered;
}

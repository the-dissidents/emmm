/**
 * Splits a selector list on top-level commas.
 */
export function splitSelectorList(selectorText: string): string[] {
    const selectors: string[] = [];
    let start = 0;
    let depth = 0;
    let quote: string | null = null;

    for (let i = 0; i < selectorText.length; i++) {
        const ch = selectorText[i];

        if (quote) {
            if (ch === '\\') i++;
            else if (ch === quote) quote = null;
            continue;
        }

        if (ch === '\\') {
            i++;
        } else if (ch === '"' || ch === "'") {
            quote = ch;
        } else if (ch === '[' || ch === '(') {
            depth++;
        } else if (ch === ']' || ch === ')') {
            depth = Math.max(0, depth - 1);
        } else if (ch === ',' && depth === 0) {
            selectors.push(selectorText.slice(start, i).trim());
            start = i + 1;
        }
    }

    selectors.push(selectorText.slice(start).trim());
    return selectors.filter(Boolean);
}

/**
 * Returns the originating-element selector for a `::before`/`::after` rule,
 * or `null` when the selector does not target the given pseudo-element.
 *
 * For example, `li.ordered::before` becomes `li.ordered`.
 */
export function pseudoElementOriginSelector(
    selector: string,
    pseudo: 'before' | 'after'
): string | null {
    let result = '';
    let found = false;
    let depth = 0;
    let quote: string | null = null;

    for (let i = 0; i < selector.length;) {
        const ch = selector[i];

        if (quote) {
            result += ch;
            if (ch === '\\') {
                if (i + 1 < selector.length) result += selector[++i];
            } else if (ch === quote) {
                quote = null;
            }
            i++;
            continue;
        }

        if (ch === '\\') {
            result += ch;
            if (i + 1 < selector.length) result += selector[++i];
            i++;
            continue;
        }

        if (ch === '"' || ch === "'") {
            quote = ch;
            result += ch;
            i++;
            continue;
        }

        if (ch === '[' || ch === '(') {
            depth++;
            result += ch;
            i++;
            continue;
        }

        if (ch === ']' || ch === ')') {
            depth = Math.max(0, depth - 1);
            result += ch;
            i++;
            continue;
        }

        if (ch === ':' && depth === 0) {
            const doubleColon = selector[i + 1] === ':';
            let j = i + (doubleColon ? 2 : 1);
            const nameStart = j;
            while (j < selector.length && /[\w-]/.test(selector[j])) j++;
            const name = selector.slice(nameStart, j).toLowerCase();

            if (name === 'before' || name === 'after') {
                if (name !== pseudo) return null;
                // Pseudo-elements cannot be chained, so a second match is invalid.
                if (found) return null;
                found = true;
                i = j;
                continue;
            }

            if (doubleColon) return null;

            result += selector.slice(i, j);
            i = j;
            continue;
        }

        result += ch;
        i++;
    }

    return found ? result.trim() || '*' : null;
}

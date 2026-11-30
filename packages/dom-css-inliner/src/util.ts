function decodeCssEscapes(raw: string): string {
    // Escaped newlines are line continuations and produce no character.
    // Hex escapes consume up to six digits and one optional trailing space.
    return raw.replace(
        /\\(?:([0-9a-fA-F]{1,6})(?:[ \t\n\r\f])?|(\r\n|[\n\r\f])|(.))/gs,
        (
            _match: string,
            hex: string | undefined,
            newline: string | undefined,
            char: string | undefined
        ): string => {
            if (hex !== undefined) {
                const codepoint = parseInt(hex, 16);
                if (codepoint === 0
                 || codepoint > 0x10ffff
                 || (codepoint >= 0xd800 && codepoint <= 0xdfff))
                    return "\ufffd";
                return String.fromCodePoint(codepoint);
            }
            if (newline !== undefined) return "";
            return char ?? "";
        }
    );
}

function readCssString(input: string, start: number): { value: string; end: number } {
    const quote = input[start];
    let raw = "";
    let i = start + 1;

    while (i < input.length) {
        const ch = input[i];
        if (ch === quote)
            return { value: decodeCssEscapes(raw), end: i + 1 };

        // Keep the escape sequence intact; decodeCssEscapes() handles it.
        if (ch === "\\") {
            raw += ch;
            i++;
            if (i < input.length) raw += input[i++];
            continue;
        }

        raw += ch;
        i++;
    }

    throw new Error("Invalid CSS string: missing closing quote");
}

function skipCssComponent(input: string, start: number): number {
    let depth = 0;
    let i = start;

    while (i < input.length) {
        const ch = input[i];
        if (ch === '"' || ch === "'") {
            i = readCssString(input, i).end;
        } else if (ch === "\\") {
            i += 2;
        } else if (ch === "(") {
            depth++;
            i++;
        } else if (ch === ")") {
            i++;
            if (depth === 0) return i;
            depth--;
        } else if (depth === 0 && /\s/.test(ch)) {
            return i;
        } else {
            i++;
        }
    }

    return i;
}

export const DOMUtil = {
    pathOf(el: Element) {
        const path: string[] = [];
        while (true) {
            let selector = el.nodeName.toLowerCase();
            if (el.id) {
                selector += '#' + el.id;
                path.unshift(selector);
                break;
            } else {
                let sib = el, nth = 1;
                while (sib.previousElementSibling) {
                    sib = sib.previousElementSibling;
                    nth++;
                }
                selector += ":nth-child(" + nth + ")";
            }
            path.unshift(selector);
            if (!el.parentElement) break;
            el = el.parentElement;
        }
        return path.join(' > ');
    },

    /**
     * Parses a computed `content` value into its textual representation.
     *
     * Computed `content` is not necessarily a single CSS string: a declaration
     * such as `content: attr(data-value) "."` may serialize as `"3" "."`.
     * Each quoted string contributes to the result; whitespace between
     * components is not rendered. Unresolved components such as
     * `counter(...)` or `attr(...)` cannot be represented as text and are
     * skipped.
     */
    parseCssContent(content: string): string {
        if (!content) return "";

        let result = "";
        let i = 0;

        while (i < content.length) {
            const ch = content[i];
            if (/\s/.test(ch)) {
                i++;
            } else if (ch === '"' || ch === "'") {
                const parsed = readCssString(content, i);
                result += parsed.value;
                i = parsed.end;
            } else {
                i = skipCssComponent(content, i);
            }
        }

        return result;
    }
}

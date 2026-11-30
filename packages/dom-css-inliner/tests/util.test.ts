import { test } from 'uvu';
import * as assert from 'uvu/assert';
import { DOMUtil } from '../src/util.js';

function expectContent(input: string, expected: string) {
  test(`parseCssContent(${JSON.stringify(input)}) → ${JSON.stringify(expected)}`, () => {
    assert.is(DOMUtil.parseCssContent(input), expected);
  });
}

// A computed `content` value may contain several string components.
// This is what `content: attr(data-value) "."` serializes to in WebKit.
expectContent('"3" "."', '3.');
expectContent("'3' '.'", '3.');
expectContent('"3."', '3.');
expectContent('"a" "b" "c"', 'abc');
expectContent('"a"   "b"', 'ab');

// Whitespace around components is not rendered.
expectContent('  "hello"  ', 'hello');
expectContent('""', '');

// Escapes inside individual strings.
expectContent('"a\\"b"', 'a"b');
expectContent("'a\\'b'", "a'b");
expectContent('"a\\\\b"', 'a\\b');
expectContent('"\\2014"', '\u2014');
expectContent('"\\2014 "', '\u2014');
expectContent('"a\\\nb"', 'ab');
expectContent('"\\0"', '\ufffd');

// Unresolved components cannot be turned into text, but must not throw.
expectContent('counter(n) "."', '.');
expectContent('counters(n, ".") "."', '.');
expectContent('attr(data-value) "."', '.');
expectContent('url("x.png") "!"', '!');
expectContent('none', '');
expectContent('', '');

// Malformed strings are still rejected.
test('unterminated CSS string throws', () => {
  assert.throws(() => DOMUtil.parseCssContent('"abc'));
});

test.run();

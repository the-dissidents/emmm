import { test } from 'uvu';
import * as assert from 'uvu/assert';
import { pseudoElementOriginSelector, splitSelectorList } from '../src/pseudo-selector.js';

function expectSplit(input: string, expected: string[]) {
  test(`splitSelectorList(${JSON.stringify(input)})`, () => {
    assert.equal(splitSelectorList(input), expected);
  });
}

function expectOrigin(
  selector: string,
  pseudo: 'before' | 'after',
  expected: string | null
) {
  test(`"${selector}" → ${pseudo} origin ${JSON.stringify(expected)}`, () => {
    assert.is(pseudoElementOriginSelector(selector, pseudo), expected);
  });
}

expectSplit('a, b', ['a', 'b']);
expectSplit(':is(a, b), c', [':is(a, b)', 'c']);
expectSplit('[data-x="a,b"], c', ['[data-x="a,b"]', 'c']);
expectSplit('a:not(.x, .y)', ['a:not(.x, .y)']);
expectSplit('.a\\,b, .c', ['.a\\,b', '.c']);

expectOrigin('.ordered::before', 'before', '.ordered');
expectOrigin('.ordered::before', 'after', null);
expectOrigin('li:before', 'before', 'li');
expectOrigin('li:after', 'after', 'li');
expectOrigin('::before', 'before', '*');
expectOrigin('*::after', 'after', '*');
expectOrigin('a:hover::before', 'before', 'a:hover');
expectOrigin('.a:not(.b)::before', 'before', '.a:not(.b)');
expectOrigin(':is(.a, .b)::before', 'before', ':is(.a, .b)');
expectOrigin('[data-x="::before"]', 'before', null);
expectOrigin('li::marker', 'before', null);
expectOrigin('li::after::marker', 'after', null);
expectOrigin('.a\\:b::before', 'before', '.a\\:b');

test.run();

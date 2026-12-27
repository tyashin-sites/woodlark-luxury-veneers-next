// @ts-nocheck: run by node --test, which needs the .ts import extension
import assert from 'node:assert/strict';
import test from 'node:test';
import { brandKitCss, parseBrandKit } from './brand-kit-css.ts';

const site = {
  designed: { primary: '#007050' },
  tokens: { primary: ['--p', '--p2|hsl', '--p3|oklch'], background: ['--bg'], text: ['--fg'] },
};
const css = (colorsSet, s = site) => brandKitCss(parseBrandKit({ colorsSet }), s);

test('nothing to override: empty kit, or the colours the site was designed with', () => {
  for (const kit of [null, {}, { logo: null, colorsSet: {} }, { colors: { primary: '#ff0000' } }]) {
    assert.equal(brandKitCss(parseBrandKit(kit), site), '');
  }
  assert.equal(css({ primary: '#007050' }), '');
});

test('a changed colour is written in each token format', () => {
  assert.equal(css({ primary: '#ff0000' }), 'html:root:root{--p:#ff0000;--p2:0 100% 50%;--p3:0.628 0.2577 29.2}');
});

test('background and text move only as a pair', () => {
  assert.equal(css({ background: '#000000' }), '');
  assert.match(css({ background: '#000000', text: '#ffffff' }), /--bg:#000000;--fg:#ffffff/);
});

test('dark scheme gets a lifted primary, never the light ground', () => {
  const out = css({ primary: '#ff0000', background: '#fff', text: '#000' }, { ...site, dark: { primaryFrom: 'primary' } });
  const dark = out.slice(out.indexOf('(prefers-color-scheme: dark)'));
  assert.match(dark, /--brand-primary:color-mix\(in oklab, #ff0000 70%, #ffffff\)/);
  assert.doesNotMatch(dark, /--bg/);
});

test('unsafe values are dropped', () => {
  assert.equal(css({ primary: 'red;}</style>' }), '');
  assert.deepEqual(parseBrandKit({ logo: { light: 'javascript:alert(1)', dark: 'https://x.test/d.png' } }).logo, {
    light: undefined,
    dark: 'https://x.test/d.png',
  });
});

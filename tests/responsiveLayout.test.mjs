import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BREAKPOINTS,
  getViewportMode,
  isDrawerViewport,
  getDefaultPanelVisibility,
} from '../src/utils/responsiveLayout.js';

test('BREAKPOINTS define limiares esperados do Tailwind', () => {
  assert.deepEqual(BREAKPOINTS, {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
  });
});

test('getViewportMode classifica mobile, tablet, compact e desktop corretamente', () => {
  assert.equal(getViewportMode(360), 'mobile');
  assert.equal(getViewportMode(639), 'mobile');
  assert.equal(getViewportMode(640), 'tablet');
  assert.equal(getViewportMode(768), 'tablet');
  assert.equal(getViewportMode(1023), 'tablet');
  assert.equal(getViewportMode(1024), 'compact');
  assert.equal(getViewportMode(1279), 'compact');
  assert.equal(getViewportMode(1280), 'desktop');
  assert.equal(getViewportMode(1920), 'desktop');
});

test('getViewportMode e helpers tratam entradas invalidas com fallback seguro para desktop', () => {
  for (const invalid of [undefined, null, NaN, -100, Infinity, '1024']) {
    assert.equal(getViewportMode(invalid), 'desktop');
    assert.equal(isDrawerViewport(invalid), false);
    assert.deepEqual(getDefaultPanelVisibility(invalid), { left: true, right: true });
  }
});

test('isDrawerViewport ativa modo drawer apenas abaixo de lg (1024px)', () => {
  assert.equal(isDrawerViewport(360), true);
  assert.equal(isDrawerViewport(639), true);
  assert.equal(isDrawerViewport(768), true);
  assert.equal(isDrawerViewport(1023), true);
  assert.equal(isDrawerViewport(1024), false);
  assert.equal(isDrawerViewport(1280), false);
});

test('getDefaultPanelVisibility ajusta paineis laterais conforme largura inicial', () => {
  assert.deepEqual(getDefaultPanelVisibility(360), { left: false, right: false });
  assert.deepEqual(getDefaultPanelVisibility(768), { left: false, right: false });
  assert.deepEqual(getDefaultPanelVisibility(1023), { left: false, right: false });
  assert.deepEqual(getDefaultPanelVisibility(1024), { left: false, right: true });
  assert.deepEqual(getDefaultPanelVisibility(1279), { left: false, right: true });
  assert.deepEqual(getDefaultPanelVisibility(1280), { left: true, right: true });
  assert.deepEqual(getDefaultPanelVisibility(1920), { left: true, right: true });
});

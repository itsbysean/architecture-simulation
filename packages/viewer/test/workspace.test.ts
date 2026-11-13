import { describe, expect, it } from 'vitest';
import { resizeKeyDelta, workspaceDefaults, workspaceLayout } from '../src/workspace';

describe('Studio view-only panel constraints', () => {
  it('uses approved defaults without mutating caller preferences', () => {
    const preferences = workspaceDefaults(); const before = structuredClone(preferences);
    const layout = workspaceLayout(1280, 720, 60, preferences);
    expect(layout.mode).toBe('desktop'); expect(layout.sizes).toEqual({ sidebar: 208, inspector: 280, results: 176 });
    expect(preferences).toEqual(before);
  });
  it('protects the central width as both side panes approach their maxima', () => {
    const preferences = workspaceDefaults(); preferences.sidebar.size = 304; preferences.inspector.size = 384;
    const small = workspaceLayout(1200, 720, 60, preferences);
    expect(1200 - 48 - small.sizes.sidebar - small.sizes.inspector - 2).toBeGreaterThanOrEqual(560);
    expect(small.maxima.sidebar).toBe(206);
    expect(workspaceLayout(1920, 1080, 60, preferences).sizes).toMatchObject({ sidebar: 304, inspector: 384 });
  });
  it('bounds results height to leave room for the drawing and header', () => {
    const preferences = workspaceDefaults(); preferences.results.size = 360;
    const layout = workspaceLayout(1280, 720, 60, preferences);
    expect(layout.sizes.results).toBe(176);
    expect(720 - 60 - 36 - layout.sizes.results).toBeGreaterThanOrEqual(448);
  });
  it('uses compact rails and narrow/short reflow without erasing desktop preferences', () => {
    const preferences = workspaceDefaults();
    const compact = workspaceLayout(1024, 768, 60, preferences);
    expect(compact.mode).toBe('compact'); expect(compact.sizes).toMatchObject({ sidebar: 48, inspector: 48 });
    expect(workspaceLayout(1024, 768, 60, preferences, true).sizes.sidebar).toBe(208);
    expect(workspaceLayout(390, 844, 150, preferences)).toMatchObject({ mode: 'narrow', flow: true });
    expect(workspaceLayout(1440, 500, 60, preferences)).toMatchObject({ mode: 'compact', flow: true });
    expect(workspaceLayout(1440, 900, 60, preferences).sizes).toMatchObject({ sidebar: 208, inspector: 280 });
  });
  it('keeps explicit collapse independent of preferred sizes', () => {
    const preferences = workspaceDefaults(); preferences.sidebar.collapsed = true; preferences.results.collapsed = true;
    expect(workspaceLayout(1440, 900, 60, preferences).sizes).toMatchObject({ sidebar: 48, results: 48 });
    preferences.sidebar.collapsed = false; expect(workspaceLayout(1440, 900, 60, preferences).sizes.sidebar).toBe(208);
  });
  it('maps keyboard movement to the separator direction, with a coarse step', () => {
    expect(resizeKeyDelta('sidebar', 'ArrowRight', false)).toBe(8);
    expect(resizeKeyDelta('sidebar', 'ArrowLeft', true)).toBe(-32);
    expect(resizeKeyDelta('inspector', 'ArrowLeft', false)).toBe(8);
    expect(resizeKeyDelta('inspector', 'ArrowRight', true)).toBe(-32);
    expect(resizeKeyDelta('results', 'ArrowUp', false)).toBe(8);
    expect(resizeKeyDelta('results', 'ArrowDown', true)).toBe(-32);
    expect(resizeKeyDelta('sidebar', 'ArrowDown', false)).toBeUndefined();
    expect(resizeKeyDelta('results', 'ArrowLeft', false)).toBeUndefined();
  });
});

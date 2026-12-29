import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TOKEN_FILES } from '@gabiliz/forge-shared';
import { describe, expect, it } from 'vitest';
import * as tokens from '../dist/js/index.js';

const root = join(import.meta.dirname, '..');
const css = readFileSync(join(root, 'dist/css/tokens.css'), 'utf8');
const { duration, easing } = JSON.parse(
  readFileSync(join(root, 'src/core/motion.json'), 'utf8'),
).motion;
const ms = (name: string) => Number.parseInt(duration[name].$value, 10);
const names = (group: object) => Object.keys(group).filter((key) => !key.startsWith('$'));

describe('motion tokens', () => {
  it('reach the CSS, `vars` and the JS constants', () => {
    expect(css).toContain('--forge-motion-duration-popup-enter: 0.16s;');
    expect(css).toContain('--forge-motion-easing-enter-exit: cubic-bezier(0.23, 1, 0.32, 1);');
    expect(tokens.vars.motion.duration['popup-enter']).toBe(
      'var(--forge-motion-duration-popup-enter)',
    );
    expect(tokens.ForgeMotionDurationPopupEnter).toBe('160ms');
    expect(tokens.ForgeMotionEasingEnterExit).toEqual([0.23, 1, 0.32, 1]);
  });

  it('stay out of the Token Studio (ADR 0009)', () => {
    expect(TOKEN_FILES).not.toContain('core/motion.json');
  });

  it.each(names(duration))('%s is under 300ms', (name) => {
    expect(ms(name)).toBeGreaterThan(0);
    expect(ms(name)).toBeLessThan(300);
  });

  it.each(['popup', 'dialog', 'toast'])('%s leaves faster than it enters', (name) => {
    expect(ms(`${name}-exit`)).toBeLessThan(ms(`${name}-enter`));
  });

  it.each(names(easing))('%s does not start slowly and end fast (ease-in)', (name) => {
    const [, , x2, y2] = easing[name].$value;
    // An ease-in curve arrives at full speed, so its last control point sits on or below the diagonal.
    expect(y2).toBeGreaterThan(x2);
  });
});

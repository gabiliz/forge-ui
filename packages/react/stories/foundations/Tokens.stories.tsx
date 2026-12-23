import { vars } from '@gabiliz/forge-tokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties, ReactNode } from 'react';

const meta = {
  title: 'Foundations/Tokens',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Leaf = Record<string, string>;
const { brand, gray, blue, red, green, amber, alpha, ...semantic } = vars.color;
const palette = { brand, gray, blue, red, green, amber, alpha };

/** `var(--forge-color-bg-canvas)` → `--forge-color-bg-canvas` */
const varName = (ref: string) => ref.slice(4, -1);

const page: CSSProperties = {
  padding: vars.space[8],
  minHeight: '100vh',
  background: vars.color.bg.canvas,
  color: vars.color.fg.default,
};
const heading: CSSProperties = {
  fontSize: vars.font.size.xl,
  fontWeight: vars.font.weight.semibold,
  margin: `${vars.space[8]} 0 ${vars.space[4]}`,
};
const code: CSSProperties = {
  fontFamily: vars.font.family.mono,
  fontSize: vars.font.size.xs,
  color: vars.color.fg.muted,
};
const grid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(12rem, 1fr))',
  gap: vars.space[4],
  listStyle: 'none',
  padding: 0,
  margin: 0,
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 style={heading}>{title}</h2>
      {children}
    </section>
  );
}

function Swatches({ group }: { group: Leaf }) {
  return (
    <ul style={grid}>
      {Object.entries(group).map(([name, ref]) => (
        <li key={name}>
          <div
            style={{
              height: vars.space[12],
              background: ref,
              borderRadius: vars.radius.md,
              border: `1px solid ${vars.color.border.default}`,
            }}
          />
          <div style={{ marginTop: vars.space[2], fontWeight: vars.font.weight.medium }}>
            {name}
          </div>
          <code style={code}>{varName(ref)}</code>
        </li>
      ))}
    </ul>
  );
}

export const SemanticColors: Story = {
  render: () => (
    <main style={page}>
      <h1 style={{ margin: 0 }}>Semantic colors</h1>
      <p style={{ color: vars.color.fg.muted }}>
        Theme-aware. Switch the theme in the toolbar; components only ever use these.
      </p>
      {Object.entries(semantic).map(([group, tokens]) => (
        <Section key={group} title={group}>
          <Swatches group={tokens as Leaf} />
        </Section>
      ))}
    </main>
  ),
};

export const Palette: Story = {
  render: () => (
    <main style={page}>
      <h1 style={{ margin: 0 }}>Palette (primitives)</h1>
      <p style={{ color: vars.color.fg.muted }}>
        Raw values. Semantic tokens reference these; components should not.
      </p>
      {Object.entries(palette).map(([hue, tokens]) => (
        <Section key={hue} title={hue}>
          <Swatches group={tokens as Leaf} />
        </Section>
      ))}
    </main>
  ),
};

export const Spacing: Story = {
  render: () => (
    <main style={page}>
      <h1 style={{ margin: 0 }}>Spacing</h1>
      <ul style={{ ...grid, gridTemplateColumns: '1fr' }}>
        {Object.entries(vars.space).map(([step, ref]) => (
          <li key={step} style={{ display: 'flex', alignItems: 'center', gap: vars.space[4] }}>
            <code style={{ ...code, width: '10rem' }}>{varName(ref)}</code>
            <div
              style={{ width: ref, height: vars.space[4], background: vars.color.accent.default }}
            />
          </li>
        ))}
      </ul>
    </main>
  ),
};

export const Typography: Story = {
  render: () => (
    <main style={page}>
      <h1 style={{ margin: 0 }}>Typography</h1>
      <ul style={{ ...grid, gridTemplateColumns: '1fr' }}>
        {Object.entries(vars.font.size)
          .reverse()
          .map(([step, ref]) => (
            <li key={step}>
              <code style={code}>{varName(ref)}</code>
              <p style={{ fontSize: ref, margin: 0 }}>
                The quick brown fox jumps over the lazy dog
              </p>
            </li>
          ))}
      </ul>
    </main>
  ),
};

export const RadiusAndShadow: Story = {
  render: () => (
    <main style={page}>
      <h1 style={{ margin: 0 }}>Radius &amp; shadow</h1>
      {(['radius', 'shadow'] as const).map((kind) => (
        <Section key={kind} title={kind}>
          <ul style={grid}>
            {Object.entries(vars[kind]).map(([step, ref]) => (
              <li key={step}>
                <div
                  style={{
                    height: vars.space[16],
                    background: vars.color.bg.surface,
                    border: `1px solid ${vars.color.border.default}`,
                    ...(kind === 'radius'
                      ? { borderRadius: ref }
                      : { boxShadow: ref, borderRadius: vars.radius.md }),
                  }}
                />
                <code style={code}>{varName(ref)}</code>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </main>
  ),
};

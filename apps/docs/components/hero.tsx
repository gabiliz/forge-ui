import Link from 'next/link';

const facts = [
  ['19', 'Components'],
  ['3', 'Themes'],
  ['42', 'Contrast pairs checked'],
  ['541 B', 'Button, gzipped'],
] as const;

export function Hero() {
  return (
    <div className="hero">
      <h1>
        Forge UI
        <span aria-hidden="true" className="dot">
          .
        </span>
      </h1>
      <p className="lead">Accessible, themeable React components built on typed design tokens.</p>
      <div className="row">
        <Link href="/getting-started" className="pill" data-solid>
          Get started
        </Link>
        <a href="https://github.com/gabiliz/forge-ui" className="pill">
          GitHub
        </a>
      </div>
      <dl className="facts">
        {facts.map(([value, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

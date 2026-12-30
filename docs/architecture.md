# Architecture

## Packages and apps

```mermaid
flowchart LR
  tokens["tokens<br/>DTCG JSON → CSS + TS"] --> react["react<br/>components, themes"]
  hooks["hooks<br/>headless logic"] --> react
  tokens --> charts["charts (private for now)<br/>accessible SVG charts"]
  hooks --> charts
  react --> docs["apps/docs<br/>Next.js"]
  charts --> docs
  react --> studio["apps/studio<br/>Vite"]
  shared["shared (private)<br/>token rules, API schemas"] --> studio
  shared --> api["apps/api<br/>Fastify"]
  shared -. tests .-> tokens
```

`tokens`, `hooks` and `react` are published to npm. The rest is private. `charts` is ready to publish, but a new package needs a first manual release ([ADR 0010](adr/0010-charts.md)).

## From an edit to npm

```mermaid
sequenceDiagram
  actor Person
  participant Studio
  participant API
  participant DB as Postgres
  participant GitHub
  participant npm

  Person->>Studio: Change a token
  Studio->>Studio: Validate, check contrast, update preview
  Person->>Studio: Save version
  Studio->>API: PUT /token-sets/:id
  API->>API: Validate and check contrast again
  API->>DB: Insert a new version
  Person->>Studio: Release
  Studio->>API: POST /releases
  API->>GitHub: Read token files on main
  API->>GitHub: Branch, commit, pull request (as the user)
  GitHub-->>Person: CI runs, a person reviews and merges
  GitHub->>GitHub: Changesets opens the "version packages" PR
  GitHub->>npm: Merging it publishes the packages
```

The last two steps need the one-time setup in [RELEASING.md](RELEASING.md).

## Data model

```mermaid
erDiagram
  User ||--o{ Session : has
  User ||--o{ TokenSet : owns
  TokenSet ||--|{ TokenVersion : has
  TokenVersion ||--o| Release : "released as"
```

The reasons behind these choices are in the [ADRs](adr/).

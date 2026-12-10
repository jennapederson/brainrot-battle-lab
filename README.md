# Brainrot Battle Lab

A content-powered battle game with ten original characters inspired by [Italian Brainrot](https://en.wikipedia.org/wiki/Italian_brainrot). Two characters face off in an arena, and the result comes entirely from content in Sanity: the characters, their abilities, the arenas and the rules. Change the content and the same matchup plays out differently, with no code change.

## How a battle works

Pick two cards from the card directory under the battle stage. When both are on stage, the host presses **Fight!**.

Each fighter's score is:

```
score = power
      + arena modifier
      + battle-ready abilities for this arena
      + chaos
```

- **Power** is the character's base stat.
- **Arena modifiers** are a character's strengths and weaknesses in each arena, such as +20 underwater.
- **Abilities** add a fixed bonus by tier: minor +10, major +20, signature +30. A character can hold at most 30 ability points per arena and one signature ability.
- **Chaos** adds a small random swing, up to ±13 at 65% chaos. It comes from a fixed seed, so the same matchup always scores the same.

The higher score wins, and the stage shows the full breakdown so you can see exactly which content decided the fight.

## The rematch

The demo matchup is Puffington Snorkel, a pufferfish in a brass diving helmet, against Baron Blimpwhisker, a walrus who floats like a blimp, underwater at 65% chaos. Puffington wins **93–70**.

Then an editor opens the Battle Control Room and asks an agent for a new underwater ability for the Baron. The agent reads the characters, abilities and rules through Sanity Context and proposes a signature ability that fits the lore. The editor reviews it, approves it and publishes it, and a Sanity Function marks it battle ready.

The host presses **Rematch**: same cards, same arena, same chaos, same seed. The Baron now wins **93–100**. Same cards, same code, different content, different outcome.

## What it shows

- **Agentic CMS:** an agent grounded in Sanity Context proposes structured content. It never writes; the editor decides.
- **Content automation:** approval, validation, publishing and a battle-ready Function, run as a Sanity Workflows instance and shown as a live pipeline.
- **A custom editorial app:** the Battle Control Room, built with the Sanity App SDK.

## What's in the repo

| Path                | What it is                                                         |
| ------------------- | ------------------------------------------------------------------ |
| `apps/web`          | The Next.js game: battle stage, card directory and card pages      |
| `apps/control-room` | The Battle Control Room, an App SDK app in the Sanity Dashboard    |
| `apps/studio`       | Sanity Studio with the game's content model                        |
| `packages/engine`   | The deterministic battle engine, shared by the game and the editor |
| `functions/`        | The Sanity Function that marks published abilities battle ready    |

For the concept, demo script, architecture and roadmap, see [brainrot-battle-lab-plan.md](brainrot-battle-lab-plan.md).

## Running it

Everything runs locally against your own Sanity project. You need Node.js, a Sanity organization and project you can administer, and an [OpenRouter](https://openrouter.ai) API key.

### Environment variables

Each app reads its own `.env`. Copy each app's `.env.example` to `.env` and fill it in; all `.env` files are git-ignored.

**`apps/studio/.env`.** Nothing secret: `SANITY_STUDIO_*` values are bundled into the Studio.

| Variable                   | Value                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| `SANITY_STUDIO_PROJECT_ID` | Sanity project ID                                                                           |
| `SANITY_STUDIO_DATASET`    | Dataset name, e.g. `production`                                                             |
| `SANITY_STUDIO_HOSTNAME`   | Studio hostname (`<hostname>.sanity.studio`); deploys create or update the Studio there     |
| `SANITY_STUDIO_APP_ID`     | The deployed Studio's application ID, printed by the first deploy, so later deploys don't ask |

**`apps/web/.env`.** Server-only; never prefix these with `NEXT_PUBLIC_`.

| Variable                  | Value                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| `SANITY_PROJECT_ID`       | Sanity project ID                                                                                   |
| `SANITY_DATASET`          | Dataset name, e.g. `production`                                                                     |
| `SANITY_API_WRITE_TOKEN`  | Project API token (Editor), for reading published content and saving the stage session              |
| `SANITY_ORG_ID`           | Sanity organization ID, for the Context MCP endpoint URLs                                           |
| `SANITY_CONTEXT_TOKEN`    | Organization API token with Context Viewer access (project tokens are rejected)                     |
| `SANITY_CONTEXT_MCP_NAME` | Optional: the ability agent's Context endpoint (default `brainrot-battle-lab`)                     |
| `SANITY_FAN_MCP_NAME`     | Optional: the fan guide's Context endpoint (default `brainrot-battle-lab-fans`)                    |
| `OPENROUTER_API_KEY`      | OpenRouter key                                                                                      |
| `OPENROUTER_MODEL`        | OpenRouter slug for the Claude model to use                                                         |
| `OPENROUTER_ASK_MODEL`    | Optional: a smaller model for the fan guide (default `OPENROUTER_MODEL`)                            |
| `HOST_KEY`                | Random string; `/join?key=<HOST_KEY>` makes a device the host                                       |
| `AGENT_SHARED_SECRET`     | Random string that guards the agent route                                                           |
| `AGENT_ALLOWED_ORIGINS`   | Optional: comma-separated origins allowed to call the agent route (default `http://localhost:3334`) |

Generate the random strings with `openssl rand -hex 16`.

**`apps/control-room/.env`.** `SANITY_APP_*` values are bundled into the app.

| Variable                     | Value                                                                     |
| ---------------------------- | ------------------------------------------------------------------------- |
| `SANITY_APP_ORGANIZATION_ID` | Sanity organization ID                                                    |
| `SANITY_APP_PROJECT_ID`      | Sanity project ID                                                         |
| `SANITY_APP_DATASET`         | Dataset name                                                              |
| `SANITY_APP_AGENT_URL`       | The web app's agent route, e.g. `http://localhost:3000/api/agent/propose` |
| `SANITY_APP_AGENT_SECRET`    | Same value as `AGENT_SHARED_SECRET` in `apps/web/.env`                    |

`SANITY_APP_AGENT_SECRET` is bundled into the Control Room and is visible in the browser. Generate a fresh demo-only value with `openssl rand -hex 16` and use it for both `SANITY_APP_AGENT_SECRET` and `AGENT_SHARED_SECRET`. Keep the proposal endpoint on localhost and off the public internet.

### First-time setup

1. `npm install`, then `npx sanity login` as a user with write access to the project. The seed and demo scripts use that login, so they need no token.
2. Deploy the schema and the Studio: `npm run schema:deploy` and `npm run studio:deploy`. Context needs a deployed Studio.
3. Seed the characters, arenas, game rules and card art: `npm run seed`.
4. Deploy the approval workflow: `npm run workflows:deploy`.
5. Deploy the battle-ready Function from the repo root: `npx sanity blueprints init` the first time, then `npx sanity blueprints deploy`. It only fires on real publishes once deployed.
6. Create the ability agent's Context endpoint, serving the published dataset filtered to `_type in ["character", "ability", "arena", "gameRules"]`: `npx sanity context mcp create brainrot-battle-lab --title "Brainrot Battle Lab" --perspective published --groq-filter '_type in ["character", "ability", "arena", "gameRules"]'` (run from `apps/studio`).
7. Add `http://localhost:3334` as a CORS origin with credentials, for the Control Room: `npx sanity cors add http://localhost:3334 --credentials`.
8. Optional, for the fan guide: `npm run fan-kb` builds the fan chatter Knowledge Base and its Context endpoint (about seven minutes the first time). It needs `sanity login` as an organization Administrator or Developer.

Then start the game with `npm run web:dev` and open `http://localhost:3000/join?key=<HOST_KEY>` to become the host. Start the Control Room with `npm run control-room:dev` and open it in the Sanity Dashboard, in Chrome or Firefox.

### npm scripts

Run from the repo root.

| Script                     | What it does                                                                                                            |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `npm test`                 | Runs the engine tests                                                                                                   |
| `npm run typecheck`        | Type-checks the engine, Studio, web app and Control Room                                                                |
| `npm run web:dev`          | Starts the game at `http://localhost:3000`                                                                              |
| `npm run control-room:dev` | Starts the Control Room on port 3334                                                                                    |
| `npm run studio:dev`       | Starts the Studio locally                                                                                               |
| `npm run schema:deploy`    | Deploys the Studio's schema                                                                                             |
| `npm run studio:deploy`    | Builds and deploys the Studio to `<SANITY_STUDIO_HOSTNAME>.sanity.studio`                                               |
| `npm run workflows:deploy` | Deploys the `ability-approval` workflow definition                                                                      |
| `npm run seed`             | Seeds characters, arenas, game rules and card art; leaves existing content alone unless you pass `-- --force`          |
| `npm run find-seed`        | Searches for a chaos seed that gives the demo pair +3 and +5                                                            |
| `npm run set-demo-seed`    | Recomputes the demo seed and saves it in the game rules, without touching other content                                 |
| `npm run check-demo`       | Runs the demo matchup against published content and checks the score                                                    |
| `npm run reset-demo`       | Deletes the demo pair's abilities and their workflow instances, clears the stage and checks the opening is 93–70 (`-- --dry-run` to preview) |
| `npm run fan-kb`           | Builds or updates the fan chatter Knowledge Base and its Context endpoint (`-- --no-build` skips the build; `-- --fresh` starts a new Knowledge Base) |

To run a production build locally, use `npm run build --workspace web && npm run start --workspace web -- --hostname localhost`.

## Characters and artwork

The game's ten characters are original, invented for this demo, with invented stats. Their card art was generated with AI through Sanity's image generation (Agent Actions) and is kept in [apps/studio/seed/images](apps/studio/seed/images), so seeding never needs to generate it again. The art is provided as is; the MIT license covers the code. See the [note on the art](apps/studio/seed/images/README.md).

Italian Brainrot is a meme ecosystem. The game takes its spirit, not its characters: no existing character, card or artwork appears in it.

## License

[MIT](LICENSE)

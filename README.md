# Brainrot Battle Lab

A content-powered battle game built on physical [Italian Brainrot](https://en.wikipedia.org/wiki/Italian_brainrot) trading cards. Two characters face off in an arena, and the result comes entirely from content in Sanity: the characters, their abilities, the arenas and the rules. Change the content and the same matchup plays out differently, with no code change.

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
- **Content automation:** approval, validation, publishing and a battle-ready Function, shown as a live pipeline.
- **A custom editorial app:** the Battle Control Room, built with the Sanity App SDK.

## What's in the repo

| Path                | What it is                                                         |
| ------------------- | ------------------------------------------------------------------ |
| `apps/web`          | The Next.js game: battle stage, card directory and card pages      |
| `apps/control-room` | The Battle Control Room, an App SDK app in the Sanity Dashboard    |
| `apps/studio`       | Sanity Studio with the game's content model                        |
| `packages/engine`   | The deterministic battle engine, shared by the game and the editor |
| `functions/`        | The Sanity Function that marks published abilities battle ready    |

For the concept and roadmap, see [brainrot-battle-lab-plan.md](brainrot-battle-lab-plan.md). Build notes live in [implementation-plan.md](implementation-plan.md).

## Characters and artwork

The game's ten characters are original, invented for this demo, with invented stats. Their card art was generated with AI through Sanity's image generation (Agent Actions) and is kept in [apps/studio/seed/images](apps/studio/seed/images), so seeding never needs to generate it again. The art is provided as is; the MIT license covers the code. See the [note on the art](apps/studio/seed/images/README.md).

Italian Brainrot is a meme ecosystem. The purchased Italian Brainrot cards are used as props only, and their two characters are kept as an optional test set; their stats are invented, not official card data.

## License

[MIT](LICENSE)

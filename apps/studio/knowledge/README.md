# Knowledge Base sources

Source material for the "Battle Lab fan chatter" Knowledge Base. `npm run fan-kb` uploads each folder as its own files source. This README isn't uploaded.

- `fan-chatter/`: forum threads, rivalries, tournament recaps, tier-list arguments and quirks. In-world fiction and fan opinion.
- `fan-wiki/`: one reference-style page per character, stated as plain fact. Follows the official lore.
- `fan-trivia/`: a trivia-night answer key.

The folders deliberately disagree with **each other** on three things the official card doesn't cover, so a build raises conflict issues that an editor can resolve and that change the Ask agent's answer:

- **Fizz Cup final:** `fan-chatter/tournament-recaps.md` says Gumbolt won; `fan-trivia/trivia-night.md` says Molten Mabel won.
- **How the Bunsley and Conehorn feud began:** `fan-chatter/rivalries.md` says a misdirected flour delivery; `fan-wiki/bunsley-breadbison.md` and `fan-wiki/conehorn.md` say a rigged arm-wrestling match.
- **Last year's Fan Favorite award:** `fan-chatter/fan-favorites.md` says Gloria Glimmerwing; `fan-trivia/trivia-night.md` says Baron Blimpwhisker.

Keep each side of a conflict in a different folder, state it flatly (not as a rumor with a rebuttal), and don't contradict the official lore: the Ask agent always sides with the official card, so a canon conflict never changes its answer.

Official lore lives in the dataset and is added to the Knowledge Base as a third source.

After editing these files, run `npm run fan-kb`, then press **Apply** on the pending sources in the Context app. Changed files stay pending, and builds skip them, until someone applies them.

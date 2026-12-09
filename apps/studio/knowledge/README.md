# Knowledge Base sources

Source material for the "Battle Lab fan chatter" Knowledge Base. `npm run fan-kb` uploads each folder as its own files source. This README isn't uploaded.

- `fan-chatter/`: forum threads, rivalries, tournament recaps, tier-list arguments and quirks. In-world fiction and fan opinion.
- `fan-wiki/`: one reference-style page per character. The pages follow the official lore closely, so they don't raise accidental conflicts, with **two deliberate errors** stated as plain fact:
  - `puffington-snorkel.md`: Puffington can't swim and sinks without the helmet.
  - `molten-mabel.md`: Mabel is waterproof, and water doesn't make her shell fizzle or steam.

  Both contradict the official lore and the fan chatter, so a build raises conflict issues for an editor to resolve. Keep the errors, keep everything else on canon, and keep the wiki in its own source.

- `fan-trivia/`: a trivia-night answer key with **one deliberate error**: Gumbolt's dome is clear plastic, not glass. It was added to the already-built Knowledge Base to test pending sources; after Apply it raised a conflict (see the implementation plan's "Pending source test").

Official lore lives in the dataset and is added to the Knowledge Base as a third source.

After editing these files, run `npm run fan-kb`, then press **Apply** on the pending sources in the Context app. Changed files stay pending, and builds skip them, until someone applies them.

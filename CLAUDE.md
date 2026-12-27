# Red Tetris

42 school project: networked multiplayer Tetris. `en.subject.pdf` is the source of truth. `README.md` has the architecture, protocol, scripts and roadmap; update it when any of those change.

## Working together

- Build in small steps, following the README roadmap. Explain the key idea and trade-offs of each step: the user has to defend this code at peer evaluation.
- Ask before adding a dependency or changing a decision recorded here or in the README.
- Don't start bonuses until the mandatory part is complete and working. They aren't graded otherwise.
- Tick roadmap items only when they work and are tested.
- After every code change, update the evaluation guide so that it matches the code: <https://claude.ai/artifact/3TR6Ktd7QK5bmNoyEnxT9G>. It is a Claude Doc, so use the Claude Docs tools, and edit only what the change affects. Check the test count, the coverage figures and the "Small changes" table too. If the tools are not available, say so instead of skipping it.

## Hard rules from the subject

Breaking one of these can fail the project.

- No `this` in `src/client` or `src/shared`, except in custom `Error` subclasses.
- Board and piece logic is pure functions: no mutation of arguments, no I/O, no clock, no `Math.random()`. Pass time and randomness in.
- Server code is object-oriented, with at least the classes `Game`, `Player` and `Piece`.
- No canvas, no SVG (including inline, files, data URIs and icon libraries), no `<table>`, no jQuery or direct DOM manipulation. Lay out with grid or flexbox.
- The client is a single-page app. The server serves `index.html` and a JS file named exactly `bundle.js`, so the build must not hash that name or split chunks.
- Games are joined at `/<room>/<player_name>`.
- Coverage: at least 70% statements, functions and lines, 50% branches.
- Never commit secrets or `.env`. Commit `.env.example` with safe values.
- Avoid outdated libraries. This is why we don't use the supplied boilerplate.

## Architecture

- `src/shared`: pure engine, protocol types, constants. Imports nothing from client or server.
- `src/server`: Express, socket.io, classes. The classes hold state and call the shared engine; they don't reimplement its logic.
- `src/client`: React function components, Redux Toolkit, CSS Modules. Renders server state and sends inputs. It never computes game outcomes. The landing guide is only a picture, made with the shared `drop`, and is off in invisible mode because the page lacks the hidden blocks.
- The server is authoritative. Validate every client payload at runtime, because TypeScript types don't protect the socket boundary.
- The client uses `transports: ['websocket']`. Don't go back to the default: a player who left while socket.io switched from HTTP stayed in the room for 45 seconds.
- Type both socket.io ends with the event maps in `src/shared`.
- Each `Game` owns its piece sequence, which all its players read by index. Players must get identical pieces and spawn positions, even at different times.
- Static files are matched before the `/<room>/<player_name>` fallback. `/<room>` alone opens the form, and only for a valid room name, so that missing files stay 404. Reserve room names that would collide with asset paths or `socket.io`.
- Each mode is a `Round` (`ClassicRound`, `TowersRound`). `Game` and `GameLoop` know nothing about mode rules.

## Game rules

From the subject:

- Field 10×20, constant fall speed. A piece that touches the pile locks on the next tick, not immediately.
- Clearing `n` lines sends `n - 1` indestructible rows to each opponent. These rows can never be cleared.
- Rotation states follow the subject's table (page 6).
- Spectrum is the height of the highest block in each column.
- No joining during a game. If the host leaves, another player becomes host.
- Multiplayer ends when one player remains. Solo ends on top-out.

Our interpretation, where the subject is silent:

- A rotation that would collide is refused. No wall kicks.
- Hard drop locks immediately.
- Pieces are dealt in shuffled bags of all seven kinds.
- Blocks above the top row (from locking or penalty rows) are lost. A player is only out when a new piece doesn't fit.
- When penalty rows push the pile into the falling piece, the piece is lifted just clear of it.
- The new host is the player who joined earliest. With others in the room, a host who starts nothing for 60 seconds between rounds (`HOST_IDLE_MS`) moves to the end of the line. Later joins don't restart that time, or a busy public room would never get rid of an idle host.
- A name already used in the room is refused.
- The page asks again every 2 seconds after `already-running`, and after `name-taken` if it was in the room before. It plans each attempt after the last answer, because two requests at once would end in `already-joined`.
- Held keys repeat with our own timers (`holds.ts`), not the system's repeat. Losing focus or using a shortcut releases all keys, because their keyup may never arrive.
- If the last players top out on the same tick, the game is a draw.
- A disconnect counts as leaving. The client joins again by itself when it can, but as a new player: the old field is gone.
- Room and player names take 1 to 16 letters, digits, `-` or `_`. The rule is `NAME_PATTERN` in the protocol, used by both the join form and the server.
- A room is private unless the player who opens it asks for a public one in the form. Private means unlisted, not protected. After a reconnect the client asks for what the room was, so that a private room never comes back as public.
- At most 8 players per room and 100 rooms. Per connection, at most 100 inputs and 5 join requests per second: more are dropped without an answer.
- Stopping the server counts as every player leaving. The scores file is closed last, because the end of a round can still save a score.
- An error inside a round ends that round without a winner. It must never reach the process.

## Artwork

- Style reference: `912c092c8fc0c47f46844b96bbd24896.jpg` (pastel, brown outlines, simple faces). It is someone else's art: draw our own and don't ship it in the game.
- PNG and CSS only. The PNGs in `src/client/animals` are rendered by `art/draw.mjs`, which is git-ignored because its source is SVG markup: it exists only on the author's machine, with a manual backup in the author's iCloud Drive under `Backups/red-tetris/art-<date>/`. After changing it, copy `art/` to a new dated folder there.
- Each animal's PNG covers the box the piece turns in plus a quarter-square margin, so CSS can turn it around its centre. A cub's PNG covers exactly one square, without a margin, and is never turned.
- Locked cells store the piece kind, rotation and a piece id. A piece is intact while all four of its cells remain: draw it as one animal. Otherwise draw each of its cells as a cub of that animal (`<kind>-cub.png`).

## Bonus notes

- Each mode's look is a set of variables in `src/client/modes.css`, chosen by `data-mode`. Components use the variables and never check the mode for styling. Text placed directly on the page uses `--page-text`, because invisible mode has a dark page.
- Scoring never decides the winner. The points are in `src/shared/score.ts` and in the README.
- Modes: `GAME_MODES` in the protocol, chosen by the host with `game:start`. In invisible mode the server leaves landed blocks out of what it sends, so they can't be found in the browser. Each mode has its own best scores.
- Heavy gravity: `clearAndDrop` lets the blocks of cut pieces fall one by one after a clear, instantly, and repeats while that completes lines. Whole pieces stay put. A chain counts as one clear for points and penalties. Other modes keep `clearLines`.
- Leaderboard: `ScoreStore` uses Node's built-in `node:sqlite`. Scores are sent over socket.io, not a new HTTP route. A failed save or read is logged and must never stop a game. Towers is a race (`isRace`): its score is the winner's time in seconds, lowest first.
- flyd: used only in `streams.ts`, `bindSocket.ts` and `useControls.ts`, and the streams feed Redux, which stays the only state store. Its last release is from 2018, but the subject recommends it by name, so keep it easy to replace.
- Towers mode: `Tower` wraps Rapier 2D on the server; the client only places pictures with CSS. This is the one place where game logic is not pure functions, because a physics engine keeps state. Classic rules must stay pure.
- Rapier runs in WebAssembly: free each `Tower` when its round ends or its player leaves, and never touch a removed body. Both mistakes crash the server.
- A towers round ends without a winner after 60 seconds without input from anyone. It is a timeout and not a host button, because the host may be the one who is away.
- Tower pieces enter from the sides on purpose. Entering from the middle, a player who touched nothing won almost every game.
- The steered piece is not in the physics world until it touches something. Never release it deep inside another piece: the engine would fling them apart.

## Commands

See the README for the full list.

- `npm run dev`, `npm run build`, `npm test`, `npm run coverage`, `npm run lint`
- One test file: `npx vitest run <path>`
- End to end: `npm run e2e`, or one browser with `npm run e2e -- --project=firefox`. Run it after changing the protocol, the page or the controls.

Tooling constraints:

- Node runs the server's TypeScript directly, so relative imports need the `.ts` extension, and enums, namespaces and constructor parameter properties are not allowed.
- TypeScript stays on 6.0 until `typescript-eslint` supports 7.
- ESLint enforces the bans on `this`, forbidden elements and impure shared code. Don't disable those rules.

Before calling a step done, run lint, build and coverage.

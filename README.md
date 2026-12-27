# Red Tetris

An online multiplayer Tetris written entirely in TypeScript, with pastel animal pieces. Players in a room get the same sequence of pieces, clearing lines sends penalty rows to opponents, and the last player standing wins.

This is a 42 school project, based on version 5.4 of the subject.

> **Status:** the game is fully playable, alone or with others. All the planned bonuses are done. See the [roadmap](#roadmap).

The [evaluation guide](https://claude.ai/artifact/3TR6Ktd7QK5bmNoyEnxT9G) explains the code and prepares for the peer evaluation: demo plan, likely questions and small changes to try. It is kept in step with the code.

## Getting started

### With Docker

```sh
cp .env.example .env
docker compose up --build
```

### With npm

Requires Node.js 26.

```sh
cp .env.example .env
npm install
npm run build
npm start
```

Then open <http://localhost:3000> and fill in a room and a name, or go straight to `http://localhost:3000/<room>/<player_name>`, for example <http://localhost:3000/pond/duck>. With only a room, as in `/pond`, the form opens with that room filled in. To play against someone, send them the link shown in the room, or open the same room with a different player name.

### With make

| Command | What it does |
| --- | --- |
| `make` | Installs the packages and builds, only if something changed |
| `make run` | Builds if needed, then starts the game |
| `make clean` | Removes test reports and caches |
| `make fclean` | Also removes the build and the packages. Saved scores and `.env` are kept |
| `make re` | Rebuilds everything from scratch |
| `make dev`, `make lint`, `make test`, `make e2e` | Development server, ESLint, unit tests with coverage, end-to-end tests |
| `make up`, `make down` | Starts and stops the game with Docker |

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs server and client with hot reload. Open the address Vite prints, normally <http://localhost:5173> |
| `npm run build` | Type-checks, then builds `index.html` and `bundle.js`. The server needs no build: Node.js runs its TypeScript directly |
| `npm start` | Runs the production build |
| `npm test` | Runs the unit tests |
| `npm run coverage` | Runs the tests and fails if coverage is below the required levels |
| `npm run e2e` | Plays the built game in Chrome, Firefox and Safari's engine. Needs `npx playwright install` once |
| `npm run lint` | Runs ESLint |

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP and socket.io port |
| `DB_PATH` | `./data/scores.db` | Leaderboard file (bonus). Docker always keeps it in the `scores` volume |

`.env` is ignored by git. Only `.env.example` is committed.

## How to play

| Key | Touch button | Action |
| --- | --- | --- |
| ← / → | ← / → | Move the piece |
| ↑ | ↻ | Rotate |
| ↓ | ↓ | Soft drop |
| Space | ↓↓ | Hard drop |

A faded copy of the falling piece shows where it will land. Invisible mode doesn't have it, because the browser doesn't know where the hidden blocks are.

The buttons only appear on touch screens. Other screens list the keys beside the board. Holding a move or soft drop key or button repeats it. The page times this itself, so it feels the same on every computer, and turning a piece doesn't interrupt moving it. With left and right both held, the last one pressed wins.

- The first player in a room is the host, who starts and restarts the game. If the host leaves, the player who has been there longest takes over. With others in the room, a host who doesn't start a round within 60 seconds passes the role to the next player, and goes to the end of the line.
- The form remembers the name last used on this browser, in `localStorage`.
- Whoever opens a room with the form chooses whether it is private or public. Public rooms are listed on the home page, with a button to join them. A room opened by typing its URL is private.
- Private only means not listed: anyone who knows the room's name can join. There are no passwords.
- The Home button next to the room name leaves the room, even during a game. The player who leaves is out of that round.
- Between rounds, every room shows a link to send to friends. It opens the home page with the room filled in, so they only add their name.
- Nobody can join while a game is running. The page of someone who tries keeps asking, and joins when the game ends.
- After a lost connection the page joins again by itself, as a new player. If the server still counts the old connection, it keeps trying until the name is free.
- Each field is 10 columns by 20 rows. Pieces fall at a constant speed.
- A piece that lands locks on the next tick, which leaves a moment for a last adjustment.
- Clearing `n` lines at once adds `n - 1` indestructible rows to the bottom of every opponent's field.
- You see each opponent's name and spectrum, which is the height of each of their columns, updated live.
- With several players, the game ends when one remains. A solo game ends when a new piece no longer fits.

### Scoring (bonus)

| Action | Points |
| --- | --- |
| Clear 1, 2, 3 or 4 lines at once | 100, 300, 500 or 800 (more than 4, possible only in heavy gravity, are worth 800 too) |
| Soft drop | 1 per row |
| Hard drop | 2 per row |

The score does not decide the winner: that is still the last player standing.

### Game modes (bonus)

The host picks a mode before each round. A new host sees the modes in the middle of the page, where the board will be. After picking one they can start with the button in the middle of the board, or go back with **Change mode**. After a round the last mode stays picked. The other players keep seeing the board.

| Mode | What changes |
| --- | --- |
| Classic | Nothing |
| Invisible | Pieces vanish once they land. Penalty rows stay visible, and the whole field is shown when you are out or the round ends |
| Heavy gravity | Pieces fall five times faster. When a line clear cuts a piece, each of its remaining blocks falls until something stops it. Lines completed this way are cleared too, and count together with the first ones for points and penalties |
| Towers | Different rules, see below |

In towers mode, inspired by Tricky Towers, pieces have real physics: they land on a narrow platform and can tilt, slide or fall off.

- The first tower to stay above the dashed line for 3 seconds wins, and its time is shown. Two towers finishing at the same moment is a draw.
- Pieces that fall off are lost, but nobody is eliminated. If all opponents leave, the player who stays wins.
- If nobody presses a key for 60 seconds, the round ends without a winner, so that an abandoned round doesn't keep the room closed.
- Pieces enter from the left and the right in turn, and miss the platform unless you steer them.
- Pieces move sideways by half squares. There are no lines, penalties or points.
- You see each opponent's name and height instead of a spectrum.

### Leaderboard (bonus)

Each mode has its own 10 best scores of all rooms, because the modes are not equally hard. They are shown on the home page and between rounds, where the list starts on the mode just played. The mode is picked with four small pictures and not a `<select>`, because the system draws the open list of a `<select>` in its own style. They are kept in an SQLite file.

When a round ends, the score of everyone still in the room is saved, unless it is 0. Towers mode has no points, so it ranks the winners' times instead, fastest first. A win because everyone else left has no time and is not saved. There are no accounts, so the same name can appear several times.

## Architecture

```
 Browser (React + Redux)                     Node.js server
┌────────────────────────┐   inputs     ┌─────────────────────────┐
│ keys, touch → socket.io│ ───────────► │ Game ─ Round ─ Player   │
│                        │              │          │              │
│ components ← store     │ ◄─────────── │ pure board engine       │
└────────────────────────┘  game state  └─────────────────────────┘
```

**The server decides everything.** It runs the game loop, applies inputs, detects collisions and sends out the resulting state. The browser only sends key actions and draws what it receives, so clients cannot cheat or drift out of sync. The landing guide is the one thing the browser works out itself, with the shared `drop` function. It is only a picture: the server still decides where the piece lands. The cost is that each input takes one network round trip to appear.

| Folder | Contents | Style |
| --- | --- | --- |
| `src/client` | React components, Redux store, socket and keyboard handling | Functional, no `this` |
| `src/server` | HTTP server, socket handlers, `Game`, `Player` and `Piece` classes | Object-oriented |
| `src/shared` | Board and piece engine, protocol types, constants | Pure functions, no `this` |

### Stack

| Area | Choice |
| --- | --- |
| Language | TypeScript |
| Client | React, Redux Toolkit, React Router, flyd, CSS Modules |
| Server | Node.js, Express, socket.io, Rapier 2D (towers mode physics) |
| Build and tests | Vite, Vitest, React Testing Library, Playwright |

### Streams (bonus)

The client treats key events and server messages as [flyd](https://github.com/paldepind/flyd) streams, which it filters, maps and merges:

```
keys down, keys up ─► game keys only ─► presses, releases ─► hold timers ──► server
server messages ─► one Redux action each ─► merged ──► store ──► components
```

### Network protocol

HTTP serves only `index.html`, `bundle.js` and static assets. Everything else goes through socket.io.

The build also writes a gzip copy of each script and style sheet (`bundle.js.gz`), which the server sends to browsers that accept it. We use gzip because browsers only accept Brotli over HTTPS or from localhost. Files in `assets` have a hash of their content in their name, so browsers keep them for a year without asking again. `bundle.js` always has the same name, so browsers check each time whether it changed.

| Direction | Event | Payload |
| --- | --- | --- |
| Client → server | `room:join` | Room, player name, and whether the room should be public, which only counts for the player who opens it. The reply is success or a reason for refusal |
| Client → server | `game:start` | Game mode: `classic`, `invisible`, `gravity` or `towers`. Host only, also used to restart |
| Client → server | `game:input` | `left`, `right`, `rotate`, `softDrop` or `hardDrop` |
| Server → client | `room:state` | Players (the host first), host, game mode, and whether a game is running and the room is public |
| Server → client | `game:state` | The player's own board, current piece, next piece and score |
| Server → client | `game:spectrums` | Name, column heights and score of each opponent |
| Server → client | `tower:state` | Towers mode: the player's own pieces, next piece, height and hold time |
| Server → client | `tower:opponents` | Towers mode: name and height of each opponent |
| Server → client | `game:over` | Winner, if there is one, and their time in towers mode |
| Server → client | `leaderboard` | The 10 best scores of each mode. Sent on connecting, and to everyone when scores are saved |
| Server → client | `rooms` | The public rooms: name, number of players, and whether they are running or full. Sent on connecting and when that changes, to those who are not in a room |

The events are typed in [`src/shared/protocol.ts`](src/shared/protocol.ts). The server checks everything a client sends and ignores or refuses what is invalid. State is only sent to a player when it differs from what they were last sent.

Room and player names take 1 to 16 letters, digits, hyphens or underscores. `assets` is not available as a room name, in upper or lower case.

To keep one client from overloading the server, a room takes at most 8 players, there can be 100 rooms at once, and each connection can send 100 inputs and 5 join requests per second. Joining a full room or server is refused with a reason, and extra inputs and requests are ignored. If an error happens in a round, it is logged and only that round ends, without a winner. If the leaderboard file can't be read or written, that is logged too and the games go on.

The page connects by WebSocket from the start, without socket.io's usual HTTP phase. Closing the connection counts as leaving the room, and a connection that goes silent is closed after about 10 seconds. A room is deleted when its last player leaves.

When the server is stopped, with Ctrl+C or by Docker, it closes the connections, which ends all rounds as if everyone had left, and then the scores file. It waits at most 3 seconds for browsers that don't answer. The pages show "Connecting…" and join again by themselves when the server is back.

### Pieces and artwork

Rotations follow the table in the subject. Each piece is drawn as a whole animal while it is intact. When a line clear cuts it, each remaining cell becomes a cub of the same animal, a one-square picture (`<kind>-cub.png`).

The same animals decorate the other screens: a pile on the home page and on the board before the first round (`piles.ts`), and one next to each player's name. A player keeps the same animal everywhere in the room (`animalOf`): in the list of players, beside their spectrum, which has the animal's colour, and on the sign that says who won. They are only pictures, and the server knows nothing about them.

Colours and the button, focus and error styles are shared: `index.css` defines them once for every screen. Only the main action of a screen has the accent colour: the other buttons are white (`Button.module.css`). `Overlay` puts the result, the message for a player who is out, and the Start button over the field, so they are in view on a phone too. Animations stop when the system asks for reduced motion, except for the pieces. Each game mode has its own look: confetti for classic, a starry night for invisible, falling streaks for heavy gravity and clouds for towers. `modes.css` defines each look as a set of CSS variables, and `App` picks one by putting the room's mode in `data-mode` on the page. Components only use the variables, so a new mode needs a new set and a mascot in `ModeBadge`. The join form uses the browser's own validation, but shows the messages itself, under each field.

The text is in [Nunito](https://github.com/googlefonts/nunito), a rounded font that goes with the drawings. The file is part of the project (`src/client/fonts`, under the SIL Open Font License), so nothing is loaded from other sites.

Everything is drawn with HTML, CSS and PNG images. The subject forbids canvas, SVG and `<table>`.

Each game mode is a `Round`: `ClassicRound` covers classic, invisible and heavy gravity, and `TowersRound` covers towers. `Game` handles the players, the host and the timer, and doesn't know which mode is running.

What happens to complete lines is a pure function in `board.ts` that `Game` gives to the round when it creates it: `clearLines`, or `clearAndDrop` in heavy gravity.

## Testing

`npm run coverage` enforces the subject's minimums: 70% of statements, functions and lines, and 50% of branches.

`npm run e2e` runs the end-to-end tests in `e2e/`. They start the real server and play through the keyboard, or by touch on an emulated phone, with a separate browser session for each player: joining, host changes, a full match with penalties, every mode, the join form, and a server restart in the middle of a session. A smaller test does the same against `npm run dev`.

## Roadmap

### Mandatory

- [x] Project setup: build, tests, lint, Docker
- [x] Board and piece engine, with tests
- [x] `Game`, `Player` and `Piece` classes, and the server loop
- [x] Rooms: joining by URL, host role, start and restart
- [x] Client: board, controls, lobby, game over
- [x] Multiplayer: spectrums, penalty rows, winner
- [x] Animal artwork

### Bonus

Started only when the mandatory part is complete and working.

- [x] **Scoring:** points for lines cleared and drops
- [x] **Leaderboard:** scores saved in SQLite, separately for each mode
- [x] **Game modes:** invisible pieces and increased gravity, chosen by the host
- [x] **Functional reactive programming:** keyboard and socket events as [flyd](https://github.com/paldepind/flyd) streams
- [x] **Towers mode:** inspired by Tricky Towers. Pieces have real physics, and the first tower to hold the target line wins

### Ease of use

- [x] **Join form:** room and name fields on the home page. Joining by URL still works
- [x] **Idle limit in towers mode:** an abandoned round ends by itself
- [x] **Touch controls:** buttons and a layout for phones and tablets
- [x] **Steady key repeat:** held keys repeat at the game's own pace
- [x] **Waiting players:** they join when the game ends, and an idle host passes the role on
- [x] **Finding rooms:** a list of public rooms on the home page, and a link to share in each room
- [x] **Landing guide:** a faded copy of the piece shows where it will land
- [x] **Remembered name:** the form fills in the name used last time

# Monkey Mania

Three monkeys, one bomb. A co-op browser game for 1 to 3 players: no login, no mic, no typing.

| Monkey | Can't | Has | Talks by |
| --- | --- | --- | --- |
| **What** | hear | sees the bomb and the clock | miming to Hush, poking Bump's arm |
| **Hush** | speak | the manual, and hears Bump | miming to What |
| **Bump** | see | touches the bomb, feels and hears it | saying set phrases to Hush |

Information goes round in a loop: Bump to Hush to What to Bump. The manual is reshuffled for every bomb.

Bots take empty seats, so one player can start at once. Friends can join mid-game with a 5-letter code.

## Run it

    npm start      # then open http://localhost:8080
    npm test

Plain HTML, CSS and ES modules with no build step. To ship it, zip `index.html`, `css`, `js`, `fonts` and `vendor`.

## Where things are

- `js/modules.js`: the six bomb modules, their manual rules and layout. Start here to add one.
- `js/sim.js`: bomb state, strikes, the level list (`LEVELS`), endless Mania mode.
- `js/bots.js`: stand-ins, which react only to the signals a player would get.
- `js/room.js`: rooms over WebRTC (PeerJS). One player hosts; if they leave, another takes over.
- `js/art.js`, `js/audio.js`: all drawings (SVG) and sounds (synthesised).
- `js/portal.js`: CrazyGames SDK v3. Does nothing on other sites.
- `js/main.js`: screens and controls.

## Before a big launch

Rooms use the free public PeerJS server and its default relay. Host your own PeerServer and TURN server for real traffic;
some school and office networks block direct connections.

# Monkey Mania

Three monkeys, one bomb. A co-op browser game for 1 to 3 players: no login, no typing, and voice chat is optional.

| Monkey | Can't | Has | Talks by |
| --- | --- | --- | --- |
| **What** | hear | sees the bomb and the clock | miming to Hush, poking Bump's arm |
| **Hush** | speak | the manual, and hears Bump | miming to What |
| **Bump** | see | touches the bomb, feels and hears it | saying set phrases to Hush |

Information goes round in a loop: Bump to Hush to What to Bump. The manual is reshuffled for every bomb.

Bots take empty seats, so one player can start at once. Friends can join mid-game with a 5-letter code.

## Voice chat

Friends' rooms have voice (mic button, or V). Quick Play with strangers has none, on purpose: it would need moderation.

- During a bomb Hush's mic is cut, What gets only a muffled mumble from Bump, and everyone else hears normally.
- Between bombs everyone hears everyone. The host can also turn What's voice off, so What can only mime and poke.
- The speaker's side applies these limits (`js/voice.js`), so clear audio never reaches someone who shouldn't hear it.

## Run it

    npm start      # then open http://localhost:8080
    npm test

Plain HTML, CSS and ES modules with no build step. To ship it, zip `index.html`, `css`, `js`, `fonts` and `vendor`.

## Where things are

- `js/modules.js`: the six bomb modules, their manual rules and layout. Start here to add one.
- `js/sim.js`: bomb state, strikes, the level list (`LEVELS`), endless Mania mode.
- `js/bots.js`: stand-ins, which react only to the signals a player would get.
- `js/room.js`: rooms over WebRTC (PeerJS). One player hosts; if they leave, another takes over.
- `js/voice.js`: voice chat and the who-hears-whom rules.
- `js/art.js`, `js/audio.js`: all drawings (SVG) and sounds (synthesised).
- `js/portal.js`: CrazyGames SDK v3. Does nothing on other sites.
- `js/main.js`: screens and controls.

## Hosting on GitHub Pages

Settings > Pages > Deploy from a branch, folder `/ (root)`. It is served as is; every push to that branch updates the site.

## Before a big launch

Rooms use the free public PeerJS server and its default relay. Host your own PeerServer and TURN server for real traffic;
some school and office networks block direct connections.

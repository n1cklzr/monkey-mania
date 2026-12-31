# Monkey Mania

A 3D co-op party game for the browser. Three monkeys on a spaceship, one bomb, and nobody has the whole picture.

**Play:** https://n1cklzr.github.io/monkey-mania/ (no login, no install)

| Monkey | Problem | Job |
| --- | --- | --- |
| **Echo** | can't hear | sees the bomb, describes it, watches Zip's hands and gives the orders |
| **Zip** | can't speak | has the manual, answers with an emote wheel: hand signals, or fingers for 1 to 9 |
| **Bump** | can't see | does the cutting and pressing, by feel |

Play alone with bots, with one or two friends (5-letter code or link, with voice chat), or in a quick match.
A quick match opens a waiting room and only starts once a second player is there. The game is landscape only.
There are 15 bombs and an endless mode, built from eight kinds of module. Every bomb comes with a new manual, and
every answer depends on more than one clue, so there is nothing to learn by heart.

## Controls

- **Echo:** click a module to zoom in, then *Describe it*. Click a part to order Bump to use it. `Esc` zooms out.
- **Zip:** hold `E` (gestures), `Q` (numbers) or the right mouse button for the wheel. `1`-`9` hold up fingers. `Tab` turns the page.
- **Bump:** move to feel, click to press, keep the button down to hold. On a phone: drag, then use the PRESS button.

There are six secrets hidden around the ship.

## Run it locally

No build step. Serve the folder with any web server, for example `npm start`, and run the tests with `npm test`.

To change the monkeys, edit `art/monkeys.py` and run it with Blender's Python (`pip install bpy`): `python art/monkeys.py`.

## The lock

The game asks for an admin password once per device. Change it with `npm run password -- "new password"`, then publish.
To open the game to everyone, set `LOCKED` to `false` in `js/lock.js`. The lock keeps visitors out of the site, but it
is not real secrecy: the code is public, so somebody technical could get around it.

## Where things are

| File | What it does |
| --- | --- |
| `js/rules.js` | module types, the per-bomb manual, all wording |
| `js/sim.js` | the bomb itself: levels, clock, strikes, answers |
| `js/bots.js` | bots for empty seats; they only react to what a player in that seat would notice |
| `js/room.js`, `js/voice.js` | peer-to-peer rooms and voice (PeerJS), with each monkey's limits applied to the audio |
| `art/monkeys.py`, `art/monkeys.blend` | the monkeys, sculpted in Blender; the script writes `models/monkeys.glb` |
| `art/icon.html` | draws the app icon and link preview in `icons/` from the same models |
| `js/monkey.js` | faces, arms, fingers and gestures for those models |
| `js/ship.js`, `js/bomb.js`, `js/kit.js` | the spaceship and the bomb, made in code |
| `js/stage.js` | cameras, picking, effects, Bump's blind view |
| `js/main.js`, `js/book.js`, `css/` | menus, the manual, the emote wheel, everything flat |
| `js/audio.js` | sounds and music, all synthesised |
| `js/portal.js` | optional CrazyGames SDK support |

Libraries in `vendor/`: [three.js](https://threejs.org) (MIT) and [PeerJS](https://peerjs.com) (MIT). Fonts in `fonts/` are under the SIL Open Font License.

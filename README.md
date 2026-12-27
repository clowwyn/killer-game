# One Night — Night Game

A separate social-deduction party game living in `Documents/killer-game`.

One **Killer** walks among the players. The **Doctor** tries to save the night's
victim, the **Police** tries to catch the Killer, and the **Civilians** have to
survive, discuss, and vote.

Online, the host either runs the room as the **Arbiter** (never holds a role),
chooses **Host & Play (Online)** (the host is a player too, with manual host
controls), or starts **Play Together (in-person)** — devices advance the game
automatically and announce each turn out loud.

## Run it

```bash
cd Documents/killer-game
npm install
npm run dev        # Vite dev server
npm run build      # type-check + production build (dist/)
npm run preview
npm test           # unit tests (rules, night resolution, voting/runoff)
npm run typecheck
npm run party:server  # optional local WebSocket relay on :8787
npm run android:apk   # build web + sync Capacitor + assemble debug APK
npm run android:open  # open the native project in Android Studio
```

### Android APK & download button

- The app now includes a **Capacitor 9** Android shell (`android/`, appId
  `com.killer.nightgame`, app name **One Night**, background `#070607`) with the
  generated One Night launcher icon and native splash.
- The Android adaptive launcher icon uses full-bleed artwork (`mipmap-anydpi-v26`
  with no extra inset, foreground/background generated at proper 108dp densities),
  so the artwork fills the visible launcher tile instead of sitting small inside a
  black border. Legacy and round launcher icons are full-bleed too.
- A download icon sits in the web app bar (hidden inside the native app) and opens
  the **Install on your phone** sheet with **Download Android APK**.
- Ready-to-sideload APK:
  - `releases/OneNight-android-debug.apk` (checksum in `releases/SHA256SUMS.txt`)
  - served from `public/downloads/OneNight-android-debug.apk` → `/downloads/OneNight-android-debug.apk`
  - version `1.0` (versionCode 1), package `com.killer.nightgame`, ~15.4 MB.
- Install: copy/open the APK on Android, allow *Install unknown apps*. For online
  play it uses the same `wss://impostor-why5.onrender.com` relay; one-phone play
  works offline.

### Fast connections

The game uses the same hosted WebSocket relay as the fast party mode from the
other project, so joining is one WebSocket connection per device (no peer
discovery or WebRTC).

- Default relay: `wss://impostor-why5.onrender.com` (rooms are named
  `killer-<CODE>`, so they don't collide with the other game).
- Override with `VITE_PARTY_WS_URL` (e.g. `ws://127.0.0.1:8787` against a local
  relay, or your own `wss://` deployment).
- `server/party-server.mjs` is a copy of the small relay server if you want to
  self-host another instance.

### Deploying One Night on Vercel

The same Render relay already used by One Impostor works for One Night — no new Render
service is required.

- Import this folder as a Vercel project (or set **Root Directory** to `killer-game`
  if it lives inside a repo).
- **Framework Preset:** Vite · **Build Command:** `npm run build` · **Output
  Directory:** `dist` · **Install Command:** `npm install` (Node 22).
- **Environment variable (optional):** `VITE_PARTY_WS_URL` =
  `wss://impostor-why5.onrender.com` (type **Config**, Production + Preview). It is
  optional because the app already defaults to that relay URL; set it explicitly if
  you want to override or keep the config visible in Vercel.

## How to play

### Setup & modes

The home screen is **Who's playing?** (same layout as One Impostor's setup):

- Add at least **5 players** on the Players card, then **Proceed** → **Ready to play** →
  **Start game** to play **offline pass-and-play on one phone**.
- Or use **Play with other devices**:
  - **Host as Arbiter** creates a hosted room where the host runs the night actions
    from their screen (not a player, no role).
  - **Host & Play (Online)**: type your name, then host from your own phone as a
    player too. You get a role and take your own night action when your turn comes;
    the host taps continue between phases.
  - **Play Together (in-person)**: type your name and host a room for players who
    are together in the same place, each with their own phone. No host management
    during play — phases advance automatically and the host's phone speaks each turn
    aloud (Killer's turn, Doctor's turn, Police's turn) while everyone else stays
    silent. See below.
  - **Join with code** opens the full-screen **Join a party** page (Party code, Your name,
    **Join party**, **Play on this phone instead**). Opening an invite link
    `?party=CODE` lands on that same page with the code auto-filled and your last name
    pre-filled; the code stays in the address bar while you're in the party.

The palette is warm **black + crimson red + gold** (no purple).

### App icon & logo

The generated Killer artwork (`src/assets/dd7195b9-….png`) is used everywhere:

- App bar logo and launch splash logo (`src/assets/killer-mark.png`, 512px)
- PWA / installed web icons: `public/icons/icon-192.png`, `icon-512.png`, and a padded
  `maskable-512.png` (80% art centered on `#070607` so Android/PWA masks never crop the
  rounded border). The Android APK icon itself is full-bleed (see above).
- `public/favicon.png` (192px) and `public/apple-touch-icon.png` (180px)
- Full source artwork: `public/killer.png` (1254px)
- `vite.config.ts` now includes `vite-plugin-pwa` (manifest, standalone portrait,
  black theme `#070607`, offline Workbox precache); the service worker is registered in
  `src/main.tsx` for web builds.

### Launch splash

Every page load plays the same launch splash animation as One Impostor: the Killer icon
springs in over pulsing rings, the **Killer** wordmark and *Pass & play party game*
tagline rise in, and a slim loader sweeps with *Shuffling the roles*. It auto-dismisses
after ~2.3s (0.9s with reduced motion), can be skipped with a tap, and the app underneath
stays inert/hidden from assistive tech until it's gone.

### Offline pass-and-play

No internet or relay needed:

1. Add players (min 5) → Proceed → Start game.
2. The phone passes to each player in shuffled order: **Pass to `<name>`** → swipe the
   role card (2 peeks max) → **I'm ready — pass on**.
3. **Night**: pass the phone to the Killer (everyone else closes their eyes) → choose a
   target; then pass to the Doctor if alive, then the Police if alive — even if the
   Killer targeted the Police, their guess just doesn't count after the verdict. If the
   Killer targeted the Doctor first, the Doctor still wakes and can choose themself to
   be revived.
4. **Wake-up verdict** shows for everyone, then **Continue to discussion**.
5. **Voting**: pass the phone to each living voter in turn (secret ballot + Skip). After
   the last vote it resolves automatically, including runoff passes between only the
   non-tied voters. Dead players don't get the phone for votes.
6. Results, next night, killer-wins / innocents-win and **New game** / **Back to setup**
   work the same as the hosted game.

### Hosted lobby (online)

- **Host as Arbiter**: the Arbiter creates a room and shares the 5-character code. Players
  join with their name + code on their own phones. Minimum **5 players** to start; the
  Arbiter is not in the player list and receives no role.
- **Host & Play (Online)**: the host enters their name and is player 0 in the list;
  guests join with the code or invite link. Minimum **5 players** total (host + 4
  guests). The host gets a role like everyone else and controls continue / next night.
- **Play Together (in-person)**: same room/code/link and same player setup, but the
  host has no controls during play. The host only starts the game from the lobby and
  gets **New game** / **Back to lobby** at the end. Everything in between advances
  automatically.
- There is no setup screen after **Start game** — roles are assigned randomly
  immediately.

### Roles

| Role | Color | Ability |
|---|---|---|
| **Killer** | Red | Each night, chooses one living player to eliminate outside the app. |
| **Doctor** | Green | Each night, picks the player they think the Killer chose — if right, that player is revived. The Doctor may pick themself, and choosing themself revives them even if the Killer targeted them that round. |
| **Police** | Blue | Each night, points to the player they think is the Killer — if right, the Killer is caught and innocents win immediately, unless the Killer targeted the Police that night (then the guess doesn't count after the verdict). |
| **Civilian** | Yellow | No night action. Discusses and votes by day. |

Each player gets a sliding-door **role card**. Swipe up (or focus + `Enter` /
`Space` / `ArrowUp`) to peek behind the door. **Two peeks maximum**, then the
card locks. Tap **Got it — I'm ready** once you've seen your role. The Arbiter
sees a check row of who is ready and presses **Continue to night** when
everyone is done. In **Host & Play (Online)**, the host readies up like everyone
else and gets a **Start night** button once every player is ready. In **Play
Together (in-person)**, night starts automatically shortly after the last player
readies up.

### Night — Arbiter mode (host registers the room's actions)

All living players see **Goodnight** and stay on that screen. Dead players see
they are spectating. On the Arbiter's screen, three steps run in order:

1. **Killer wakes** → the Arbiter taps the player the Killer pointed to and
   confirms.
2. **Doctor wakes** → the Arbiter taps the player the Doctor pointed to and
   confirms.
3. **Police wakes** → the Arbiter taps the player the Police pointed to and
   confirms.

Skipped automatically when invalid:

- A dead Doctor or Police has no action.
- If the Killer targets the **Police** first-hand, the Police **still wakes and
  guesses** — but the accusation does not count after the verdict, even if the
  Doctor saves the Police that night. The Doctor step still runs first, so the
  Doctor can revive the Police.
- If the Killer targets the **Doctor** first-hand, the Doctor **still wakes**.
  Pointing to themself revives them (the self-save catch); pointing to anyone
  else means the Doctor dies.

When all steps are done, the Arbiter presses **Complete night**.

### Night — Host & Play (Online)

The same order runs automatically on each role's own phone:

1. **Killer** gets the action screen first and picks a living player to kill.
2. **Doctor** (if alive) is woken next and picks a player to revive — themself
   included. If the Killer targeted the Doctor and the Doctor picks themself,
   they are revived.
3. **Police** (if alive) is woken last — even if the Killer targeted them. They
   still guess, but if the Killer targeted the Police that night their
   accusation does not count after the verdict.
4. **Civilians stay asleep** — they only see the waiting/sleep screen. Dead
   players see they are spectating. No player ever sees another role's screen.
5. After the last action, the night resolves immediately and everyone gets the
   wake-up verdict. The host device gets the continue / new game / back to lobby
   controls.

### Play Together (in-person)

This mode is for players in the same room, each with their own phone:

- Same roles, step order, night actions, and voting as Host & Play (Online).
- **No host management during play**:
  - All players ready up → night starts automatically.
  - Last night action → wake-up verdict appears automatically.
  - Verdict → after a short pause, discussion & voting open automatically.
  - Votes resolve automatically when everyone has voted (including runoffs), then
    after a short pause the next night starts automatically.
  - Terminal results (caught Killer, killer wins, voted out) stop for the host to
    press **New game** or **Back to lobby**.
- **Audio announcements on the host device only** (guests stay silent):
  - **“Killer's turn”**, **“Doctor's turn”**, **“Police's turn”** play as each
    night step begins.
  - **“Wake up”** plays when the verdict opens; **“Daytime. Discuss and vote.”**
    plays when voting opens; win cues play at the end.
  - Voice clips are bundled MP3s in `public/audio/` using the natural
    `en-US-EmmaNeural` voice (no internet TTS needed) and unlocked on first tap.
    Use the speaker button in the host's top bar to mute/unmute; the setting is
    remembered.

Everyone gets a one-second **Wake up.** screen, then the verdict:

- **Doctor guessed the victim** → *No one died this round. Doctor revived
  `<name>`.* The victim stays in the game.
- **Doctor missed** → the victim dies:
  - Victim's screen: black panel, red **You died! You are now a spectator.**
  - Everyone else: black panel, red **`<name>` is dead.**
- **Police guessed the Killer** → unless the Killer targeted the Police
  first-hand, game over for the innocents:
  - Non-Killers: **Killer `<name>` caught by the police!** — *Innocents win.*
  - Killer: **You got Caught by the police!** — *You lose.*
  If the Killer targeted the Police that night, the guess is ignored and the
  night resolves normally (the Police dies unless the Doctor saved them).
- If the Killer targeted themself, the Killer dies (fallback edge case).
- If only **two players remain** with the Killer alive, the Killer has won —
  the host presses **See final result** after the death verdict.

For normal nights in Arbiter / Host & Play (Online) the host presses
**Continue to discussion**; in Play Together it advances automatically.

### Discussion & voting

All living players discuss, then vote on their own phone for another living
player or **Skip vote**. Dead players are spectators and don't vote. In
**Arbiter** mode, the Arbiter sees every living player with the same small check
icon used for role confirmations and can press **Continue** only after everyone
has voted; votes aren't revealed until then. In **Host & Play (Online)** and
**Play Together (in-person)**, the vote resolves automatically as soon as the
last eligible ballot is cast (and runoff ballots reopen and resolve the same
way).

Voting rules:

- Every living voter must cast one vote (a suspect or Skip).
- A player is voted out only with a **strict majority of all votes cast**; skip
  counts toward the total.
- If the highest player vote is **tied** (e.g. `2-2-1-0-0`) and beats Skip,
  there is a **runoff vote**: only the tied players can be voted for, and only
  the other living players vote (tied candidates sit out with a *Tied for the
  vote* card). **Skip is still available** in the runoff.
- If everyone living is tied, everyone votes again for someone else (plus
  Skip). If the runoff ties again, it repeats until it breaks.
- A runoff ends with no one out if Skip wins or nobody gets a strict majority.
- A unique plurality without a strict majority does not eject anyone.

Results:

- **No one voted out** → *No one was voted out.* (skipped / no majority) — the
  host starts the next night.
- **Innocent voted out** → reveal animation: **`<name>` is not the killer**,
  followed by their big colored role (**Civilian**, **Doctor**, or **Police**).
  They become a spectator. The host starts the next night (or **See final
  result** if only two players remain with the Killer alive).
- **Killer voted out** → non-Killers see **`<name>` is the killer** / *Innocents
  win.*; the Killer sees **You Lose! You got voted out.** The game is over.

### Winning

- **Innocents win** when the Police catches the Killer at night or the Killer
  is voted out.
- **Killer wins** when only two players remain (the Killer and one other).

Terminal screens give the host/Arbiter **New game** (new roles, same room) and
**Back to lobby**. In Host & Play (Online) and Play Together, the host is a
player too, so they also see their own win/loss result alongside the host
controls. In Play Together, host controls appear only at the end.

## What's still a placeholder

The app icon/logo is now real artwork (see **App icon & logo** above). Role card art is
still placeholder for now:

- `src/features/game/art.tsx` — dashed `ArtPlaceholder` box (home hero, if used).
- `src/features/game/role-card.tsx` — dashed "Role art placeholder" panel on
  role cards.
- Avatars are colored initials (`player-avatar.tsx`).

Drop real role images into `src/assets/` later and replace those components. The
Capacitor Android shell and launcher icons/splash are now included (`android/` and
`assets/`).

## Project structure

```text
killer-game/
├─ index.html
├─ package.json / package-lock.json
├─ vite.config.ts / vitest.config.ts / tsconfig.json
├─ .env.example
├─ server/party-server.mjs   copied WebSocket relay (optional self-host)
└─ src/
   ├─ main.tsx / App.tsx / index.css
   ├─ styles/                theme, fonts, base, phone shell surfaces
   ├─ lib/                   utils, motion, random, identity
   ├─ components/
   │  ├─ ui/                 button, card, input, alert
   │  └─ layout/             phone-shell, app-bar
   ├─ party/
   │  ├─ protocol.ts         roles, phases, night/vote pure rules, snapshots
   │  ├─ protocol.test.ts    unit tests
   │  ├─ transport.ts        WebSocket relay room + auto reconnect
   │  └─ useParty.ts         Arbiter authority, snapshots, persistence
   └─ features/game/
      ├─ home-screen.tsx
      ├─ lobby-screen.tsx
      ├─ roles-screen.tsx
      ├─ role-card.tsx       two-peek sliding door
      ├─ night-screen.tsx    Arbiter wizard + Goodnight screens
      ├─ night-result-screen.tsx
      ├─ vote-screen.tsx     discussion + vote + runoff + skip
      ├─ vote-result-screen.tsx
      ├─ game-over-screen.tsx
      └─ art.tsx, ui.tsx, player-avatar.tsx
```

## Persistence & reconnects

- Host state is saved on every change (`localStorage` key
  `killer-game:host`) and restored on reload — phase, roles, alive flags, ready
  marks, current night step/targets, votes/runoff, and results survive a host
  refresh. The Arbiter's room reopens automatically.
- Guests are saved in `killer-game:guest` and silently rejoin the same slot on
  reload (same device id via `killer-game:client-id`). A different device can't
  take a live player's name.
- The WebSocket transport reconnects automatically; the existing hellos and
  snapshots resync everyone.

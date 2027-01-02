# Battlemaster

A quiz app for the browser: one host, many players, one battle. What it does is specified in [SPEC.md](SPEC.md).

## Getting started

Needs [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev
```

Then open the shown address. To try everything alone, host [examples/example.battle](examples/example.battle), and join from a private window or a second browser with the same file.

| Command                 |                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------- |
| `npm run dev`           | Development server                                                                                 |
| `npm run build`         | Creates the website in `dist`. It is static and can be put on any web server that uses HTTPS.      |
| `npm test`              | Unit and component tests                                                                           |
| `npm run test:e2e`      | Tests in real browsers, about a minute. Run `npx playwright install chromium firefox` once before. |
| `npm run check`         | Types, linter, formatting and all tests                                                            |
| `npm run example`       | Packs `examples/example-battle` into `examples/example.battle`                                     |
| `npm run raise-version` | Raises the version, see below                                                                      |
| `npm run peerserver`    | Local PeerServer, see below                                                                        |

GitHub runs all checks for every pull request and for `main`, see `.github/workflows/checks.yml`.

**Version:** every pull request, and every direct push to `main`, raises the last number of the version once with `npm run raise-version`, no matter how many commits it has. One of the checks fails otherwise. The number is shown in the main menu.

## Servers

Host and players are connected directly (WebRTC). A signaling server is only needed for finding each other, and by default this is the public server of [PeerJS](https://peerjs.com). To use other servers, copy `.env.example` to `.env.local` and build again.

The TURN servers that are preset in PeerJS do not exist anymore (as of December 2026). Without a TURN server, players behind very strict routers or company firewalls cannot connect. To fix this, set up an own one in `VITE_ICE_SERVERS`, ideally with TCP: `turn:...?transport=tcp`.

### If a browser cannot connect

"Check browser" in the main menu shows what is limited in the current browser, and tests the connection with the real servers. Everyone can do this before a battle and send the result to the host. It cannot promise that two certain people can connect, because that depends on both of their networks.

The app also shows a warning when hosting or joining if the browser does not allow connections at all.

- **ungoogled-chromium** blocks them by default. Open `chrome://flags/#webrtc-ip-handling-policy`, choose "Default" and restart the browser. With a TURN server that supports TCP, this is not necessary.
- **Firefox** on a computer without IPv6 finds no connection if the page itself was loaded through IPv6, which can happen with `localhost`. This is why the development server only uses IPv4. A published website is not affected.

To develop without internet, run `npm run peerserver` and `npm run dev -- --mode e2e` next to each other. The names of the games are shown for a shorter time then, as in the tests.

## Code

Dependencies only point inwards. The linter enforces this.

| Folder               |                                                                                                |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| `src/domain`         | Rules of a battle, file formats, numbers and units. No browser, no React.                      |
| `src/application`    | What the app can do: host, play and edit. Defines interfaces (`ports`) for everything outside. |
| `src/infrastructure` | Implements the ports: PeerJS, zip files, file dialogs, browser storage, place search           |
| `src/presentation`   | Views, common widgets and texts                                                                |
| `src/games`          | One folder per game, and the `registry.ts` that lists them                                     |
| `src/app`            | Puts everything together                                                                       |
| `e2e`                | Browser tests                                                                                  |

**Adding a game:** create a folder in `src/games` with a logic part (`GameLogic`, runs without React) and an interface part (`GameUi`, including its texts), join them with `defineGame`, and add the result to `registry.ts`. Nothing else has to change.

More about: [architecture diagrams](docs/architecture-diagram.md), [skins](docs/skinning.md), [decisions that go beyond the specification](docs/decisions.md).

# Networking

Part of the [Battlemaster spec](../../SPEC.md).

## Basics
- A battle is hosted by the host as a peer-to-peer connection via WebRTC. Every player is connected directly to the host, players are not connected to each other.
- The library is [PeerJS](https://peerjs.com).
- The host is the authority. Players only send what they want to do (e.g. "I buzz"), and the host decides, updates the state and informs everyone.
- There is one module that all games, battles and the rest of the application use for communication. Nothing outside of this module knows PeerJS.

### Servers
WebRTC needs a signaling server so that players can find the host, and a TURN server as a relay if a direct connection is not possible.

- The signaling server, STUN servers and TURN servers are configuration at build time. They can be exchanged without changing the code.
- By default, the free public server of PeerJS and the STUN/TURN servers preset in the library are used. There is no guarantee for their availability, so an own server might be needed later on.
- If the connection to the signaling server is lost during a battle, existing connections continue to work. The host reconnects to it in the background, so that players can rejoin.

## Joining
1. The host creates a random join code of 6 characters. Only uppercase letters and digits are used, without those that are easily confused (0, O, 1, I, L).
2. The host registers with the signaling server under `battlemaster-[code]`. If the code is taken, a new one is created.
3. The player enters the code. Upper and lower case as well as spaces do not matter.
4. The player sends their username, player id, protocol version, and the number of the attempt (see below).
5. The host accepts, or refuses with a reason: battle full, battle running, username taken, removed by host, different version.
6. The player receives the fingerprint of the battle and the current state. The player loads the .battle file, and the app compares the fingerprint.

The .battle file itself is never transferred.

### Player id
- The player id is a random UUID, stored in the browser. It is how the host recognizes a returning player. The id is only sent to the host, other players get to know each other by a separate public id.
- If a player connects while the host still has a connection with the same id, the new connection replaces the old one.
- On a slow computer, an attempt to connect that the player has already given up can reach the host after a newer one. So each page has a random id and numbers its attempts, and the host ignores attempts that are older than the last one of the same page. Another tab and a reloaded page have a new id, so they still replace the old connection.
- To test with several players on one computer, separate browser profiles or private windows are needed.

## Reconnecting

**Player loses the connection or reloads the page**
- The host marks the player as disconnected if the connection closes, or if there is no answer to a ping for 10 seconds.
- If the page is still open, the app reconnects automatically and shows this. After a reload, the ConnectPopup is prefilled with the last code, unless that battle is over.
- The host recognizes the player by the id. The player gets the current state and is back in the battle, including the state of the current round (e.g. an already logged in answer or a ban after a wrong answer).
- The .battle file is taken from the browser storage. If it is not there anymore, the player has to choose it again.
- If the id is unknown, but the username belongs to a disconnected player, the host is asked whether it is the same person. After confirmation, the new id replaces the old one.

**Host loses the connection**
- Players see that the connection to the host was lost, and the app keeps trying to reconnect until the player leaves.
- If the host resumes the battle with the progress file or the backup, the same join code is used again. The signaling server may take a moment to release the code, so this is retried for up to 60 seconds. If it still fails, a new code is created and shown to the host.

## State and messages
- After every change, the host sends each player the complete current state from the view of that player, unless nothing has changed for this player. This makes reconnecting simple, because there is no history to catch up on.
- The state for players never contains what they are not supposed to see yet, e.g. typed answers of others before the reveal. The solution is not sent early either, even though players have the file.
- All messages have a defined type and are checked when received. Invalid messages are ignored and logged.
- Messages that do not fit the current state are ignored, e.g. a buzz from a banned player or an answer after closing. The host assigns every message to the player by the connection, not by its content.
- Players send what they are typing up to 5 times per second, so that the host can read along. If answering is closed before the last text has arrived, it is still accepted once.
- Messages for a round contain the number of the game and round, so that late messages do not end up in the next round.
- Messages of a game are passed on to the module of that game. The communication module does not know their content.

| Direction | Messages |
| --- | --- |
| Player to host | join, file loaded, ready / not ready, game action (e.g. buzz, typed text, answer), ping reply, leave |
| Host to player | accepted / refused, state, ping, removed, battle closed |

### Protocol version
The protocol version is increased whenever messages change in an incompatible way. If host and player have different versions, joining is refused with a message to reload the page.

## Ping
- The host pings every player every 2 seconds and measures the time until the reply. It sends each player their own value.
- The displayed value is the average of the last 5 measurements.

## Buzzer
- The first buzz that arrives at the host counts. The ping is not compensated.
- After that, the host ignores all other buzzes until the buzzers are open again. Each opening has its own number that a buzz has to contain, so that a late buzz does not count for the next opening.

## Media sync
- The state contains for each clip whether it is playing, from which position, and since when. It also contains which images and videos are hidden. Images with effects are clips as well, whose length is known, so the app of the host ends them itself. The effects of a video only depend on its position, so nothing is sent about them until the host removes them: then, the state contains since when, and how far they were.
- While the host drags the progress bar, the position is sent up to 5 times per second.
- Players start the clip as soon as the message arrives. The small offset between players is accepted.
- While a clip is playing, differences of up to 0.3 seconds are not corrected, because this would be audible. Whenever it stops, everyone goes exactly to the position of the host, so that the offsets of several starts do not add up.
- The timer works the same way: the state only contains since when it is running, and its length. Only the host closes answering when it runs out, so different clocks do not matter.
- A player who reconnects starts at the position the clip has reached in the meantime.
- Browsers only allow sound after the user has clicked on the page once. The click on ready or connect is enough for this. If the browser still refuses to play, a button to activate sound is shown.

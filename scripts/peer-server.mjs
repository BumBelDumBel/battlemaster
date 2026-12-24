/** A local signaling server for development and tests, so that nothing depends on the internet. */
import { PeerServer } from 'peer';

const port = Number(process.env.PORT ?? 9100);
PeerServer({ port, path: '/', host: 'localhost' }, () =>
    console.log(`PeerServer is running on port ${port}`),
);

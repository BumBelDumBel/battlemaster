import type { PeerJSOption } from 'peerjs';

/**
 * Signaling, STUN and TURN servers are chosen at build time, see .env.example. Without any
 * configuration, the public servers preset in PeerJS are used.
 */
export function readServerConfig(env: ImportMetaEnv): PeerJSOption {
    const iceServers = env.VITE_ICE_SERVERS;
    return {
        ...(env.VITE_PEER_HOST && {
            host: env.VITE_PEER_HOST,
            port: Number(env.VITE_PEER_PORT ?? 443),
            path: env.VITE_PEER_PATH ?? '/',
            secure: env.VITE_PEER_SECURE !== 'false',
        }),
        ...(iceServers && { config: { iceServers: JSON.parse(iceServers) as RTCIceServer[] } }),
    };
}

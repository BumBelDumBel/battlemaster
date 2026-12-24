/** Result of the connection test. Contains no addresses, so that it can be passed on without worries. */
export interface ConnectionReport {
    /** The browser offers addresses that others could connect to. */
    browserAllows: boolean;
    /** The signaling server, where host and players find each other, has answered. */
    serverReached: boolean;
    /** A message has traveled through a real connection, from this browser to itself. */
    messageArrived: boolean;
    router: RouterBehavior;
    /** A relay (TURN server) is available, which helps if there is no direct way. */
    relayAvailable: boolean;
}

/**
 * How the router presents this computer to the internet:
 * - `stable`: always with the same address, so that others can answer.
 * - `changing`: with a different one for every destination. Others only know the one for the STUN server.
 * - `unknown`: only one server has answered, so there is nothing to compare.
 * - `unreachable`: no server has answered. The computer is offline, or the network blocks it.
 */
export type RouterBehavior = 'stable' | 'changing' | 'unknown' | 'unreachable';

export type ConnectionRating = 'good' | 'risky' | 'localOnly' | 'impossible';

export function rateConnection(report: ConnectionReport): ConnectionRating {
    const { browserAllows, serverReached, messageArrived, router, relayAvailable } = report;
    if (!browserAllows || !serverReached) return 'impossible';
    if (relayAvailable) return 'good';
    if (router === 'unreachable') return messageArrived ? 'localOnly' : 'impossible';
    // Some routers do not let a computer connect to its own public address, so this alone means little.
    if (!messageArrived) return 'risky';
    return router === 'changing' ? 'risky' : 'good';
}

/** An address under which a STUN server has seen this computer. */
export interface PublicAddress {
    address: string;
    port: number;
}

export function routerBehavior(addresses: readonly PublicAddress[], serversAnswered: number): RouterBehavior {
    if (addresses.length === 0) return 'unreachable';
    // A computer can have one address for IPv4 and one for IPv6, which are independent of each other.
    const families = [
        addresses.filter(({ address }) => !address.includes(':')),
        addresses.filter(({ address }) => address.includes(':')),
    ];
    const isChanging = families.some(
        (family) => new Set(family.map(({ address, port }) => `${address} ${port}`)).size > 1,
    );
    if (isChanging) return 'changing';
    return serversAnswered > 1 ? 'stable' : 'unknown';
}

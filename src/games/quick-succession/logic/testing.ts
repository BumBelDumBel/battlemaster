import { roundOf, type Context, type HostAction, type PlayerAction } from './actions.ts';
import { nextEventAt, reduce, startRound, viewFor, type PlayerView, type RoundState } from './round.ts';
import { gameSchema, type Game, type Round } from './schema.ts';

/** Only for tests. */

export function gameOf(rounds: readonly Round[], additions: Partial<Game> = {}): Game {
    const game: Game = {
        name: 'Test',
        winCondition: { type: 'playAll' },
        tiebreakerCount: 0,
        defaults: { kind: 'liar' },
        rounds: [...rounds],
        ...additions,
    };
    return gameSchema.parse(game);
}

/** Plays a single round like the battle does: with a clock, and with everything that happens by itself. */
export class TestRound {
    state: RoundState;
    #context: Context;

    constructor(round: Round, ids: readonly string[] = ['a', 'b', 'c'], additions: Partial<Context> = {}) {
        this.#context = {
            game: gameOf([round]),
            roundIndex: 0,
            players: ids.map((id) => ({ id, connected: true })),
            now: 1000,
            roundPoints: {},
            moduleState: null,
            ...additions,
        };
        this.state = startRound(this.#context);
    }

    get step() {
        return this.state.step;
    }

    get context(): Context {
        return this.#context;
    }

    get round(): Round {
        return roundOf(this.#context);
    }

    host(...actions: HostAction[]): this {
        for (const action of actions) this.#reduce({ from: 'host', action });
        return this;
    }

    player(playerId: string, ...actions: PlayerAction[]): this {
        for (const action of actions) this.#reduce({ from: 'player', playerId, action });
        return this;
    }

    connect(playerId: string, connected: boolean): this {
        const players = this.#context.players.map((player) =>
            player.id === playerId ? { ...player, connected } : player,
        );
        this.#context = { ...this.#context, players };
        this.#reduce({ from: 'system' });
        return this;
    }

    /** Everything that is due in the meantime happens exactly in time. */
    wait(milliseconds: number): this {
        const end = this.#context.now + milliseconds;
        for (let due = nextEventAt(this.state); due !== null && due <= end; due = nextEventAt(this.state)) {
            this.#context = { ...this.#context, now: Math.max(due, this.#context.now) };
            const before = this.state;
            this.#reduce({ from: 'system' });
            if (this.state === before) break;
        }
        this.#context = { ...this.#context, now: end };
        return this;
    }

    view(playerId = 'a'): PlayerView {
        return viewFor(this.state, playerId, this.#context);
    }

    #reduce(event: Parameters<typeof reduce>[1]): void {
        this.state = reduce(this.state, event, this.#context);
    }
}

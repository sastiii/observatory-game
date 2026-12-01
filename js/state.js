/**
 * Immutable enumeration of top-level game states.
 */
export const GameState = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  CAUGHT: 'CAUGHT',
  VICTORY: 'VICTORY',
});

/**
 * Validated transition map to keep state changes explicit and predictable.
 */
const ALLOWED_TRANSITIONS = Object.freeze({
  [GameState.MENU]: [GameState.PLAYING],
  [GameState.PLAYING]: [
    GameState.LEVEL_COMPLETE,
    GameState.CAUGHT,
    GameState.VICTORY,
    GameState.MENU,
  ],
  [GameState.LEVEL_COMPLETE]: [GameState.PLAYING, GameState.VICTORY, GameState.MENU],
  [GameState.CAUGHT]: [GameState.PLAYING, GameState.MENU],
  [GameState.VICTORY]: [GameState.MENU, GameState.PLAYING],
});

/**
 * Minimal finite state machine with lifecycle hooks per state.
 */
export class StateMachine {
  #currentState;
  #handlers;
  #elapsedInState = 0;

  /**
   * @param {string} initialState
   * @param {Record<string, { onEnter?: Function, onExit?: Function, update?: Function, render?: Function }>} handlers
   */
  constructor(initialState, handlers) {
    if (!Object.values(GameState).includes(initialState)) {
      throw new Error(`Invalid initial state: ${initialState}`);
    }
    this.#currentState = initialState;
    this.#handlers = handlers;
    this.#handlers[initialState]?.onEnter?.(null);
  }

  get current() {
    return this.#currentState;
  }

  get elapsedInState() {
    return this.#elapsedInState;
  }

  /**
   * Transitions to a new state if permitted by ALLOWED_TRANSITIONS.
   * @param {string} nextState
   * @param {unknown} [payload]
   * @returns {boolean}
   */
  transition(nextState, payload = undefined) {
    if (nextState === this.#currentState) {
      return false;
    }

    const allowed = ALLOWED_TRANSITIONS[this.#currentState] ?? [];
    if (!allowed.includes(nextState)) {
      throw new Error(
        `Invalid state transition: ${this.#currentState} -> ${nextState}`
      );
    }

    const prevState = this.#currentState;
    this.#handlers[prevState]?.onExit?.(nextState, payload);
    this.#currentState = nextState;
    this.#elapsedInState = 0;
    this.#handlers[nextState]?.onEnter?.(prevState, payload);
    return true;
  }

  /**
   * @param {number} dt Delta time in seconds
   */
  update(dt) {
    this.#elapsedInState += dt;
    this.#handlers[this.#currentState]?.update?.(dt, this.#elapsedInState);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    this.#handlers[this.#currentState]?.render?.(ctx, this.#elapsedInState);
  }
}

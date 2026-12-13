import { RoundPhase } from '../../constants/enums';
import { EVENTS } from '../../constants/events';
import { Round } from '../../models/Round';
import { Logger } from '../../utils/Logger';
import { GameState } from '../gamestate/GameState';
import { DifferBase, DiffOptions, EmitterContext } from './DifferBase';

export interface RoundDifferOptions {
  logger?: Logger | null;
}

export class RoundDiffer extends DifferBase<Round> {
  protected logger: Logger | Console;

  constructor({ logger = null }: RoundDifferOptions = {}) {
    super();

    this.logger = (logger ?? { child: (_: string) => console }).child('RoundDiffer');
    this.logger.log('instantiated correctly.');
  }

  /**
   * Compares changes in the round state (phase, win_team, bomb) and emits corresponding events.
   * 
   * @param {GameState} prev Previous game state
   * @param {GameState} curr Current game state
   * @param {Object} emitter Event emission context
   * @param {Object} [options] Optional. Object with { previously, added } */
  diff(prev: GameState, curr: GameState, emitter: EmitterContext, options: DiffOptions = {}) {
    if (!prev?.round && !curr?.round) return;

    const prevPhase = this.getFieldSafe('round.phase', prev, this.previously) as RoundPhase;
    const currPhase = this.getFieldSafe('round.phase', curr, this.added) as RoundPhase;

    if (prevPhase !== currPhase) {
      this.logger.log(`Change of phase: ${prevPhase} → ${currPhase}`);
      this.emitWithContext(emitter, EVENTS.round.phaseChanged, { previous: prevPhase, current: currPhase });

      if (currPhase === RoundPhase.Freezetime) {
        this.logger.log('Round starts (freezetime).');
        this.emitWithContext(emitter, EVENTS.round.started);
      }
    }

    const prevWinTeam = this.getFieldSafe('round.winner', prev, this.previously);
    const currWinTeam = this.getFieldSafe('round.winner', curr, this.added);

    if (prevWinTeam !== currWinTeam) {
      this.logger.log(`Change of win_team: ${prevWinTeam} → ${currWinTeam}`);
      this.emitWithContext(emitter, EVENTS.round.won, { previous: prevWinTeam, current: currWinTeam });
      this.emitWithContext(emitter, EVENTS.round.ended, { winner: currWinTeam });
    }

    const prevRoundNumber = this.getFieldSafe('round.round', prev, this.previously);
    const currRoundNumber = this.getFieldSafe('round.round', curr, this.added);

    if (prevRoundNumber !== currRoundNumber) {
      this.logger.log(`Change of round number: ${prevRoundNumber} → ${currRoundNumber}`);
      this.emitWithContext(emitter, EVENTS.map.roundChanged, { previous: prevRoundNumber, current: currRoundNumber });
    }

    // `round.bomb` is the only bomb signal a regular (non-observer) player gets.
    // Read it from the parsed states alone: the key disappears when no bomb is
    // down, and that absence is a real transition back to null.
    const prevBomb = prev?.round?.bomb ?? null;
    const currBomb = curr?.round?.bomb ?? null;

    if (prevBomb !== currBomb) {
      this.logger.log(`Change of round bomb state: ${prevBomb} → ${currBomb}`);
      this.emitWithContext(emitter, EVENTS.round.bombChanged, { previous: prevBomb, current: currBomb });
    }
  }
}

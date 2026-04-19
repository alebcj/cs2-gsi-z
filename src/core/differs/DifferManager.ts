import { ModelBase } from "../../models/ModelBase";
import { GameState } from "../gamestate/GameState";
import { DifferBase, DiffOptions, EmitterContext } from "./DifferBase";

export class DifferManager {
  public differs: DifferBase<ModelBase>[] = [];

  /**
   * Registers an additional differ. Use this to extend the default set of
   * differs with custom logic — e.g. a bespoke bomb-defusing detector or a
   * GSI field the library does not yet surface.
   *
   * @example
   * import { GsiService } from 'cs2-gsi-z';
   * import { MyCustomDiffer } from './my-custom-differ';
   *
   * const gsi = new GsiService();
   * gsi.differManager.register(new MyCustomDiffer());
   * gsi.start();
   */
  register(differ: DifferBase<ModelBase>) {
    this.differs.push(differ);
  }

  /**
   * Executes all registered differs.
   * @param {GameState} previousState 
   * @param {GameState} currentState 
   * @param {Object} emitterContext 
   * @param {Object} [options] Optional: { previously, added } */
  diff(previousState: GameState, currentState: GameState, emitterContext: EmitterContext, options: DiffOptions) {
    for (const differ of this.differs) {
      differ.diff(previousState, currentState, emitterContext, options);
    }
  }
}

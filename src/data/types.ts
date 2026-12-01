// Shapes for the step definitions in outpost-phase.ts.
// Only edit this file if you need a new *kind* of field; edit
// outpost-phase.ts to change the actual steps and reminders.

/**
 * Where a toggle's value lives:
 * - phase:     resets when a new Outpost Phase starts
 * - campaign:  persists across Outpost Phases until you change it
 * - derived:   computed from tracked state (e.g. the calendar); never toggled by hand
 */
export type FlagScope = 'phase' | 'campaign' | 'derived';

export interface Condition {
  /** Every listed flag must be on. */
  all?: string[];
  /** Every listed flag must be off. */
  none?: string[];
}

export interface FlagDef {
  id: string;
  /** Toggle text, phrased so "on" means yes. */
  label: string;
  scope: FlagScope;
  default?: boolean;
  /** Only show this toggle when the condition holds (e.g. a follow-up question). */
  showWhen?: Condition;
  /** Show as a two-way choice instead of an on/off switch: [label when off, label when on]. */
  choices?: [string, string];
}

export interface SubstepDef {
  /** Unique within its step. Ticks are saved under `<step id>/<substep id>`. */
  id: string;
  title: string;
  optional?: boolean;
}

export interface StepDef {
  /** Stable key for ticks and house notes. Renaming it orphans saved notes. */
  id: string;
  title: string;
  /** One or two lines, in our own words. Refer to page/card numbers, never card text. */
  reminder: string;
  /** Step is hidden unless this holds. */
  when?: Condition;
  /** The party may choose to do it; a tick means "considered". */
  optional?: boolean;
  /** Sub-heading within the phase; consecutive steps with the same group share it. */
  group?: string;
  /**
   * Smaller actions shown as their own checkboxes under the step. Ticking the
   * step ticks them all; ticking the last one ticks the step.
   */
  substeps?: SubstepDef[];
  /** Toggles shown directly under this step, for questions the step raises. */
  asks?: string[];
  /**
   * Ties the step to the calendar. 'markWeek': ticking it marks the next
   * calendar week (unticking undoes it), and that week's sections appear
   * beneath it as steps to tick.
   */
  calendar?: 'markWeek';
}

export interface PhaseDef {
  id: string;
  title: string;
  /** Rulebook page(s) for the phase. */
  pages: string;
  /** Toggles shown at the top of the phase (things you know before starting it). */
  flags: string[];
  steps: StepDef[];
}

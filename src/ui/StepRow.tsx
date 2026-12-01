import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { StepInstance } from '../logic/checklist';
import { buzz } from './util';

interface Props {
  instance: StepInstance;
  checked: boolean;
  note: string;
  onToggle: () => void;
  /** Tick state and toggling for the step's sub-steps, if it has any. */
  isChecked?: (substepId: string) => boolean;
  onToggleSubstep?: (substepId: string) => void;
  /** Omitted for steps that don't take house notes (e.g. calendar sections). */
  onNote?: (text: string) => void;
  /** Inline toggles for questions this step raises. */
  children?: ComponentChildren;
}

export function StepRow({ instance, checked, note, onToggle, isChecked, onToggleSubstep, onNote, children }: Props) {
  const { step } = instance;
  const [open, setOpen] = useState(false);
  const detailsId = `d-${instance.key}`;
  return (
    <li class={`step${checked ? ' is-checked' : ''}`}>
      <div class="step-main">
        <label class="step-check">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => {
              buzz();
              onToggle();
            }}
          />
          <span class="box" aria-hidden="true" />
          <span class="step-title">
            {step.title}
            {step.optional && <span class="pill">optional</span>}
          </span>
        </label>
        <button
          type="button"
          class={`info-btn${note ? ' has-note' : ''}${open ? ' is-open' : ''}`}
          aria-expanded={open}
          aria-controls={detailsId}
          aria-label={open ? 'Hide reminder' : 'Show reminder'}
          onClick={() => setOpen(!open)}
        >
          i
        </button>
      </div>
      {step.substeps && (
        <ul class="substeps">
          {step.substeps.map((sub) => {
            const subChecked = !!isChecked?.(sub.id);
            return (
              <li key={sub.id} class={`substep${subChecked ? ' is-checked' : ''}`}>
                <label class="step-check">
                  <input
                    type="checkbox"
                    checked={subChecked}
                    onChange={() => {
                      buzz();
                      onToggleSubstep?.(sub.id);
                    }}
                  />
                  <span class="box" aria-hidden="true" />
                  <span class="step-title">
                    {sub.title}
                    {sub.optional && <span class="pill">optional</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {children}
      {open && (
        <div class="step-details" id={detailsId}>
          <p class="reminder">{step.reminder}</p>
          {onNote && (
            <label class="note">
              <span>House notes</span>
              <textarea
                rows={2}
                placeholder="Our own reminder for this step…"
                value={note}
                onInput={(e) => onNote(e.currentTarget.value)}
              />
            </label>
          )}
        </div>
      )}
    </li>
  );
}

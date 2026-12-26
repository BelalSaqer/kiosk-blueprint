import { describe, expect, it } from 'vitest';
import { SimState, newSimState } from './sim-context';
import {
  EXTRA_CONDITIONS,
  SIM_FLAGS,
  STAFF_SCREENS,
  STATE_GROUPS,
  SimStateId,
  clearStates,
  isExtra,
  isPay,
  pretendState,
  stateShownOn,
  statesFor,
} from './sim-states';

const ALL: SimStateId[] = STATE_GROUPS.flatMap((g) => g.states.map((s) => s.id));

/** Whether a state holds. */
function stateOn(st: SimState, id: SimStateId): boolean {
  if (isPay(id)) return st.payment === id.slice(4);
  if (isExtra(id)) return st.extra[id] === true;
  return st[id];
}

describe('the states the preview offers', () => {
  it('are every flag, every payment result and every status-light condition, each once', () => {
    expect([...ALL].sort()).toEqual([...SIM_FLAGS, 'pay:success', 'pay:declined', 'pay:timeout', ...EXTRA_CONDITIONS].sort());
  });

  it('each flag is a yes/no field of the simulated kiosk', () => {
    const st = newSimState() as unknown as Record<string, unknown>;
    for (const f of SIM_FLAGS) expect(typeof st[f], f).toBe('boolean');
  });

  it('name every state in both languages, except the light conditions (named by the catalog)', () => {
    for (const g of STATE_GROUPS) {
      expect(g.label.ar && g.label.en).toBeTruthy();
      for (const s of g.states) {
        if (isExtra(s.id)) expect(s.label).toBeNull();
        else expect(s.label!.ar && s.label!.en, s.id).toBeTruthy();
      }
    }
  });

  it('tell a payment result and a light condition from a flag', () => {
    expect(isPay('pay:declined')).toBe(true);
    expect(isPay('processing')).toBe(false);
    expect(isExtra('criticalError')).toBe(true);
    expect(isExtra('offline')).toBe(false);
  });
});

describe('pretendState', () => {
  it('makes the chosen state hold, and only that one', () => {
    for (const id of ALL) {
      const st = newSimState();
      pretendState(st, id);
      expect(
        ALL.filter((x) => stateOn(st, x)),
        id,
      ).toEqual([id]);
    }
  });

  it('replaces the state before: one at a time', () => {
    const st = newSimState();
    pretendState(st, 'offline');
    pretendState(st, 'printerError');
    expect(st.offline).toBe(false);
    expect(st.printerError).toBe(true);
  });

  it('null brings the normal kiosk back', () => {
    const st = newSimState();
    pretendState(st, 'pay:timeout');
    expect(pretendState(st, null)).toBeNull();
    expect(st).toEqual(newSimState());
  });

  it('opens the screen a payment result shows on, as the kiosk does', () => {
    expect(pretendState(newSimState(), 'pay:success')).toBe('confirmation');
    expect(pretendState(newSimState(), 'pay:declined')).toBe('paymentFailed');
    expect(pretendState(newSimState(), 'pay:timeout')).toBe('paymentFailed');
    expect(pretendState(newSimState(), 'processing')).toBe('payment');
  });

  it('leaves the screen alone for a state that shows on any screen', () => {
    for (const id of ['offline', 'busy', 'paperOut', 'printerError', ...EXTRA_CONDITIONS] as SimStateId[])
      expect(pretendState(newSimState(), id), id).toBeNull();
  });

  it('sets a payment result as the kiosk reads it', () => {
    const st = newSimState();
    pretendState(st, 'pay:declined');
    expect(st.payment).toBe('declined');
    expect(st.processing).toBe(false);
  });
});

describe('clearStates', () => {
  it('turns every state off', () => {
    const st = newSimState();
    for (const f of SIM_FLAGS) st[f] = true;
    st.payment = 'success';
    st.extra = { criticalError: true };
    clearStates(st);
    expect(st).toEqual(newSimState());
  });
});

describe('the states offered on a screen', () => {
  const ids = (screen: string) => statesFor(screen).flatMap((g) => g.states.map((s) => s.id));

  it("offers the light's states only on the staff screens, the one place the light shows", () => {
    for (const screen of STAFF_SCREENS) expect(ids(screen), screen).toContain('criticalError');
    for (const screen of ['welcome', 'menu', 'payment', 'receipt']) {
      expect(ids(screen), screen).not.toContain('criticalError');
      expect(ids(screen), screen).not.toContain('busy');
    }
  });

  it('offers the network, payment and printer states everywhere', () => {
    for (const screen of ['welcome', 'menu', 'diagnostics'])
      expect(ids(screen)).toEqual(expect.arrayContaining(['offline', 'pay:declined', 'printerError']));
  });

  it('keeps a chosen state where the screen can show it, and drops it where it cannot', () => {
    expect(stateShownOn('menu', 'offline')).toBe('offline');
    expect(stateShownOn('statusLight', 'criticalError')).toBe('criticalError');
    expect(stateShownOn('menu', 'criticalError')).toBeNull();
    expect(stateShownOn('menu', null)).toBeNull();
  });
});

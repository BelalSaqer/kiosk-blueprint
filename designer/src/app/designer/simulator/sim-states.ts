// The states the preview can pretend (a simulation, never a hardware test):
// what each one sets in the simulated kiosk, and the screen it opens. Pure.

import { KfWords } from '../core/models';
import { SimState } from './sim-context';

/** The yes/no states that are fields of SimState. */
export type SimFlag = 'offline' | 'busy' | 'processing' | 'paperOut' | 'printerError';
export const SIM_FLAGS: readonly SimFlag[] = ['offline', 'busy', 'processing', 'paperOut', 'printerError'];

/** The status light's further conditions (kept in SimState.extra). */
export const EXTRA_CONDITIONS = ['criticalError', 'hardwareFailure', 'deviceUnavailable', 'backOfficeUnreachable', 'ready'] as const;
export type ExtraCondition = (typeof EXTRA_CONDITIONS)[number];

export type PayResult = 'success' | 'declined' | 'timeout';

/** One state to pretend: a flag, a payment's result, or a status-light condition. */
export type SimStateId = SimFlag | `pay:${PayResult}` | ExtraCondition;

export const isPay = (id: SimStateId): id is `pay:${PayResult}` => id.startsWith('pay:');
export const isExtra = (id: SimStateId): id is ExtraCondition => (EXTRA_CONDITIONS as readonly string[]).includes(id);

/** Whether a state holds. */
export function stateOn(st: SimState, id: SimStateId): boolean {
  if (isPay(id)) return st.payment === id.slice(4);
  if (isExtra(id)) return st.extra[id] === true;
  return st[id];
}

/** Every pretended state off: the kiosk as it normally is. */
export function clearStates(st: SimState): void {
  for (const f of SIM_FLAGS) st[f] = false;
  st.payment = 'none';
  st.extra = {};
}

/**
 * Pretends one state and only that one (null: none). Returns the screen it shows
 * on, when it has one: a payment's result opens its screen, as on the kiosk, and
 * "processing" the payment screen; the others show on whatever screen is open.
 */
export function pretendState(st: SimState, id: SimStateId | null): string | null {
  clearStates(st);
  if (id === null) return null;
  if (isPay(id)) {
    st.payment = id.slice(4) as PayResult;
    return st.payment === 'success' ? 'confirmation' : 'paymentFailed';
  }
  if (isExtra(id)) {
    st.extra[id] = true;
    return null;
  }
  st[id] = true;
  return id === 'processing' ? 'payment' : null;
}

/** The staff screens: the only ones that show the status light's condition. */
export const STAFF_SCREENS: readonly string[] = ['diagnostics', 'staffLogin', 'cashier', 'statusLight'];

/**
 * The states the preview offers, in groups; a status-light condition's name comes from the catalog.
 * staffOnly: the group changes only what the staff screens show (the light's condition).
 */
export interface SimStateGroup {
  label: KfWords;
  staffOnly?: true;
  states: { id: SimStateId; label: KfWords | null }[];
}
export const STATE_GROUPS: readonly SimStateGroup[] = [
  { label: { ar: 'الشبكة', en: 'Network' }, states: [{ id: 'offline', label: { ar: 'بلا إنترنت', en: 'Offline' } }] },
  {
    label: { ar: 'الدفع', en: 'Payment' },
    states: [
      { id: 'processing', label: { ar: 'الدفع جارٍ', en: 'Payment processing' } },
      { id: 'pay:success', label: { ar: 'نجح الدفع', en: 'Payment approved' } },
      { id: 'pay:declined', label: { ar: 'رُفض الدفع', en: 'Payment declined' } },
      { id: 'pay:timeout', label: { ar: 'انتهت مهلة الدفع (اطلب الموظف)', en: 'Payment timed out (ask staff)' } },
    ],
  },
  {
    label: { ar: 'الطابعة', en: 'Printer' },
    states: [
      { id: 'paperOut', label: { ar: 'نفد ورق الطابعة', en: 'Printer out of paper' } },
      { id: 'printerError', label: { ar: 'خطأ في الطابعة', en: 'Printer error' } },
    ],
  },
  {
    label: { ar: 'ضوء الحالة', en: 'Status light' },
    staffOnly: true,
    states: [
      { id: 'busy', label: { ar: 'مشغول (زبون يطلب)', en: 'Busy (a customer is ordering)' } },
      ...EXTRA_CONDITIONS.map((id) => ({ id, label: null })),
    ],
  },
];

/** The groups offered on a screen: a state is offered only where it shows (the light's on the staff screens). */
export function statesFor(screen: string): SimStateGroup[] {
  const staff = STAFF_SCREENS.includes(screen);
  return STATE_GROUPS.filter((g) => staff || !g.staffOnly);
}

/** The state that holds on a screen: the one chosen, unless that screen cannot show it (then none). */
export function stateShownOn(screen: string, id: SimStateId | null): SimStateId | null {
  return id !== null && statesFor(screen).some((g) => g.states.some((s) => s.id === id)) ? id : null;
}

import { weekStart } from '../../domain/log/dates';
import { allowanceDue, spent, wallet } from '../../domain/money/model';
import type { MoneyState } from './store';

/** One line for Home. */
export function moneyLine(m: MoneyState, today: string, fmt: (n: number) => string): string {
  if (!m.txs.length) return 'Pocket money, spending and saving goals';
  if (m.allowance) {
    const due = allowanceDue(m.allowance, m.txs, today);
    if (!due.got) return `Pocket money day · ${fmt(wallet(m.txs))} in the wallet`;
  }
  return `${fmt(wallet(m.txs))} in the wallet · ${fmt(spent(m.txs, weekStart(today), today))} spent this week`;
}

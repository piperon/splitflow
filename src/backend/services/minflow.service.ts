import { getDb } from '../db/connection';

export interface MemberBalance {
  memberId: string;
  memberName: string;
  avatarColor?: string;
  totalPaid: number;
  totalOwed: number;
  totalSettledPaid: number;
  totalSettledReceived: number;
  netBalance: number;
}

export interface SuggestedSettlement {
  fromMemberId: string;
  fromMemberName: string;
  toMemberId: string;
  toMemberName: string;
  amount: number;
  currency: string;
}

export interface NetBalanceInput {
  memberId: string;
  memberName: string;
  netBalance: number;
}

/**
 * Algoritmo MinFlow (emparejamiento voraz) para minimizar el número de
 * transferencias que saldan las deudas. Función pura: opera solo sobre los
 * balances netos, sin acceso a base de datos, por lo que es directamente testeable.
 *
 * @param balances Balance neto por miembro (positivo = acreedor, negativo = deudor).
 * @param currency Moneda de las liquidaciones sugeridas.
 */
export function simplifyDebts(balances: NetBalanceInput[], currency: string): SuggestedSettlement[] {
  const debtors = balances
    .filter((b) => b.netBalance < -0.005)
    .map((b) => ({ memberId: b.memberId, name: b.memberName, amountOwed: Math.abs(b.netBalance) }))
    .sort((a, b) => b.amountOwed - a.amountOwed);

  const creditors = balances
    .filter((b) => b.netBalance > 0.005)
    .map((b) => ({ memberId: b.memberId, name: b.memberName, amountCredited: b.netBalance }))
    .sort((a, b) => b.amountCredited - a.amountCredited);

  const suggestedSettlements: SuggestedSettlement[] = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const amountToTransfer = Math.min(debtor.amountOwed, creditor.amountCredited);
    const roundedAmount = Math.round(amountToTransfer * 100) / 100;

    if (roundedAmount > 0) {
      suggestedSettlements.push({
        fromMemberId: debtor.memberId,
        fromMemberName: debtor.name,
        toMemberId: creditor.memberId,
        toMemberName: creditor.name,
        amount: roundedAmount,
        currency,
      });
    }

    debtor.amountOwed = Math.round((debtor.amountOwed - roundedAmount) * 100) / 100;
    creditor.amountCredited = Math.round((creditor.amountCredited - roundedAmount) * 100) / 100;

    if (debtor.amountOwed <= 0.005) dIdx++;
    if (creditor.amountCredited <= 0.005) cIdx++;
  }

  return suggestedSettlements;
}

export async function calculateEventBalances(eventId: string) {
  const db = await getDb();

  // 1. Fetch event currency
  const event = await db.get<{ currency: string }>('SELECT currency FROM events WHERE id = ?', eventId);
  const currency = event?.currency || 'COP';

  // 2. Fetch total spent in this event
  const totalSpentResult = await db.get<{ total: number }>(
    'SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE event_id = ?',
    eventId
  );
  const totalSpent = totalSpentResult?.total || 0;

  // 3. Fetch active accepted members
  const members = await db.all<{ id: string; name: string; avatar_color?: string }[]>(
    "SELECT id, name, avatar_color FROM event_members WHERE event_id = ? AND (status = 'accepted' OR status IS NULL)",
    eventId
  );

  // 4. Initialize balances
  const balancesMap: Record<string, MemberBalance> = {};
  for (const m of members) {
    balancesMap[m.id] = {
      memberId: m.id,
      memberName: m.name,
      avatarColor: m.avatar_color || '#64748b',
      totalPaid: 0,
      totalOwed: 0,
      totalSettledPaid: 0,
      totalSettledReceived: 0,
      netBalance: 0,
    };
  }

  // 5. Calculate total paid per member from expenses
  const expensePayments = await db.all<{ payer_id: string; total: number }[]>(
    `SELECT payer_id, SUM(amount) as total FROM expenses WHERE event_id = ? GROUP BY payer_id`,
    eventId
  );

  for (const ep of expensePayments) {
    if (balancesMap[ep.payer_id]) {
      balancesMap[ep.payer_id].totalPaid = ep.total || 0;
    }
  }

  // 6. Calculate total assigned per member from expense_splits
  const expenseSplits = await db.all<{ member_id: string; total: number }[]>(
    `SELECT es.member_id, SUM(es.amount) as total
     FROM expense_splits es
     JOIN expenses e ON es.expense_id = e.id
     WHERE e.event_id = ?
     GROUP BY es.member_id`,
    eventId
  );

  for (const es of expenseSplits) {
    if (balancesMap[es.member_id]) {
      balancesMap[es.member_id].totalOwed = es.total || 0;
    }
  }

  // 7. Calculate settlements paid/received
  const settlementsPaid = await db.all<{ from_member_id: string; total: number }[]>(
    `SELECT from_member_id, SUM(amount) as total FROM settlements WHERE event_id = ? GROUP BY from_member_id`,
    eventId
  );

  for (const sp of settlementsPaid) {
    if (balancesMap[sp.from_member_id]) {
      balancesMap[sp.from_member_id].totalSettledPaid = sp.total || 0;
    }
  }

  const settlementsReceived = await db.all<{ to_member_id: string; total: number }[]>(
    `SELECT to_member_id, SUM(amount) as total FROM settlements WHERE event_id = ? GROUP BY to_member_id`,
    eventId
  );

  for (const sr of settlementsReceived) {
    if (balancesMap[sr.to_member_id]) {
      balancesMap[sr.to_member_id].totalSettledReceived = sr.total || 0;
    }
  }

  // 8. Calculate net balances
  const memberBalancesList: MemberBalance[] = [];

  for (const mId of Object.keys(balancesMap)) {
    const b = balancesMap[mId];
    const net = Math.round(((b.totalPaid + b.totalSettledPaid) - (b.totalOwed + b.totalSettledReceived)) * 100) / 100;
    b.netBalance = net;
    memberBalancesList.push(b);
  }

  // 9. MinFlow algorithm to compute simplified settlements (pure, testeable)
  const suggestedSettlements = simplifyDebts(
    memberBalancesList.map((b) => ({ memberId: b.memberId, memberName: b.memberName, netBalance: b.netBalance })),
    currency
  );

  return {
    memberBalances: memberBalancesList,
    suggestedSettlements,
    totalSpent,
    currency,
  };
}

export type SplitType = 'equal' | 'percentage' | 'shares' | 'exact';

export interface SplitInput {
  memberId: string;
  amount?: number | string;
  percentage?: number | string;
  shares?: number | string;
}

export interface ProcessedSplit {
  memberId: string;
  amount: number;
  percentage?: number;
  shares?: number;
}

/** Error de validación de divisiones; el llamador lo mapea a HTTP 400. */
export class SplitValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SplitValidationError';
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Calcula la división de un gasto entre los miembros según el tipo.
 * Función pura y determinista: dado el mismo input produce el mismo output.
 * El "resto por redondeo" se asigna siempre al último participante para que
 * la suma de las divisiones sea exactamente igual al monto total.
 *
 * @param type Tipo de división.
 * @param amount Monto total del gasto (> 0).
 * @param splits Divisiones enviadas por el cliente (opcional para 'equal').
 * @param activeMemberIds IDs de miembros activos (fallback para 'equal').
 */
export function computeSplits(
  type: SplitType,
  amount: number,
  splits: SplitInput[] | undefined,
  activeMemberIds: string[]
): ProcessedSplit[] {
  if (!(amount > 0)) {
    throw new SplitValidationError('El monto debe ser un número mayor a cero');
  }

  if (type === 'equal') {
    const selectedMemberIds =
      Array.isArray(splits) && splits.length > 0
        ? splits.map((s) => String(s.memberId))
        : activeMemberIds.slice();

    if (selectedMemberIds.length === 0) {
      throw new SplitValidationError('Debes seleccionar al menos un participante para la división');
    }

    const shareAmount = round2(amount / selectedMemberIds.length);
    let currentSum = 0;
    return selectedMemberIds.map((mId, index) => {
      let splitAmt = shareAmount;
      if (index === selectedMemberIds.length - 1) {
        splitAmt = round2(amount - currentSum);
      } else {
        currentSum += splitAmt;
      }
      return { memberId: mId, amount: splitAmt };
    });
  }

  if (type === 'percentage') {
    if (!Array.isArray(splits) || splits.length === 0) {
      throw new SplitValidationError('Se requieren los porcentajes para cada miembro');
    }
    const totalPercentage = splits.reduce((sum, s) => sum + (parseFloat(String(s.percentage)) || 0), 0);
    if (Math.abs(totalPercentage - 100) > 0.1) {
      throw new SplitValidationError(`La suma de los porcentajes debe ser 100% (Suma actual: ${totalPercentage.toFixed(1)}%)`);
    }
    let currentSum = 0;
    return splits.map((s, idx) => {
      const pct = parseFloat(String(s.percentage)) || 0;
      let splitAmt = round2(amount * (pct / 100));
      if (idx === splits.length - 1) {
        splitAmt = round2(amount - currentSum);
      } else {
        currentSum += splitAmt;
      }
      return { memberId: String(s.memberId), amount: splitAmt, percentage: pct };
    });
  }

  if (type === 'shares') {
    if (!Array.isArray(splits) || splits.length === 0) {
      throw new SplitValidationError('Se requieren las partes/shares para cada miembro');
    }
    const totalShares = splits.reduce((sum, s) => sum + (parseFloat(String(s.shares)) || 0), 0);
    if (totalShares <= 0) {
      throw new SplitValidationError('La suma total de partes debe ser mayor a cero');
    }
    let currentSum = 0;
    return splits.map((s, idx) => {
      const sh = parseFloat(String(s.shares)) || 0;
      let splitAmt = round2(amount * (sh / totalShares));
      if (idx === splits.length - 1) {
        splitAmt = round2(amount - currentSum);
      } else {
        currentSum += splitAmt;
      }
      return { memberId: String(s.memberId), amount: splitAmt, shares: sh };
    });
  }

  if (type === 'exact') {
    if (!Array.isArray(splits) || splits.length === 0) {
      throw new SplitValidationError('Se requieren los montos exactos para cada miembro');
    }
    const totalExact = splits.reduce((sum, s) => sum + (parseFloat(String(s.amount)) || 0), 0);
    if (Math.abs(totalExact - amount) > 0.01) {
      throw new SplitValidationError(
        `La suma de montos exactos ($${totalExact.toFixed(2)}) debe ser igual al total ($${amount.toFixed(2)})`
      );
    }
    return splits.map((s) => ({
      memberId: String(s.memberId),
      amount: round2(parseFloat(String(s.amount)) || 0),
    }));
  }

  throw new SplitValidationError('Tipo de división no válido');
}

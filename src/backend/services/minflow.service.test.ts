import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simplifyDebts, NetBalanceInput } from './minflow.service';

const b = (memberId: string, netBalance: number): NetBalanceInput => ({
  memberId,
  memberName: memberId.toUpperCase(),
  netBalance,
});

test('dos participantes: un solo pago del deudor al acreedor', () => {
  const r = simplifyDebts([b('a', 100), b('b', -100)], 'COP');
  assert.equal(r.length, 1);
  assert.equal(r[0].fromMemberId, 'b');
  assert.equal(r[0].toMemberId, 'a');
  assert.equal(r[0].amount, 100);
  assert.equal(r[0].currency, 'COP');
});

test('tres participantes: dos deudores saldan a un acreedor', () => {
  const r = simplifyDebts([b('a', -50), b('b', -50), b('c', 100)], 'USD');
  assert.equal(r.length, 2);
  const total = r.reduce((s, x) => s + x.amount, 0);
  assert.equal(total, 100);
  assert.ok(r.every((x) => x.toMemberId === 'c'));
});

test('grupo balanceado: no genera liquidaciones', () => {
  const r = simplifyDebts([b('a', 0), b('b', 0)], 'COP');
  assert.equal(r.length, 0);
});

test('minimiza transacciones: empareja mayor deudor con mayor acreedor', () => {
  // a debe 70, b debe 30 ; c recibe 60, d recibe 40
  const r = simplifyDebts([b('a', -70), b('b', -30), b('c', 60), b('d', 40)], 'COP');
  const total = r.reduce((s, x) => s + x.amount, 0);
  assert.equal(Math.round(total * 100) / 100, 100);
  // El emparejamiento voraz produce como máximo (deudores + acreedores - 1) transacciones
  assert.ok(r.length <= 3);
  // Mayor deudor (a, 70) se empareja primero con mayor acreedor (c, 60)
  assert.equal(r[0].fromMemberId, 'a');
  assert.equal(r[0].toMemberId, 'c');
  assert.equal(r[0].amount, 60);
});

test('ignora residuos por redondeo menores a un centavo', () => {
  const r = simplifyDebts([b('a', 0.004), b('b', -0.004)], 'COP');
  assert.equal(r.length, 0);
});

test('conserva la suma total transferida = deuda total', () => {
  const r = simplifyDebts([b('a', -33.33), b('b', -33.33), b('c', -33.34), b('d', 100)], 'EUR');
  const total = Math.round(r.reduce((s, x) => s + x.amount, 0) * 100) / 100;
  assert.equal(total, 100);
});

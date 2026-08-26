import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeSplits, SplitValidationError } from './split.service';

const sum = (arr: { amount: number }[]) => Math.round(arr.reduce((s, x) => s + x.amount, 0) * 100) / 100;

test('equal: divide 100 entre 3 y el resto va al último (suma exacta)', () => {
  const r = computeSplits('equal', 100, undefined, ['a', 'b', 'c']);
  assert.deepEqual(r.map((x) => x.amount), [33.33, 33.33, 33.34]);
  assert.equal(sum(r), 100);
});

test('equal: usa activeMemberIds cuando no se envían splits', () => {
  const r = computeSplits('equal', 30, undefined, ['a', 'b', 'c']);
  assert.equal(r.length, 3);
  assert.deepEqual(r.map((x) => x.amount), [10, 10, 10]);
});

test('equal: respeta el subconjunto de miembros seleccionados', () => {
  const r = computeSplits('equal', 50, [{ memberId: 'a' }, { memberId: 'b' }], ['a', 'b', 'c']);
  assert.equal(r.length, 2);
  assert.equal(sum(r), 50);
});

test('equal: sin participantes lanza error', () => {
  assert.throws(() => computeSplits('equal', 100, [], []), SplitValidationError);
});

test('percentage: 30/70 sobre 100 suma exacta y guarda el porcentaje', () => {
  const r = computeSplits('percentage', 100, [
    { memberId: 'a', percentage: 30 },
    { memberId: 'b', percentage: 70 },
  ], []);
  assert.equal(sum(r), 100);
  assert.equal(r[0].percentage, 30);
  assert.equal(r[1].amount, 70);
});

test('percentage: si no suma 100 lanza error', () => {
  assert.throws(
    () => computeSplits('percentage', 100, [{ memberId: 'a', percentage: 40 }, { memberId: 'b', percentage: 40 }], []),
    SplitValidationError
  );
});

test('shares: reparte proporcional y el resto al último', () => {
  const r = computeSplits('shares', 100, [
    { memberId: 'a', shares: 1 },
    { memberId: 'b', shares: 1 },
    { memberId: 'c', shares: 1 },
  ], []);
  assert.equal(sum(r), 100);
  assert.deepEqual(r.map((x) => x.amount), [33.33, 33.33, 33.34]);
});

test('shares: total de partes cero lanza error', () => {
  assert.throws(
    () => computeSplits('shares', 100, [{ memberId: 'a', shares: 0 }], []),
    SplitValidationError
  );
});

test('exact: acepta montos que suman el total', () => {
  const r = computeSplits('exact', 100, [
    { memberId: 'a', amount: 60 },
    { memberId: 'b', amount: 40 },
  ], []);
  assert.equal(sum(r), 100);
});

test('exact: montos que no cuadran con el total lanzan error', () => {
  assert.throws(
    () => computeSplits('exact', 100, [{ memberId: 'a', amount: 60 }, { memberId: 'b', amount: 30 }], []),
    SplitValidationError
  );
});

test('monto no positivo lanza error', () => {
  assert.throws(() => computeSplits('equal', 0, undefined, ['a']), SplitValidationError);
  assert.throws(() => computeSplits('equal', -5, undefined, ['a']), SplitValidationError);
});

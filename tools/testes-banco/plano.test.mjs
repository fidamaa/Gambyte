// node --test tools/testes-banco/plano.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { decidir } from '../../supabase/functions/_stripe/plano.ts';

const DIA = 86_400_000, t0 = Date.UTC(2027, 0, 1), iso = ms => new Date(ms).toISOString();
const gratis = { premium: false, proximo_vencimento: null };
const mes = status => ({ status, inicio: t0, fim: t0 + 30 * DIA });
const pago = { premium: true, proximo_vencimento: iso(t0 + 30 * DIA) };

test('pagou: Pro até o fim do mês; evento repetido dá o mesmo', () => {
  const r = decidir(gratis, mes('active'), t0 + 1000);
  assert.equal(r.premium, true); assert.equal(r.proximo_vencimento, pago.proximo_vencimento);
  assert.equal(decidir(pago, mes('active'), t0 + 2000).proximo_vencimento, pago.proximo_vencimento);
});
test('primeiro pagamento não concluído não dá Pro', () => {
  for (const s of ['incomplete', 'incomplete_expired', 'unpaid', 'paused', 'canceled']) assert.deepEqual(decidir(gratis, mes(s), t0 + DIA), { premium: false });
});
test('renovação recusada não dá o mês: só 7 dias, mesmo com a data já avançada', () => {
  const r = decidir(pago, mes('past_due'), t0 + DIA);
  assert.equal(r.proximo_vencimento, iso(t0 + 7 * DIA));
  const depois = { premium: true, proximo_vencimento: r.proximo_vencimento };
  assert.deepEqual(decidir(depois, mes('past_due'), t0 + 8 * DIA), { premium: false });
  assert.deepEqual(decidir(depois, mes('canceled'), t0 + 20 * DIA), { premium: false });
  assert.equal(decidir(depois, mes('active'), t0 + 5 * DIA).proximo_vencimento, pago.proximo_vencimento);   // trocou o cartão
});
test('cancelou depois de pagar: fica até o fim do mês pago', () => {
  assert.deepEqual(decidir(pago, mes('canceled'), t0 + 5 * DIA), {});
  assert.deepEqual(decidir(pago, mes('canceled'), t0 + 30 * DIA), { premium: false });
});
test('data maior de outro caminho (desenvolvedor) nunca é encurtada', () => {
  const dev = { premium: true, proximo_vencimento: '9999-12-31T00:00:00.000Z' };
  assert.equal(decidir(dev, mes('active'), t0 + DIA).proximo_vencimento, dev.proximo_vencimento);
  assert.equal(decidir(dev, mes('past_due'), t0 + DIA).proximo_vencimento, dev.proximo_vencimento);
  assert.deepEqual(decidir(dev, mes('canceled'), t0 + 40 * DIA), {});
});

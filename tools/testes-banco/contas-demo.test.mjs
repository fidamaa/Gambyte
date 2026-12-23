// node --test tools/testes-banco/contas-demo.test.mjs
// Roda as funções de verdade com um Supabase de mentira na memória (Node 22.15+).
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const DEV = '00000000-0000-4000-8000-000000000001', COMUM = '00000000-0000-4000-8000-000000000003', PRO = '00000000-0000-4000-8000-000000000002';
let b;   // o banco
const novo = () => ({
  usuarios: { [DEV]: { id: DEV, email: 'dev@x.com', app_metadata: {} }, [COMUM]: { id: COMUM, email: 'comum@x.com', app_metadata: {}, last_sign_in_at: new Date().toISOString() },
    [PRO]: { id: PRO, email: 'pro@x.com', app_metadata: {} } },
  perfis: { [PRO]: { premium: true, proximo_vencimento: '2099-01-01' } }, demo: new Set(), senhas: {}, fotos: [], marcadores: new Set(), falha: null, stripe: 0,
});
globalThis.criarCliente = (_url, chave, op) => {
  const quem = op?.global?.headers?.Authorization?.replace('Bearer ', '');
  if (chave !== 'servico') return { auth: { getUser: async () => ({ data: { user: b.usuarios[quem] ? structuredClone(b.usuarios[quem]) : null } }) } };
  const linha = (t, id) => t === 'desenvolvedores' ? (id === DEV ? { uid: id } : null) : t === 'contas_demo' ? (b.demo.has(id) ? { uid: id } : null) : t === 'profiles' ? b.perfis[id] ?? {} : null;
  return {
    from: t => ({ select: () => ({ eq: (_c, id) => ({ maybeSingle: async () => ({ data: linha(t, id) }), single: async () => ({ data: linha(t, id) }) }) }),
      update: () => ({ eq: async () => ({ error: null }) }) }),
    rpc: async (f, a) => {
      if (b.falha) return { error: { message: b.falha } };
      if (f === 'demo_registrar') { b.demo.add(a.p_uid); b.perfis[a.p_uid] = { presente_ate: a.p_ate }; }
      if (f === 'demo_senha') b.senhas[a.p_uid] = a.p_senha;
      return { data: f === 'demo_lista' ? [...b.demo].map(id => ({ id, email: b.usuarios[id].email })) : null, error: null };
    },
    auth: { admin: {
      createUser: async u => { const id = crypto.randomUUID(); b.usuarios[id] = { id, ...u, last_sign_in_at: new Date().toISOString() }; b.senhas[id] = u.password; return { data: { user: { id } }, error: null }; },
      deleteUser: async id => { delete b.usuarios[id]; b.demo.delete(id); return { error: null }; },
      updateUserById: async (id, m) => { Object.assign(b.usuarios[id], m); return { error: null }; },
    } },
    storage: { getBucket: async () => ({ data: {} }), from: () => ({
      list: async (p, o) => ({ data: o.search ? (b.marcadores.has(`${p}/${o.search}`) ? [{ name: o.search }] : []) : b.fotos.filter(f => f.startsWith(p + '/')).map(f => ({ name: f.split('/')[1] })) }),
      remove: async l => { b.fotos = b.fotos.filter(f => !l.includes(f)); return { data: l }; },
      upload: async c => { if (b.marcadores.has(c)) return { error: { message: 'already exists' } }; b.marcadores.add(c); return {}; },
    }) },
  };
};
globalThis.Stripe = class { customers = { create: async () => { b.stripe++; return { id: 'cus' }; } }; checkout = { sessions: { create: async () => ({ url: 'https://pagar' }) } }; };
registerHooks({
  resolve: (e, c, seguir) => e.startsWith('npm:') ? { url: 'data:text/javascript,' + encodeURIComponent(e.startsWith('npm:stripe') ? 'export default globalThis.Stripe' : 'export const createClient = globalThis.criarCliente'), shortCircuit: true } : seguir(e, c),
});
const env = { SUPABASE_URL: 'u', SUPABASE_ANON_KEY: 'publica', SUPABASE_SERVICE_ROLE_KEY: 'servico', STRIPE_SECRET_KEY: 'x', STRIPE_PRICE_ID: 'p' };
let ultima; globalThis.Deno = { env: { get: k => env[k] }, serve: f => { ultima = f; } };
const F = {};
for (const f of ['contas-demo', 'apagar-conta', 'stripe-checkout', 'foto-gratis']) { await import(`../../supabase/functions/${f}/index.ts`); F[f] = ultima; }

async function chamar(f, quem, corpo = {}, origem = 'https://gambyte.com.br') {
  const r = await F[f](new Request('https://x', { method: 'POST', headers: { Origin: origem, 'x-forwarded-for': '203.0.113.9', ...(quem ? { Authorization: `Bearer ${quem}` } : {}) }, body: JSON.stringify(corpo) }));
  return { status: r.status, ...(await r.json()) };
}
const criar = async (nome = 'Clube de Petrópolis') => { const r = await chamar('contas-demo', DEV, { acao: 'criar', nome, dias: 30 }); return { ...r, id: [...b.demo].at(-1) }; };
test.beforeEach(() => { b = novo(); });

test('só o desenvolvedor: visitante, grátis, Pro e a própria demonstração são recusados em tudo', async () => {
  const { id } = await criar();
  for (const [quem, status] of [[null, 401], [COMUM, 403], [PRO, 403], [id, 403]])
    for (const corpo of [{ acao: 'listar' }, { acao: 'criar', nome: 'Eu', dias: 30 }, { acao: 'senha', id }, { acao: 'apagar', id }]) {
      const antes = JSON.stringify([b.usuarios, b.senhas]);
      assert.equal((await chamar('contas-demo', quem, corpo)).status, status);
      assert.equal(JSON.stringify([b.usuarios, b.senhas]), antes);
    }
  assert.equal((await chamar('contas-demo', DEV, { acao: 'listar' }, 'https://outro.com')).status, 403);
});
test('criar: já confirmada, marcada, com prazo, login do próprio domínio e senha forte', async () => {
  const r = await criar(), u = b.usuarios[r.id];
  assert.equal(r.status, 200);
  assert.match(r.email, /^clube-de-petropolis-[a-z2-9]{3}@demo\.gambyte\.com\.br$/);
  assert.match(r.senha, /^([a-hjkmnp-z2-9]{4}-){2}[a-hjkmnp-z2-9]{4}$/);
  assert.ok(u.email_confirm && u.app_metadata.demo === true && !('demo' in u.user_metadata));
  assert.ok(Math.abs(Date.parse(r.ate) - Date.now() - 30 * 864e5) < 5000);
  assert.ok(!JSON.stringify(await chamar('contas-demo', DEV, { acao: 'listar' })).includes(r.senha));
  assert.notEqual((await criar()).senha, r.senha);
});
test('nome e prazo tortos não criam nada; nome sem letra latina ainda funciona', async () => {
  for (const [nome, dias] of [['', 30], ['x', 30], ['a'.repeat(41), 30], ['Clube', 0], ['Clube', 1.5], ['Clube', 9999], ['Clube', null]])
    assert.equal((await chamar('contas-demo', DEV, { acao: 'criar', nome, dias })).status, 400);
  assert.equal(b.demo.size, 0);
  assert.match((await criar('Шахматы')).email, /^conta-/);
});
test('se a marca falhar, a conta não sobra', async () => {
  for (const [falha, status] of [['demo_limite', 409], ['caiu', 500]]) {
    b.falha = falha;
    assert.equal((await chamar('contas-demo', DEV, { acao: 'criar', nome: 'Clube', dias: 30 })).status, status);
    assert.equal(Object.keys(b.usuarios).length, 3);
  }
});
test('senha nova e apagar: só em conta de demonstração; apagar leva as fotos', async () => {
  const { id, senha } = await criar();
  const n = await chamar('contas-demo', DEV, { acao: 'senha', id });
  assert.ok(n.senha !== senha && b.senhas[id] === n.senha);
  for (const acao of ['senha', 'apagar']) for (const alvo of [COMUM, PRO, DEV, 'x', undefined])
    assert.equal((await chamar('contas-demo', DEV, { acao, id: alvo })).status, 404);
  b.fotos = [`${id}/a.jpg`, `${COMUM}/b.jpg`];
  assert.equal((await chamar('contas-demo', DEV, { acao: 'apagar', id })).ok, true);
  assert.deepEqual([b.fotos, b.usuarios[id], Object.keys(b.usuarios).length], [[`${COMUM}/b.jpg`], undefined, 3]);
});
test('a demonstração não se apaga nem assina; a conta comum continua podendo', async () => {
  const { id, email } = await criar();
  assert.equal((await chamar('apagar-conta', id, { confirmar: email })).status, 403);
  assert.equal((await chamar('stripe-checkout', id)).status, 403);
  assert.ok(b.usuarios[id] && b.stripe === 0);
  assert.equal((await chamar('stripe-checkout', COMUM)).url, 'https://pagar');
  b.fotos = [`${COMUM}/b.jpg`];
  assert.equal((await chamar('apagar-conta', COMUM, { confirmar: 'comum@x.com' })).ok, true);
  assert.ok(!b.usuarios[COMUM] && !b.fotos.length);
});
test('fotos: demonstração 20 por dia, Pro à vontade, grátis 1 por dia', async () => {
  const { id } = await criar();
  for (let i = 0; i < 20; i++) { assert.equal((await chamar('foto-gratis', id, { acao: 'conferir' })).ok, true); assert.equal((await chamar('foto-gratis', id, { acao: 'confirmar' })).ok, true); }
  assert.equal((await chamar('foto-gratis', id, { acao: 'conferir' })).motivo, 'demo');
  assert.equal(b.usuarios[id].app_metadata.demo, true);
  b.usuarios[id].app_metadata.demo_foto_dia = '2020-01-01';
  assert.equal((await chamar('foto-gratis', id, { acao: 'conferir' })).ok, true);
  for (let i = 0; i < 25; i++) assert.equal((await chamar('foto-gratis', PRO, { acao: 'confirmar' })).pro, true);
  assert.equal((await chamar('foto-gratis', COMUM, { acao: 'confirmar' })).gratis, true);
  assert.equal((await chamar('foto-gratis', COMUM, { acao: 'confirmar' })).motivo, 'usada');
  b.perfis[id].presente_ate = '2020-01-01'; b.marcadores.clear();
  assert.equal((await chamar('foto-gratis', id, { acao: 'confirmar' })).gratis, true);
});

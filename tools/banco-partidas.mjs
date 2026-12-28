#!/usr/bin/env node
/* ==============================================================
   Atualiza o Banco de partidas (/partidas).

   Uso (na raiz do projeto):   node tools/banco-partidas.mjs [--meses 6]

   Fonte: as transmissões de torneios do Lichess, um arquivo por mês em
   https://database.lichess.org/#broadcasts (domínio público, CC0).
   Baixa os meses que ainda faltam, guarda só partidas de xadrez normal,
   terminadas, entre pessoas (sem TCEC e outros torneios de motores), com
   20 lances ou mais e os dois jogadores com 2200+, e
   apaga os meses que saíram da janela (padrão: os 6 mais recentes).

   O mês em aberto (e o anterior, enquanto o arquivo dele não sai) vem da API
   pública de transmissões, https://lichess.org/api#tag/broadcasts, com as mesmas
   regras e só de rodadas encerradas. Ela só lista umas quatro semanas para trás:
   por isso cada rodada da rotina soma às partidas já guardadas. Quando o arquivo
   do mês sai, ele toma o lugar. Um torneio nunca fica com menos partidas do que
   tinha, e se a API falhar o mês fica como está.
   Regras da API: um pedido por vez, User-Agent com nome, esperar 1 minuto no 429.

   Gera, por mês:
     banco/AAAA-MM.json   índice: jogadores, eventos (e tipos: c clássico,
                          r rápido, b blitz, t por equipes; vazio = não dá para
                          saber), aberturas e uma linha curta por partida:
                          [brancas, pretas, resultado 0/1/2, ECO, AAAAMMDD,
                           elo brancas, elo pretas, evento, abertura, meios-lances]
     banco/AAAA-MM/N.txt  os lances, uma partida por linha, 500 por
                          arquivo (só é baixado ao abrir uma partida)
   e banco/meses.json, a lista dos meses com quantas partidas cada um tem
   (provisorio: veio da API, com o dia em "em").

   Roda toda semana (.github/workflows/banco-partidas.yml).
   ============================================================== */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'banco');
const URL_MES = m => `https://database.lichess.org/broadcast/lichess_db_broadcast_${m}.pgn.zst`;
const ELO_MIN = 2200, LANCES_MIN = 20, POR_ARQUIVO = 500;
const RES = { '1-0': 0, '0-1': 1, '1/2-1/2': 2 };

// O Lichess grava "zstd buscável": quadros zstd intercalados com quadros
// "puláveis" que o zstd do Node não aceita. Anda quadro a quadro e
// descomprime só os quadros zstd.
function descomprimir(buf) {
  const partes = [];
  let i = 0;
  while (i < buf.length) {
    const magia = buf.readUInt32LE(i);
    if ((magia & 0xFFFFFFF0) === 0x184D2A50) { i += 8 + buf.readUInt32LE(i + 4); continue; }
    if (magia !== 0xFD2FB528) throw new Error(`arquivo zstd estranho no byte ${i}`);
    const ini = i, fhd = buf[i + 4];
    i += 5 + ((fhd >> 5) & 1 ? 0 : 1) + [0, 1, 2, 4][fhd & 3] + [(fhd >> 5) & 1, 2, 4, 8][fhd >> 6];
    for (;;) {
      const h = buf[i] | (buf[i + 1] << 8) | (buf[i + 2] << 16);
      i += 3 + (((h >> 1) & 3) === 1 ? 1 : h >>> 3);
      if (h & 1) break;
    }
    if ((fhd >> 2) & 1) i += 4;
    partes.push(zlib.zstdDecompressSync(buf.subarray(ini, i)));
  }
  return Buffer.concat(partes).toString('utf8');
}

// Uma partida do PGN → { cab, lances[] }; null se não serve para o banco.
export function lerPartida(txt) {
  const cab = {};
  for (const m of txt.matchAll(/^\[(\w+) "((?:[^"\\]|\\.)*)"\]/gm)) cab[m[1]] = m[2].replace(/\\(.)/g, '$1');
  if ((cab.Variant || 'Standard') !== 'Standard' || cab.SetUp === '1' || !(cab.Result in RES)) return null;
  if (Math.min(+cab.WhiteElo || 0, +cab.BlackElo || 0) < ELO_MIN) return null;
  if (/\b(TCEC|CCC)\b|computer chess/i.test(`${cab.BroadcastName} ${cab.Event}`)) return null; // motores, não gente
  let corpo = txt.slice(txt.search(/\n\s*\n/) + 1).replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  while (/\([^()]*\)/.test(corpo)) corpo = corpo.replace(/\([^()]*\)/g, ' ');
  const lances = corpo.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/[?!]+/g, '')
    .split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  if (lances.length < LANCES_MIN || lances.some(t => !/^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?|O-O(-O)?)[+#]?$/.test(t))) return null;
  // relógio depois do primeiro lance de cada lado, em minutos: quase o tempo inicial
  const rel = [...txt.matchAll(/\[%clk (\d+):(\d+):(\d+)/g)].slice(0, 2).map(m => +m[1] * 60 + +m[2] + m[3] / 60);
  return { cab, lances, rel: Math.max(0, ...rel) };
}

// Ritmo pelo TimeControl (ou, sem ele, pelo relógio dos lances) e pelo nome do torneio:
// c, r, b ou '' (sem dado, ou os dois discordam).
// Faixas da FIDE, contando 60 lances: até 10 min é blitz, menos de 60 é rápido.
export function ritmoDe(tc = '', nome = '', rel = 0) {
  let base = 0, inc = 0;
  const n = tc.trim().match(/^(\d+)(?:\+(\d+))?$/);
  if (n) { base = +n[1] >= 180 ? n[1] / 60 : +n[1]; inc = +n[2] || 0; }   // "5400+30" em segundos, "90+30" em minutos
  else {
    base = +(tc.match(/(\d+)\s*(?:m(?![a-z])|min|')/i) || tc.match(/G\W*(\d+)/) || [])[1] || 0;
    inc = +(tc.match(/(\d+)\s*(?:s(?![a-z])|sec|")/i) || [])[1] || 0;
  }
  const total = base + inc;
  const peloRel = rel >= 60 ? 'c' : rel > 9 && rel <= 30 ? 'r' : rel > 1 && rel < 3.6 ? 'b' : '';   // entre as faixas, o acréscimo decide e ele não é dito
  const peloTempo = !base ? peloRel : total <= 10 ? 'b' : total < 60 ? 'r' : 'c';
  const bl = /blitz|bullet|rel[aá]mpago|b[lł]yskaw/i.test(nome), ra = /r[aáà]pid|schnell|szybki/i.test(nome);
  const peloNome = bl === ra ? '' : bl ? 'b' : 'r';
  return peloNome && peloTempo && peloNome !== peloTempo ? '' : peloTempo || peloNome;
}

const lerPgn = pgn => pgn.split(/\n\n+(?=\[Event )/).map(lerPartida).filter(Boolean)
  .map(p => ({ ...p, rit: ritmoDe(p.cab.TimeControl, `${p.cab.BroadcastName} ${p.cab.Event}`, p.rel), eq: !!(p.cab.WhiteTeam && p.cab.BlackTeam) }));
const chaveDe = p => `${p.cab.White || '?'}|${p.cab.Black || '?'}|${p.lances.join(' ')}`;
const nomeEv = p => p.cab.BroadcastName || p.cab.Event || '';
const data = p => +(p.cab.Date || '').replace(/\D/g, '').padEnd(8, '0').slice(0, 8) || 0;
const contar = ps => { const m = new Map(); for (const p of ps) m.set(nomeEv(p), (m.get(nomeEv(p)) || 0) + 1); return m; };
const semRepetir = (ps, vistas = new Set()) => ps.filter(p => { const k = chaveDe(p); return !vistas.has(k) && vistas.add(k); });

// Junta o que já havia com o que chegou: cada torneio que chegou inteiro toma o lugar do antigo; o resto fica.
export function juntar(velhas, novas, deOutroMes) {
  novas = semRepetir(novas, new Set(deOutroMes));
  const nv = contar(velhas), nn = contar(novas), usaNova = e => (nn.get(e) || 0) >= (nv.get(e) || 0);
  return semRepetir([...novas.filter(p => usaNova(nomeEv(p))), ...velhas.filter(p => !usaNova(nomeEv(p)) || !nn.has(nomeEv(p)))]);
}

function montarMes(partidas, provisorio) {
  const txt = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  partidas.sort((a, b) => data(b) - data(a) || (provisorio
    ? txt(nomeEv(a), nomeEv(b)) || txt(chaveDe(a), chaveDe(b))   // sempre na mesma ordem, para não gravar à toa
    : (a.cab.Event || '').localeCompare(b.cab.Event || '')));

  const dic = () => { const lista = [], pos = new Map(); return { lista, de: t => { if (!pos.has(t)) { pos.set(t, lista.length); lista.push(t); } return pos.get(t); } }; };
  const jog = dic(), ev = dic(), ab = dic();
  const linhas = partidas.map(p => { const { cab, lances } = p; return [
    jog.de(cab.White || '?'), jog.de(cab.Black || '?'), RES[cab.Result], cab.ECO || '',
    data(p), +cab.WhiteElo, +cab.BlackElo, ev.de(nomeEv(p)),
    ab.de((cab.Opening || '').split(':')[0]), lances.length,
  ]; });
  // tipo do torneio: só quando vale para quase todas as partidas dele
  const c = ev.lista.map(() => ({ n: 0, c: 0, r: 0, b: 0, t: 0 }));
  partidas.forEach((p, i) => { const x = c[linhas[i][7]]; x.n++; if (p.rit) x[p.rit]++; if (p.eq) x.t++; });
  const tipos = c.map(x => ['c', 'r', 'b', 't'].filter(k => x[k] >= x.n * .8).join(''));
  return { indice: { jogadores: jog.lista, eventos: ev.lista, tipos, aberturas: ab.lista, p: linhas }, lances: partidas.map(p => p.lances.join(' ')) };
}

// O mês como está no banco, de volta ao formato de lerPgn; [] se ainda não existe.
function lerMes(mes) {
  const arq = path.join(OUT, `${mes}.json`);
  if (!fs.existsSync(arq)) return [];
  const j = JSON.parse(fs.readFileSync(arq, 'utf8')), lances = [];
  for (let i = 0; i * POR_ARQUIVO < j.p.length; i++) lances.push(...fs.readFileSync(path.join(OUT, mes, `${i}.txt`), 'utf8').trimEnd().split(/\r?\n/));
  assert.equal(lances.length, j.p.length, `${mes}: índice e lances não batem`);
  const res = Object.keys(RES);
  return j.p.map(([b, p, r, eco, d, eb, ep, e, a], i) => { const t = j.tipos?.[e] || ''; return {
    cab: { White: j.jogadores[b], Black: j.jogadores[p], Result: res[r], ECO: eco, Date: String(d), WhiteElo: eb, BlackElo: ep, BroadcastName: j.eventos[e], Opening: j.aberturas[a] },
    lances: lances[i].split(' '), rit: t.replace('t', ''), eq: t.includes('t') }; });
}

function gravarMes(mes, { indice, lances }) {
  const pasta = path.join(OUT, mes);
  fs.rmSync(pasta, { recursive: true, force: true });
  fs.mkdirSync(pasta, { recursive: true });
  for (let i = 0; i * POR_ARQUIVO < lances.length; i++)
    fs.writeFileSync(path.join(pasta, `${i}.txt`), lances.slice(i * POR_ARQUIVO, (i + 1) * POR_ARQUIVO).join('\n') + '\n');
  fs.writeFileSync(path.join(OUT, `${mes}.json`), JSON.stringify(indice));
}

// ── API de transmissões ─────────────────────────────────────────
// O Lichess monta cada arquivo na hora (até 80 s): os torneios mais fortes vêm primeiro e, passado o teto, o resto fica para a semana seguinte.
const TETO_MIN = 40;
const API = 'https://lichess.org/api/broadcast', espera = ms => new Promise(r => setTimeout(r, ms));
async function pedir(url) {   // null = não existe (mais); erro de verdade interrompe
  for (let k = 0; ; k++) {
    await espera(k ? 65000 : 700);
    let r = null, erro;
    try {
      r = await fetch(url, { headers: { 'User-Agent': 'banco-de-partidas-xadrez/1.0' }, signal: AbortSignal.timeout(90000) });
      if (r.ok) return await r.text();
      erro = r.status;
    } catch (e) { erro = e.message; }
    if (r && r.status !== 429 && r.status < 500) return null;
    if (k === 2) throw new Error(`${url}: ${erro}`);
  }
}
// Partidas das rodadas encerradas de cada mês em aberto. `pronto(nome, fim)`: este torneio já está no banco?
async function daApi(meses, pronto) {
  const tours = new Map(), falta = new Set(), inicio = Date.parse(`${[...meses].sort()[0]}-01`), prazo = Date.now() + TETO_MIN * 60000;
  const poe = x => { if (x.tour.dates && Math.max(...x.tour.dates) < inicio) return; if (x.rounds) tours.set(x.tour.id, x); else falta.add(x.tour.id); };
  for (let p = 1; p <= 20; p++) {   // acaba antes: "resource too old"
    const t = await pedir(`${API}/top?page=${p}`);
    if (!t) { if (p === 1) throw new Error('a lista de transmissões não respondeu'); break; }
    const j = JSON.parse(t);
    [...(j.active || []), ...j.past.currentPageResults].forEach(poe);
    if (!j.past.nextPage) break;
  }
  const oficiais = await pedir(`${API}?nb=100`);   // traz as ligas longas, com meses entre as rodadas
  if (!oficiais) throw new Error('a lista de transmissões oficiais não respondeu');
  oficiais.trim().split('\n').map(l => JSON.parse(l)).forEach(poe);
  const grupos = new Set();
  for (const id of [...tours.keys(), ...falta]) {   // as outras seções do mesmo torneio
    let x = tours.get(id);
    if (!x || (x.group && !grupos.has(x.group.id || x.group.name || x.group))) {
      const t = await pedir(`${API}/${id}`);
      if (!t) continue;
      tours.set(id, x = JSON.parse(t));
    }
    if (!x.group?.tours || grupos.has(x.group.id)) continue;
    grupos.add(x.group.id);
    for (const g of x.group.tours) if (!tours.has(g.id)) falta.add(g.id);
  }
  for (const id of falta) if (!tours.has(id)) { const t = await pedir(`${API}/${id}`); if (t) tours.set(id, JSON.parse(t)); }
  console.log(`API: ${tours.size} transmissões na lista`);
  const saida = new Map(meses.map(m => [m, []]));
  let pedidos = 0;
  let ficam = 0;
  for (const { tour, rounds } of [...tours.values()].sort((a, b) => (b.tour.tier || 0) - (a.tour.tier || 0))) {
    const mesDe = new Map();
    let fim = 0;
    for (const r of rounds) {
      const q = r.finished && (r.startsAt || r.finishedAt), m = q && new Date(q).toISOString().slice(0, 7);
      if (saida.has(m)) { mesDe.set(r.id, m); fim = Math.max(fim, r.finishedAt || q); }
    }
    if (!mesDe.size || pronto(tour.name, fim)) continue;
    if (Date.now() > prazo) { ficam++; continue; }
    pedidos++;
    const t0 = Date.now(), pgn = await pedir(`${API}/${tour.id}.pgn?comments=false`), lidas = pgn ? lerPgn(pgn) : [];
    console.log(`  ${pedidos}. ${tour.name}: ${lidas.length} partidas em ${Math.round((Date.now() - t0) / 1000)} s`);
    for (const p of lidas) { const m = mesDe.get((p.cab.BroadcastURL || '').split('/').pop()); if (m) saida.get(m).push(p); }
  }
  console.log(`API: ${tours.size} transmissões, ${pedidos} baixadas${ficam ? `, ${ficam} ficam para a próxima vez` : ''}`);
  return saida;
}

const mesAntes = (m, n = 1) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 - n, 1)); return d.toISOString().slice(0, 7); };

async function main() {
  const i = process.argv.indexOf('--meses');
  const janela = i > 0 ? Math.max(1, +process.argv[i + 1] || 6) : 6;
  fs.mkdirSync(OUT, { recursive: true });

  // Mês mais novo já publicado: o anterior ao atual, ou o de antes.
  let ultimo = mesAntes(new Date().toISOString().slice(0, 7));
  if (!(await fetch(URL_MES(ultimo), { method: 'HEAD' })).ok) ultimo = mesAntes(ultimo);
  const queremos = Array.from({ length: janela }, (_, k) => mesAntes(ultimo, k));

  const arqMeses = path.join(OUT, 'meses.json');
  const atual = fs.existsSync(arqMeses) ? JSON.parse(fs.readFileSync(arqMeses, 'utf8')) : { meses: [] };
  const temos = new Map(atual.meses.map(m => [m.mes, m]));
  const hoje = new Date().toISOString().slice(0, 10);
  let mudou = false;
  const guardar = (mes, partidas, extra) => {
    const velho = temos.get(mes), dados = montarMes(partidas, !!extra), n = dados.lances.length;
    if (!n || n < (velho?.n || 0)) { console.log(`${mes}: viriam ${n} partidas, havia ${velho?.n || 0}; fica como está`); return; }
    const arq = path.join(OUT, `${mes}.json`);
    if (extra && velho && fs.readFileSync(arq, 'utf8') === JSON.stringify(dados.indice)) { console.log(`${mes}: nada novo (${n})`); return; }
    gravarMes(mes, dados);
    temos.set(mes, { mes, n, ...extra });
    mudou = true;
    console.log(`${mes}: ${velho?.n || 0} → ${n} partidas${extra ? ' (provisório)' : ''}`);
  };

  for (const mes of queremos) {
    const arq = path.join(OUT, `${mes}.json`), m = temos.get(mes);
    if (m && !m.provisorio && fs.existsSync(arq) && JSON.parse(fs.readFileSync(arq, 'utf8')).tipos) { console.log(`${mes}: já está no banco`); continue; }
    try {
      const r = await fetch(URL_MES(mes));
      if (!r.ok) { console.log(`${mes}: não achei (${r.status}), pulando`); continue; }
      guardar(mes, juntar(lerMes(mes), lerPgn(descomprimir(Buffer.from(await r.arrayBuffer())))));
    } catch (e) { console.log(`::warning::${mes}: o arquivo do mês falhou (${e.message}); fica como está`); }
  }

  // Meses ainda sem arquivo: do seguinte ao último publicado até o atual
  const abertos = [];
  for (let m = hoje.slice(0, 7); m > ultimo; m = mesAntes(m)) abertos.push(m);
  try {
    const velhas = new Map(abertos.map(m => [m, lerMes(m)]));
    const nomes = new Map(abertos.map(m => [m, contar(velhas.get(m))]));
    // encerrado mais de 2 dias antes da última atualização e já no banco: não pede de novo
    const pronto = (nome, fim) => abertos.some(m => temos.get(m)?.em && nomes.get(m).has(nome) && fim < Date.parse(temos.get(m).em) - 2 * 864e5);
    const novas = await daApi(abertos, pronto);
    const fechadas = queremos.filter(m => temos.has(m)).flatMap(m => lerMes(m).map(chaveDe));
    for (const m of abertos.reverse()) {
      const outras = [...fechadas, ...abertos.filter(x => x < m).flatMap(x => lerMes(x).map(chaveDe))];
      const juntas = juntar(velhas.get(m), novas.get(m), outras);
      if (juntas.length) guardar(m, juntas, { provisorio: true, em: hoje });
    }
  } catch (e) { console.log(`::warning::A API de transmissões falhou (${e.message}); o mês em aberto fica como está`); }

  for (const mes of temos.keys()) {
    if (mes >= queremos.at(-1)) continue;
    fs.rmSync(path.join(OUT, mes), { recursive: true, force: true });
    fs.rmSync(path.join(OUT, `${mes}.json`), { force: true });
    temos.delete(mes);
    mudou = true;
    console.log(`${mes}: saiu da janela, apagado`);
  }
  const meses = [...temos.values()].sort((a, b) => b.mes.localeCompare(a.mes));
  if (mudou) fs.writeFileSync(arqMeses, JSON.stringify({ atualizado: hoje, porArquivo: POR_ARQUIVO, meses }));
  console.log(`Banco: ${meses.reduce((s, m) => s + m.n, 0)} partidas em ${meses.length} meses.`);
}

// Autoteste do leitor de PGN: roda sempre, antes de baixar qualquer coisa.
{
  const ok = lerPartida('[Event "T"]\n[White "A"]\n[Black "B"]\n[Result "1-0"]\n[WhiteElo "2500"]\n[BlackElo "2300"]\n\n' +
    '1. e4 { [%clk 1:00:00] } 1... e5 2. Nf3 (2. f4 exf4) 2... Nc6?! 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. c4+ 1-0');
  assert.equal(ok.lances.length, 21);
  assert.deepEqual(ok.lances.slice(0, 4), ['e4', 'e5', 'Nf3', 'Nc6']);
  assert.equal(ok.lances.at(-1), 'c4+');
  assert.equal(lerPartida('[Result "1-0"]\n[WhiteElo "1800"]\n[BlackElo "2300"]\n\n1. e4 1-0'), null);
  assert.equal(lerPartida('[BroadcastName "TCEC Cup 17"]\n[Result "1-0"]\n[WhiteElo "3600"]\n[BlackElo "3600"]\n\n' + '1. e4 e5 '.repeat(11) + '1-0'), null);
  for (const [tc, nome, r] of [['90+30', '', 'c'], ['5400+30', '', 'c'], ['15+10', '', 'r'], ['180+2', '', 'b'], ['3+2', 'X Blitz', 'b'], ['', 'X | Rapid', 'r'], ['', 'X', ''],
    ['90 min + 30 sec / move', '', 'c'], ['G/90;+30', '', 'c'], ['90+30', 'X Blitz', ''], ['15+10', 'Rapid & Blitz', 'r'], ['40 moves in 90 minutes, plus 30 minutes', '', 'c']]) assert.equal(ritmoDe(tc, nome), r, `${tc} ${nome}`);
  assert.equal(ritmoDe('', 'X', 90.5) + ritmoDe('-', 'X', 15.1) + ritmoDe('', 'X', 3) + ritmoDe('', 'X', 5) + ritmoDe('', 'X Blitz', 90), 'crb');
  assert.equal(Math.round(ok.rel), 60);
  const j = (ev, w, l = 'e4 e5') => ({ cab: { White: w, Black: 'B', BroadcastName: ev }, lances: l.split(' ') }), nomes = ps => ps.map(p => p.cab.BroadcastName + p.cab.White).sort().join();
  const velhas = [j('X', '1'), j('X', '2'), j('Y', '9')];
  assert.equal(nomes(juntar(velhas, velhas)), 'X1,X2,Y9');                                  // repetir não duplica
  assert.equal(nomes(juntar(velhas, [j('X', '1')])), 'X1,X2,Y9');                           // veio menor: fica o que havia
  assert.equal(nomes(juntar(velhas, [j('X', '1', 'd4 d5'), j('X', '2'), j('X', '3')])), 'X1,X2,X3,Y9'); // lance corrigido não vira outra partida
  assert.equal(nomes(juntar([], [j('X', '1'), j('X', '2')], [chaveDe(j('X', '1'))])), 'X2'); // já está em outro mês
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

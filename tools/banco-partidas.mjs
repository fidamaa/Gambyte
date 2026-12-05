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

   Gera, por mês:
     banco/AAAA-MM.json   índice: jogadores, eventos, aberturas e uma linha
                          curta por partida (é o que a página filtra):
                          [brancas, pretas, resultado 0/1/2, ECO, AAAAMMDD,
                           elo brancas, elo pretas, evento, abertura, meios-lances]
     banco/AAAA-MM/N.txt  os lances, uma partida por linha, 500 por
                          arquivo (só é baixado ao abrir uma partida)
   e banco/meses.json, a lista dos meses com quantas partidas cada um tem.

   O Lichess publica o arquivo de um mês nos primeiros dias do mês
   seguinte: rodar uma vez por mês basta.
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
  return { cab, lances };
}

function montarMes(pgn) {
  const vistas = new Set(), partidas = [];
  for (const txt of pgn.split(/\n\n(?=\[Event )/)) {
    const p = lerPartida(txt);
    if (!p) continue;
    const chave = `${p.cab.White}|${p.cab.Black}|${p.lances.join(' ')}`;
    if (vistas.has(chave)) continue; // o mesmo jogo transmitido duas vezes
    vistas.add(chave);
    partidas.push(p);
  }
  const data = p => +(p.cab.Date || '').replace(/\D/g, '').padEnd(8, '0').slice(0, 8) || 0;
  partidas.sort((a, b) => data(b) - data(a) || (a.cab.Event || '').localeCompare(b.cab.Event || ''));

  const dic = () => { const lista = [], pos = new Map(); return { lista, de: t => { if (!pos.has(t)) { pos.set(t, lista.length); lista.push(t); } return pos.get(t); } }; };
  const jog = dic(), ev = dic(), ab = dic();
  const linhas = partidas.map(({ cab, lances }) => [
    jog.de(cab.White || '?'), jog.de(cab.Black || '?'), RES[cab.Result], cab.ECO || '',
    data({ cab }), +cab.WhiteElo, +cab.BlackElo, ev.de(cab.BroadcastName || cab.Event || ''),
    ab.de((cab.Opening || '').split(':')[0]), lances.length,
  ]);
  return { indice: { jogadores: jog.lista, eventos: ev.lista, aberturas: ab.lista, p: linhas }, lances: partidas.map(p => p.lances.join(' ')) };
}

function gravarMes(mes, { indice, lances }) {
  const pasta = path.join(OUT, mes);
  fs.rmSync(pasta, { recursive: true, force: true });
  fs.mkdirSync(pasta, { recursive: true });
  for (let i = 0; i * POR_ARQUIVO < lances.length; i++)
    fs.writeFileSync(path.join(pasta, `${i}.txt`), lances.slice(i * POR_ARQUIVO, (i + 1) * POR_ARQUIVO).join('\n') + '\n');
  fs.writeFileSync(path.join(OUT, `${mes}.json`), JSON.stringify(indice));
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
  const antes = fs.existsSync(arqMeses) ? JSON.parse(fs.readFileSync(arqMeses, 'utf8')).meses : [];
  const temos = new Map(antes.map(m => [m.mes, m.n]));

  for (const mes of queremos) {
    if (temos.has(mes) && fs.existsSync(path.join(OUT, `${mes}.json`))) { console.log(`${mes}: já está no banco`); continue; }
    process.stdout.write(`${mes}: baixando… `);
    const r = await fetch(URL_MES(mes));
    if (!r.ok) { console.log(`não achei (${r.status}), pulando`); continue; }
    const pgn = descomprimir(Buffer.from(await r.arrayBuffer()));
    const mesDados = montarMes(pgn);
    gravarMes(mes, mesDados);
    temos.set(mes, mesDados.lances.length);
    console.log(`${mesDados.lances.length} partidas`);
  }
  for (const mes of temos.keys()) {
    if (queremos.includes(mes)) continue;
    fs.rmSync(path.join(OUT, mes), { recursive: true, force: true });
    fs.rmSync(path.join(OUT, `${mes}.json`), { force: true });
    temos.delete(mes);
    console.log(`${mes}: saiu da janela, apagado`);
  }
  const meses = [...temos].map(([mes, n]) => ({ mes, n })).sort((a, b) => b.mes.localeCompare(a.mes));
  fs.writeFileSync(arqMeses, JSON.stringify({ atualizado: new Date().toISOString().slice(0, 10), porArquivo: POR_ARQUIVO, meses }));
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
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();

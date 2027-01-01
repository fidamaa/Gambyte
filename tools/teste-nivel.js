// Teste do rating estimado (rating-model.js) e da leitura no DNA. Rodar: node tools/teste-nivel.js
const fs = require('fs'), path = require('path'), assert = require('assert');
global.document = { getElementById: () => null };
global.localStorage = { getItem: () => null, setItem() {} };
global.location = { search: '', hostname: 'x' };
const le = (f, n) => eval(fs.readFileSync(path.join(__dirname, '..', 'js/modules', f), 'utf8') + ';' + n);
global.RatingModel = le('rating-model.js', 'RatingModel');
const PlayerDNA = le('player-dna.js', 'PlayerDNA');
const L = (accuracy, equilibrio) => ({ accuracy, equilibrio, lances: 60 });
const est = (a, b, eq, ctx) => RatingModel.estimarPartida(L(a, eq), L(b, eq), ctx || {});

// Final empatado e arrastado: o tamanho não aumenta o nível
assert.deepStrictEqual(est(87, 89, 169), est(87, 89, 70));
// Longa ainda com peças no tabuleiro: conta inteira
const P = (accuracy, equilibrio) => Object.assign(L(accuracy, equilibrio), { equilibrioPecas: equilibrio });
assert(RatingModel.estimarPartida(P(87, 98), P(89, 98), {}).white > est(87, 89, 98).white);
// Precisão alta (GMs): partida longa continua valendo inteira
assert(est(92.2, 99.4, 98).white > est(92.2, 99.4, 70).white);
// Só o rating do bot é conhecido: os dois lados ficam perto um do outro
const bot = est(87.2, 89, 169, { BlackElo: '1600' });
assert(Math.abs(bot.white - bot.black) <= 100 && bot.white <= 2200, JSON.stringify(bot));   // o dono: "talvez 2100-2200, mas não 2600"
// Bot muito forte não dá nível a quem jogou mal contra ele (60% contra o 3200 dava 2725)
assert(est(60, 99, 25, { BlackElo: '3200' }).white < 1300);
// Com o próprio rating no PGN, o do adversário não muda nada
assert.strictEqual(est(85, 80, 40, { WhiteElo: '1500', BlackElo: '1300' }).white, est(85, 80, 40, { WhiteElo: '1500' }).white);
// Com rating: partida comum fica perto do rating de cada um, do iniciante ao GM
const C = (accuracy, equilibrio) => ({ accuracy, equilibrio, equilibrioPecas: equilibrio, lances: 30 });
const dois = (a, b, eq, r) => RatingModel.estimarPartida(C(a, eq), C(b, eq), { WhiteElo: String(r), BlackElo: String(r) }).white;
assert(Math.abs(dois(69, 69, 36, 600) - 600) <= 150 && Math.abs(dois(86, 86, 50, 2700) - 2700) <= 200, dois(69, 69, 36, 600) + ' ' + dois(86, 86, 50, 2700));
// Jogar melhor nunca diminui, e a partida ótima de um 1000 continua acima de 2000
for (const r of [400, 1000, 1800, 2700]) for (let a = 41; a <= 100; a++) assert(dois(a, 60, 40, r) >= dois(a - 1, 60, 40, r), r + ' ' + a);
assert(dois(98.4, 75, 45, 1000) > 2000);
// Partida boa pesa os lances, só para cima (a do dono de 28/12/2026: 87,6 x 86,9 entre 1465 e 1466); a pessoa (DNA) fica na conta de antes
const v = (a, b, x) => RatingModel.estimarPartida({ accuracy: a, lances: 38, equilibrio: 47, equilibrioPecas: 47 }, { accuracy: b, lances: 39, equilibrio: 47, equilibrioPecas: 47 }, Object.assign({ WhiteElo: '1465', BlackElo: '1466' }, x));
assert(v(87.6, 86.9).white >= 1800 && v(87.6, 86.9).white <= 1900, JSON.stringify(v(87.6, 86.9)));
assert(v(87.6, 86.9, { pessoa: true }).white <= 1650);
for (const a of [55, 65, 75, 78]) assert.strictEqual(v(a, 70).white, v(a, 70, { pessoa: true }).white);
// Vencer cedo não é jogo fraco (a do dono contra um 1484: 77,3 x 70,5, decidida no lance 11); perder cedo, a pessoa (DNA) e a mini continuam iguais
const cedo = (x, n = 32) => RatingModel.estimarPartida({ accuracy: 77.3, lances: n, equilibrio: 21, equilibrioPecas: 21 }, { accuracy: 70.5, lances: n, equilibrio: 21, equilibrioPecas: 21 }, Object.assign({ WhiteElo: '1478', BlackElo: '1484' }, x));
assert(cedo({ Result: '1-0' }).white >= 1450 && cedo({ Result: '1-0' }).white <= 1500 && cedo({ Result: '1-0' }).black === cedo().black);
assert(cedo({ Result: '0-1' }).white === cedo().white && cedo({ Result: '0-1' }).black === cedo().black);
assert.strictEqual(cedo({ Result: '1-0', pessoa: true }).white, cedo({ pessoa: true }).white);
assert.strictEqual(cedo({ Result: '1-0' }, 12).white, cedo({}, 12).white);
// Poucos lances dizem pouco: 3 com 100% não viram 2500; a partir de 20 nada muda
const curta = (n, x) => RatingModel.estimarPartida({ accuracy: 100, lances: n, equilibrio: 45, equilibrioPecas: 45 }, { accuracy: 60, lances: n, equilibrio: 45, equilibrioPecas: 45 }, Object.assign({ Result: '1-0' }, x)).white;
assert(curta(3) <= 1450 && curta(3, { WhiteElo: '1000', BlackElo: '1000' }) <= 1250 && curta(20) >= 2500);
for (let n = 2; n <= 20; n++) assert(curta(n) >= curta(n - 1));
// Partida decidida cedo: acertar com o jogo ganho não infla (a do dono contra o bot de 1600: 97,3 x 91,4, decidida no lance 9, dava 2400 x 1950)
const ganha = (eq, x) => RatingModel.estimarPartida({ accuracy: 97.3, lances: 46, equilibrio: eq, equilibrioPecas: eq }, { accuracy: 91.4, lances: 46, equilibrio: eq, equilibrioPecas: eq }, Object.assign({ BlackElo: '1600', Result: '1-0' }, x));
assert(ganha(17).white >= 1800 && ganha(17).white <= 1950 && ganha(17).black <= 1800, JSON.stringify(ganha(17)));
assert(ganha(45).white >= 2400);
for (let e = 1; e <= 60; e++) assert(ganha(e).white >= ganha(e - 1).white, 'disputa ' + e);
// Ratings muito distantes: a referência não tem essas partidas, vale a conta de antes (2850 x 1000 com 92%)
assert(est(92, 70, 25, { WhiteElo: '2850', BlackElo: '1000' }).white < 2500);
// DNA: partida longa já guardada é refeita na leitura, sem mexer no que está guardado
const lado = (nome, acc, eq, nivel, elo) => ({ nome, elo, acc, eq, nivel, lances: 60, est: { forc: 0.3 } });
const item = eq => ({ id: 1, nv: 3, res: '1/2-1/2', inicio: ['e4'], w: lado('Ana', 87.2, eq, 3050, 0), b: lado('Bot', 89, eq, 2450, 1600) });
const longa = item(169), copia = JSON.stringify(longa);
assert(PlayerDNA.partidasDe(['Ana'], [longa])[0].eu.nivel < 2100);
assert.strictEqual(JSON.stringify(longa), copia);
assert(PlayerDNA.partidasDe(['Ana'], [item(50)])[0].eu.nivel < 2100);   // as curtas também: todas na mesma escala
// DNA, nível geral: só valem as partidas com o rating do adversário; o bot fica de fora quando há 3 com gente
const jogo = (nivel, elo, bot) => ({ eu: { nivel, lances: 30 }, adv: { elo, nivel }, pontos: 0.5, bot });
const gente = [1050, 1080, 1100].map(r => jogo(r, r)), semElo = Array(10).fill(jogo(1700, 0)), bots = Array(5).fill(jogo(1900, 1800, true));
assert.strictEqual(PlayerDNA.rating([...gente, ...semElo, ...bots]).valor, PlayerDNA.rating(gente).valor);
assert.strictEqual(PlayerDNA.paraNivel([...bots, ...semElo, gente[0]]).length, 6);
const mini3 = { ...jogo(2600, 1100), eu: { nivel: 2600, lances: 3 }, pontos: 1 };   // 3 lances e o outro desistiu: não conta
assert.strictEqual(PlayerDNA.rating([...gente, mini3, mini3]).valor, PlayerDNA.rating(gente).valor);
assert.strictEqual(PlayerDNA.paraNivel([mini3]).length, 1);
const chute = PlayerDNA.rating(semElo);
assert(chute.palpite && chute.max - chute.min >= 1200 && !PlayerDNA.rating(gente).palpite);
console.log('ok');

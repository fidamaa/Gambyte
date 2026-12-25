"""Escolhe os puzzles do Gambyte na base aberta de puzzles do Lichess
(database.lichess.org, domínio público). Posições de partidas reais, com
rating de dificuldade medido pelo Lichess.

Dois conjuntos:
1. tools/puzzles-reais.json: 140 por faixa (Puzzle do dia, sala de aula e
   parte 0 do treino) e os exercícios dos guias. Já escolhidos: rodar de novo
   troca os ids e o Puzzle do dia. O build confere e grava em js/data/puzzles/.
     python tools/selecionar-puzzles.py <selecao.csv>   (trecho da base já filtrado)
2. js/data/puzzles-mais/<faixa>-<parte>.json: o acervo grande do treino, com
   POR_TEMA puzzles de cada tema em cada faixa, em partes de ~16 KB (o celular
   baixa uma por vez). Não repete os ids de 1. Precisa do pacote zstandard.
     python tools/selecionar-puzzles.py --mais <lichess_db_puzzle.csv.zst>
     node tools/conferir-puzzles.mjs   (confere cada lance)   e depois o build
"""
import csv, json, math, random, sys, os
from collections import defaultdict

random.seed(7)
ARQ = sys.argv[1]
SAIDA = os.path.join(os.path.dirname(__file__), 'puzzles-reais.json')

# temas do Lichess → temas do Gambyte (o primeiro que bater é o "principal")
TEMAS = [
    ('mate', {'mate'}),
    ('garfo', {'fork'}),
    ('cravada', {'pin'}),
    ('espeto', {'skewer', 'xRayAttack'}),
    ('descoberto', {'discoveredAttack', 'discoveredCheck', 'doubleCheck'}),
    ('pecasolta', {'hangingPiece', 'trappedPiece'}),
    ('desvio', {'deflection', 'attraction', 'capturingDefender', 'interference', 'clearance'}),
    ('sacrificio', {'sacrifice'}),
    ('promocao', {'promotion', 'advancedPawn'}),
    ('final', {'endgame'}),
    ('abertura', {'opening'}),
]
def temas_de(t):
    s = set(t.split())
    return [k for k, v in TEMAS if s & v]

def nota(row):
    return int(row['Popularity']) + 3 * math.log10(int(row['NbPlays']) + 1) - int(row['RatingDeviation']) / 20

POR_TEMA, POR_PARTE = 600, 140
def parte_de(pid, n):
    """Em que parte da faixa o puzzle fica: igual a parteDe() de js/modules/puzzles-acervo.js."""
    h = 0
    for c in pid:
        h = (h * 131 + ord(c)) & 0xffffffff   # primo maior que o número de partes, senão umas ficam vazias
    return 1 + h % n

def mais(base):
    import heapq, io, zstandard
    fixos = json.load(open(SAIDA, encoding='utf-8'))
    ja = {p[0] for p in fixos['treino']} | {p[0] for l in fixos['artigos'].values() for p in l}
    partidas = set()                 # uma posição por partida
    melhores = defaultdict(list)     # (fatia de 25 pontos, tema) → os de nota mais alta
    with open(base, 'rb') as f:
        linhas = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding='utf-8')
        cab = next(linhas).strip().split(',')
        for l in linhas:
            c = l.split(',')
            r = int(c[3])
            if c[0] in ja:
                partidas.add(c[8].split('#')[0].removesuffix('/black'))
                continue
            # medida firme e bem avaliado; de 2700 para cima há poucos, então aceita um pouco menos
            desvio, popular, jogadas = (90, 85, 300) if r < 2700 else (110, 75, 100)
            if not 400 <= r < 3000 or int(c[4]) > desvio or int(c[5]) < popular or int(c[6]) < jogadas:
                continue
            row = dict(zip(cab, c))
            item = (nota(row), l)
            for t in temas_de(row['Themes']):
                h = melhores[r // 25, t]
                if len(h) < 500: heapq.heappush(h, item)
                elif item > h[0]: heapq.heapreplace(h, item)
    destino = os.path.join(os.path.dirname(__file__), '..', 'js', 'data', 'puzzles-mais')
    os.makedirs(destino, exist_ok=True)
    for a in os.listdir(destino): os.remove(os.path.join(destino, a))
    total = 0
    for fx in range(4, 30):
        pegos = []
        for fatia in range(fx * 4, fx * 4 + 4):   # a mesma quantidade em cada 25 pontos
            tem = defaultdict(int)
            for t in sorted((k for k, _ in TEMAS), key=lambda k: len(melhores[fatia, k])):   # os temas raros primeiro
                for _, l in sorted(melhores[fatia, t], reverse=True):
                    if tem[t] >= POR_TEMA // 4: break
                    row = dict(zip(cab, l.split(',')))
                    jogo = row['GameUrl'].split('#')[0].removesuffix('/black')
                    if jogo in partidas: continue
                    partidas.add(jogo)
                    row['_r'], row['_t'] = int(row['Rating']), temas_de(row['Themes'])
                    for k in row['_t']: tem[k] += 1
                    pegos.append(compacto(row))
        n = max(1, round(len(pegos) / POR_PARTE))
        partes = defaultdict(list)
        for p in sorted(pegos, key=lambda p: p[3]): partes[parte_de(p[0], n)].append(p)
        assert len(partes) == n, f'faixa {fx}: parte vazia'
        for k, l in partes.items():
            json.dump(l, open(os.path.join(destino, f'{fx}-{k}.json'), 'w', encoding='utf-8', newline=''), separators=(',', ':'))
        total += len(pegos)
        print(fx * 100, len(pegos), 'puzzles em', n, 'partes', {k: sum(k in p[4].split() for p in pegos) for k, _ in TEMAS})
    print(total, 'puzzles')

def compacto(r):
    return [r['PuzzleId'], r['FEN'], r['Moves'], r['_r'], ' '.join(r['_t'])]

if ARQ == '--mais':
    mais(sys.argv[2])
    sys.exit()

linhas = list(csv.DictReader(open(ARQ, encoding='utf-8')))
for r in linhas:
    r['_r'] = int(r['Rating'])
    r['_t'] = temas_de(r['Themes'])
    r['_n'] = nota(r)

# ── Treino: até 140 por faixa de 100 pontos, de 400 a 2999, variando o tema principal
POR_FAIXA = 140
faixas = defaultdict(list)
for r in linhas:
    if 400 <= r['_r'] < 3000 and r['_t']:
        faixas[r['_r'] // 100].append(r)
escolhidos, usados = [], set()
for f in sorted(faixas):
    grupos = defaultdict(list)
    for r in sorted(faixas[f], key=lambda r: -r['_n']):
        grupos[r['_t'][0]].append(r)
    ordem = sorted(grupos, key=lambda k: -len(grupos[k]))
    pegos = []
    while len(pegos) < POR_FAIXA and any(grupos.values()):
        for k in ordem:
            if grupos[k] and len(pegos) < POR_FAIXA:
                pegos.append(grupos[k].pop(0))
    for r in pegos:
        usados.add(r['PuzzleId'])
        escolhidos.append(compacto(r))

# ── Exercícios dos guias: posições reais do tema, na dificuldade do nível
GUIAS = {
    'garfo': ({'fork'}, 600, 1150, 3),
    'cravada-e-espeto': ({'pin', 'skewer'}, 800, 1400, 3),
    'ataque-descoberto': ({'discoveredAttack', 'discoveredCheck'}, 800, 1400, 3),
    'padroes-de-mate': ({'backRankMate', 'smotheredMate', 'arabianMate', 'anastasiaMate', 'hookMate'}, 600, 1300, 4),
    'pecas-indefesas': ({'hangingPiece'}, 500, 1000, 3),
    'valor-das-pecas': ({'trappedPiece'}, 700, 1200, 2),
    'finais-de-rei-e-peao': ({'pawnEndgame'}, 800, 1400, 3),
    'finais-de-torre': ({'rookEndgame'}, 1000, 1600, 3),
    'estrutura-de-peoes': ({'advancedPawn'}, 1100, 1700, 2),
    'principios-de-abertura': ({'attackingF2F7'}, 600, 1200, 2),
}
artigos = {}
for slug, (tem, lo, hi, n) in GUIAS.items():
    cand = [r for r in linhas if lo <= r['_r'] <= hi and set(r['Themes'].split()) & tem and r['PuzzleId'] not in usados and len(r['Moves'].split()) <= 6]
    cand.sort(key=lambda r: -r['_n'])
    pegos = sorted(cand[:n * 6], key=lambda r: r['_r'])
    # espalhados na faixa, do mais fácil ao mais difícil
    pegos = [pegos[round(i * (len(pegos) - 1) / max(1, n - 1))] for i in range(n)] if len(pegos) >= n else pegos
    artigos[slug] = [compacto(r) for r in pegos]
    for r in pegos:
        usados.add(r['PuzzleId'])

json.dump({'fonte': 'Lichess, base aberta de puzzles (domínio público)', 'treino': escolhidos, 'artigos': artigos},
          open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(escolhidos), 'puzzles de treino;', {k: len(v) for k, v in artigos.items()})

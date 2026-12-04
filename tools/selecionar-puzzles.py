"""Escolhe os puzzles do Gambyte na base aberta de puzzles do Lichess
(database.lichess.org, domínio público). Posições de partidas reais, com
rating de dificuldade medido pelo Lichess.

Uso: python tools/selecionar-puzzles.py <selecao.csv>
  <selecao.csv>: trecho da base (lichess_db_puzzle.csv) já filtrado.
Gera tools/puzzles-reais.json. O build (tools/build.mjs) confere cada lance
com o motor de regras e grava os arquivos que o site carrega.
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

linhas = list(csv.DictReader(open(ARQ, encoding='utf-8')))
for r in linhas:
    r['_r'] = int(r['Rating'])
    r['_t'] = temas_de(r['Themes'])
    r['_n'] = nota(r)

def compacto(r):
    return [r['PuzzleId'], r['FEN'], r['Moves'], r['_r'], ' '.join(r['_t'])]

# ── Treino: até 140 por faixa de 100 pontos, de 400 a 2799, variando o tema principal
POR_FAIXA = 140
faixas = defaultdict(list)
for r in linhas:
    if 400 <= r['_r'] < 2800 and r['_t']:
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

"""Troca notas e faltas das planilhas de teste por valores inventados.

Os nomes, matrículas e datas já foram trocados por anonimizar.py. Aqui somem também as notas
e faltas das fichas originais, para que nenhum dado de aluno real fique no repositório.

Como continua tudo coerente:
- cada valor novo é sorteado a partir de uma "semente" = aluno + disciplina + ano + período,
  então a FIA e a ata do mesmo aluno recebem os mesmos números sem precisar se consultar;
- quem estava aprovado na disciplina continua aprovado (média >= 5) e quem estava abaixo continua abaixo;
- pontos = soma dos bimestres, média = pontos / bimestres, T.F. = soma das faltas,
  frequência recalculada na mesma proporção; células vazias continuam vazias.
Rodar duas vezes dá o mesmo resultado (determinístico).

Uso: python3 -I ficticio.py tests/fixtures/*.xlsx
"""
import sys, re, hashlib, random, unicodedata, os
import openpyxl

def norm(s):
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().upper()).strip()

def num(v):
    if isinstance(v, (int, float)): return float(v)
    if isinstance(v, str):
        t = v.strip().replace(',', '.')
        if re.fullmatch(r'-?\d+(\.\d+)?', t): return float(t)
    return None

def rng(*chave):
    return random.Random(int(hashlib.sha256('|'.join(map(str, chave)).encode()).hexdigest()[:16], 16))

def notas_novas(chave, n, media_orig):
    """n notas de 0 a 10 com uma casa; aprovado continua aprovado e reprovado continua reprovado."""
    r = rng('notas', *chave)
    if media_orig is None: return None
    if media_orig >= 5: alvo = round(r.uniform(5.0, 9.4), 1)
    elif media_orig < 0.5: alvo = round(r.uniform(0.0, 0.4), 1)
    else: alvo = round(r.uniform(1.0, 4.6), 1)
    ns = [min(10.0, max(0.0, round(alvo + r.uniform(-1.5, 1.5), 1))) for _ in range(n)]
    falta = round(alvo * n - sum(ns), 1)  # acerta a soma no alvo, sem sair de 0 a 10
    for i in range(n):
        ajuste = max(-ns[i], min(10.0 - ns[i], falta))
        ns[i] = round(ns[i] + ajuste, 1); falta = round(falta - ajuste, 1)
        if abs(falta) < 0.05: break
    # garantia: a categoria (aprovado ou não) nunca muda
    while media_orig >= 5 and sum(ns) / n < 5: ns[ns.index(min(ns))] = round(min(10.0, min(ns) + 0.1), 1)
    while media_orig < 5 and sum(ns) / n >= 5: ns[ns.index(max(ns))] = round(max(0.0, max(ns) - 0.1), 1)
    return ns

def faltas_novas(chave, n, tf_orig):
    r = rng('faltas', *chave)
    if not tf_orig: return [0] * n
    alvo = max(1, int(round(tf_orig * r.uniform(0.6, 1.4))))
    fs = [0] * n
    for _ in range(alvo): fs[r.randrange(n)] += 1
    return fs

def fmt_igual(orig, novo, casas=2):
    """escreve no mesmo tipo e formato da célula original."""
    if isinstance(orig, str):
        t = orig.strip(); sep = ',' if ',' in t else '.'
        if sep not in t: return str(int(round(novo)))
        dec = len(t.split(sep)[-1]); return f'{novo:.{dec}f}'.replace('.', sep)
    if isinstance(orig, int): return int(round(novo))
    return round(novo, casas)

def texto_planilha(ws):
    return [(c.row, c.column, c.value) for row in ws.iter_rows() for c in row if c.value not in (None, '')]

def ano_de(ws, nome_arquivo):
    for _, _, v in texto_planilha(ws):
        m = re.search(r'ANO(?: LETIVO)?\s*:?\s*((?:19|20)\d\d)', norm(v))
        if m: return m.group(1)
    m = re.search(r'(19|20)\d\d', nome_arquivo)
    return m.group(0) if m else ''

def aluno_de(ws):
    for _, _, v in texto_planilha(ws):
        m = re.match(r'NOME DO ALUNO\s*:\s*(.+)', norm(v))
        if m: return m.group(1).strip()
    return ''

def periodo_de(ws):
    for _, _, v in texto_planilha(ws):
        m = re.search(r'PERIODO\s*:\s*(\d)', norm(v))
        if m: return m.group(1)
    return '0'

def trata_fia(ws, arq):
    cels = texto_planilha(ws)
    cab = next((r for r, c, v in cels if norm(v) == 'DISCIPLINA'), None)
    if not cab: return 0
    hd = {c: norm(v) for r, c, v in cels if r == cab}
    col_disc = next(c for c, v in hd.items() if v == 'DISCIPLINA')
    col_tf = next((c for c, v in hd.items() if v == 'T.F.'), None)
    col_ch = next((c for c, v in hd.items() if v == 'C.H.'), None)
    col_fr = next((c for c, v in hd.items() if v == '%FR.'), None)
    col_pts = next((c for c, v in hd.items() if v == 'PONTOS'), None)
    col_fin = next((c for c, v in hd.items() if v == 'FINAL'), None)
    if not (col_tf and col_fr and col_pts): return 0
    bims = sorted(c for c, v in hd.items() if re.fullmatch(r'\d\s*B', v))
    cf = [c for c in bims if c < col_tf]; cn = [c for c in bims if col_fr < c < col_pts]
    aluno, ano, per = aluno_de(ws), ano_de(ws, arq), periodo_de(ws)
    soma_tf_o = soma_tf_n = 0; n = 0; linha_fim = None
    for r in range(cab + 1, ws.max_row + 1):
        disc = ws.cell(r, col_disc).value
        if disc in (None, '') or norm(disc).startswith('A VISTA'):
            linha_fim = r; break
        chave = (aluno, norm(disc), ano, per)
        ocupadas = [c for c in cn if num(ws.cell(r, c).value) is not None]
        orig = [num(ws.cell(r, c).value) for c in ocupadas]
        if ocupadas:
            novas = notas_novas(chave, len(ocupadas), sum(orig) / len(orig))
            for c, v in zip(ocupadas, novas): ws.cell(r, c).value = fmt_igual(ws.cell(r, c).value, v)
            pts = round(sum(novas), 2)
            if num(ws.cell(r, col_pts).value) is not None: ws.cell(r, col_pts).value = fmt_igual(ws.cell(r, col_pts).value, pts)
            if col_fin and num(ws.cell(r, col_fin).value) is not None: ws.cell(r, col_fin).value = fmt_igual(ws.cell(r, col_fin).value, pts / len(novas))
        fo = [c for c in cf if num(ws.cell(r, c).value) is not None]
        tf_o = num(ws.cell(r, col_tf).value)
        if tf_o is not None:
            fs = faltas_novas(chave, max(1, len(fo)), tf_o)
            for c, v in zip(fo, fs): ws.cell(r, c).value = fmt_igual(ws.cell(r, c).value, v, 0)
            tf_n = sum(fs); ws.cell(r, col_tf).value = fmt_igual(ws.cell(r, col_tf).value, tf_n, 0)
            fr_o = num(ws.cell(r, col_fr).value)
            if fr_o is not None:
                fr_n = 100.0 if tf_n == 0 else (100 - (100 - fr_o) * tf_n / tf_o if tf_o else max(0.0, 100 - tf_n * 2.5))
                ws.cell(r, col_fr).value = fmt_igual(ws.cell(r, col_fr).value, max(0.0, min(100.0, fr_n)))
            soma_tf_o += tf_o; soma_tf_n += tf_n
        n += 1
    # frequência geral (linha logo abaixo das disciplinas, coluna %FR.)
    if linha_fim:
        for r in (linha_fim, linha_fim - 1):
            g = num(ws.cell(r, col_fr).value) if r > cab else None
            if g is not None and norm(ws.cell(r, col_disc).value or '') in ('',):
                g_n = 100.0 if soma_tf_n == 0 else (100 - (100 - g) * soma_tf_n / soma_tf_o if soma_tf_o else g)
                ws.cell(r, col_fr).value = fmt_igual(ws.cell(r, col_fr).value, max(0.0, min(100.0, g_n)), 8)
    return n

def trata_ata(ws, arq):
    cels = texto_planilha(ws)
    cab = next((r for r, c, v in cels if norm(v) == 'MATRICULA'), None)
    if not cab: return 0
    ano = ano_de(ws, arq)
    eja = any('JOVENS E ADULTOS' in norm(v) for _, _, v in cels)
    per = '0'
    for _, _, v in cels:
        m = re.search(r'PERIODO\s*:?\s*(\d)', norm(v))
        if m: per = m.group(1)
    if eja and per == '0':  # atas da EJA: semestre pelo nome do arquivo (2023.1, 2023.2)
        m = re.search(r'\d{4}\.(\d)', arq); per = m.group(1) if m else per
    nb = 2 if eja else 4
    disc = {c: norm(v) for r, c, v in cels if r == cab - 1}
    sub = {c: norm(v) for r, c, v in cels if r == cab}
    col_nome = next(c for c, v in sub.items() if v == 'NOME ALUNO')
    pares = []
    for c, d in sorted(disc.items()):
        if not d: continue
        cn = next((x for x in sorted(sub) if x >= c and sub[x] == 'NOTA'), None)
        cfa = next((x for x in sorted(sub) if cn and x > cn and sub[x] == 'FALTAS'), None)
        if cn: pares.append((d, cn, cfa))
    k = 0
    for r in range(cab + 1, ws.max_row + 1):
        nome = norm(ws.cell(r, col_nome).value)
        if not nome: continue
        for d, cn, cfa in pares:
            chave = (nome, d, ano, per)
            v = num(ws.cell(r, cn).value)
            if v is not None:
                novas = notas_novas(chave, nb, v / nb)
                ws.cell(r, cn).value = fmt_igual(ws.cell(r, cn).value, round(sum(novas), 2), 1)
            f = num(ws.cell(r, cfa).value) if cfa else None
            if f is not None:
                ws.cell(r, cfa).value = fmt_igual(ws.cell(r, cfa).value, sum(faltas_novas(chave, nb, f)), 0)
        k += 1
    return k

for arq in sys.argv[1:]:
    wb = openpyxl.load_workbook(arq)
    tot = 0
    for ws in wb.worksheets:
        tot += trata_fia(ws, os.path.basename(arq)) + trata_ata(ws, os.path.basename(arq))
    wb.save(arq)
    print(f'{os.path.basename(arq)}: {tot} linha(s) com notas e faltas novas')

"""Gera atas FICTÍCIAS no formato da Nova EJA antiga (2018-2021) do Conexão.

- disciplinas numeradas por módulo (MATEMÁTICA II, LÍNGUA PORTUGUESA / LITERATURA IV);
- ata de 2020 sem notas: só situação final e amparo legal (promoção por resolução);
- ata de 2021 com o amparo escrito no cabeçalho;
- FIA de 2020 sem quadro de disciplinas (só ano, PROMOVIDO e o amparo).
Nomes e matrículas inventados. Uso: python3 -I tests/neja_antiga.py tests/fixtures
"""
import sys, os, openpyxl

def ata(caminho, ano, serie, turma, discs, alunos, amparo_cab=None, sem_notas=False):
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'Ata'
    for i, t in enumerate(['Ata de Resultados Finais', f'Ano Letivo: {ano}', 'Escola:          33999999 - CE ESCOLA FICTICIA',
                           'Modalidade: NOVA EDUCAÇÃO DE JOVENS E ADULTOS', 'Curso: EJA ENSINO MÉDIO'], 1):
        ws.cell(i, 1, t)
    ws.cell(6, 1, f'Série: {serie}'); ws.cell(6, 5, 'Turno: N'); ws.cell(7, 1, f'Turma: {turma}')
    r = 9
    if amparo_cab: ws.cell(r, 1, amparo_cab); r += 1
    if sem_notas:
        for c, t in enumerate(['MATRÍCULA', 'NOME ALUNO', 'SITUAÇÃO FINAL', 'AMPARO LEGAL'], 1): ws.cell(r, c, t)
        for k, (mat, nome, sit) in enumerate(alunos, 1):
            for c, t in enumerate([mat, nome, sit, 'Resolução SEEDUC/SUGEN nº 5.879/2020'], 1): ws.cell(r + k, c, t)
    else:
        col = 3
        for d in discs: ws.cell(r, col, d); col += 2
        ws.cell(r, col, 'Frequência Global %'); ws.cell(r, col + 1, 'Situação Final')
        ws.cell(r + 1, 1, 'Matricula'); ws.cell(r + 1, 2, 'Nome Aluno')
        for j in range(len(discs)): ws.cell(r + 1, 3 + 2 * j, 'Nota'); ws.cell(r + 1, 4 + 2 * j, 'Faltas')
        for k, (mat, nome, notas, freq, sit) in enumerate(alunos, 2):
            ws.cell(r + k, 1, mat); ws.cell(r + k, 2, nome)
            for j, n in enumerate(notas): ws.cell(r + k, 3 + 2 * j, n); ws.cell(r + k, 4 + 2 * j, 4)
            ws.cell(r + k, col, freq); ws.cell(r + k, col + 1, sit)
    wb.save(caminho)

def fia_sem_disciplinas(caminho):
    """FIA de 2020 como sai no Conexão quando o aluno foi promovido pela resolução: sem quadro de notas."""
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'FIA'
    ws['G1'] = 'GOVERNO DO RIO DE JANEIRO'; ws['G2'] = 'SECRETARIA DE ESTADO DE EDUCAÇÃO'; ws['G3'] = 'FICHA INDIVIDUAL DO ALUNO HISTÓRICO'
    ws['L5'] = 'SEXO: M'
    ws['A6'] = 'NOME DO ALUNO : ALUNO NEJA FICTICIO DE TESTE'; ws['I6'] = 'DATA DE NASCIMENTO : 01/01/1990'; ws['M6'] = 'Nº:'
    ws['A8'] = 'NATURAL: RIO DE JANEIRO - RJ'; ws['E8'] = 'PAI: PAI FICTICIO'; ws['I8'] = 'MÃE: MAE FICTICIA'
    ws['B11'] = 'ESCOLA: 33999999 - CE ESCOLA FICTICIA'; ws['K11'] = 'ANO:2020'
    ws['B12'] = 'CURSO: MÉDIO'; ws['E12'] = 'TURMA: NEJA-III03'; ws['G12'] = 'SÉRIE: 3'; ws['I12'] = 'TURNO: N'; ws['K12'] = 'PERÍODO: 1'
    ws['B13'] = 'À VISTA DOS RESULTADOS OBTIDOS O(A) ALUNO(A) FOI CONSIDERADO(A): PROMOVIDO'
    ws['B14'] = 'AMPARADO NA RESOLUÇÃO SEEDUC Nº 5.879/2020 D.O. 14/10/2020'
    ws['D16'] = 'ASSINATURA DO SECRETÁRIO'; ws['G16'] = 'ASSINATURA DO DIRETOR'; ws['J16'] = 'ASSINATURA DO INSPETOR'
    ws['B18'] = 'OBSERVAÇÕES:'
    wb.save(caminho)

d = sys.argv[1]
fia_sem_disciplinas(os.path.join(d, 'neja_2020_1_fia.xlsx'))
A = ('209900000000001', 'ALUNO NEJA FICTICIO DE TESTE')
B = ('209900000000002', 'OUTRA PESSOA FICTICIA')
ata(os.path.join(d, 'neja_2018_2_ata.xlsx'), 2018, 2, 'NEJA-II02',
    ['BIOLOGIA I', 'FÍSICA I', 'LÍNGUA PORTUGUESA/LITERATURA II', 'MATEMÁTICA II', 'QUÍMICA I'],
    [(*A, [12.5, 11.0, 14.0, 13.0, 10.5], 88.5, 'Aprovado'), (*B, [10.0, 10.0, 10.0, 10.0, 10.0], 80.0, 'Aprovado')])
ata(os.path.join(d, 'neja_2020_1_ata.xlsx'), 2020, 3, 'NEJA-III03', [], [(*A, 'Promovido'), (*B, 'Retido')], sem_notas=True)
ata(os.path.join(d, 'neja_2021_1_ata.xlsx'), 2021, 4, 'NEJA-IV04',
    ['ARTE', 'BIOLOGIA II', 'FÍSICA II', 'Língua Estrangeira - Inglês', 'LÍNGUA PORTUGUESA / LITERATURA IV', 'MATEMÁTICA IV', 'QUÍMICA II'],
    [(*A, [16.0, 13.0, 11.5, 15.0, 15.0, 13.0, 11.0], 90.2, 'Aprovado'), (*B, [10.0] * 7, 80.0, 'Aprovado')],
    amparo_cab='SITUAÇÃO FINAL AMPARADA PELA RESOLUÇÃO SEEDUC/SUGEN Nº 5.595/2021, PUBLICADA NO D.O. DE 05/07/2021.')
print('ok')

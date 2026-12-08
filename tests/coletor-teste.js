/* Teste do Coletor do Conexão contra um Conexão FALSO (páginas simuladas, dados fictícios).
   Não acessa o Conexão de verdade. Confere: lista da ata, FIAs por ano (pula fundamental e ano vazio),
   EJA por semestre, só endereços de relatório, ficha de matrícula sem CPF/endereço, e o ZIP. */
const fs=require('fs'),path=require('path');
const HOST='https://conexao.educacao.rj.gov.br';
const ALUNOS=[{mat:'20210000000001',nome:'ALUNO REGULAR FICTICIO'},{mat:'20220000000002',nome:'ALUNA EJA FICTICIA'}];
function csvFia(mat,ano,per){
  if(mat==='20210000000001'&&per==='ANUAL'){
    if(ano==2021)return 'cab\n"ESCOLA: 33140049 - CE TESTE,ANO:2021,CURSO: MÉDIO,TURMA: 1001,SÉRIE: 1,TURNO: N,PERÍODO: 0,À VISTA DOS RESULTADOS OBTIDOS O(A) ALUNO(A) FOI CONSIDERADO(A): APROVADO"\n"CURSO: DIVERSOS,TURMA: FOCRMAT_2ª_01,SÉRIE: 2"';
    if(ano==2022)return 'cab\n"ESCOLA: 33140049 - CE TESTE,ANO:2022,CURSO: MÉDIO,TURMA: 2001,SÉRIE: 2,TURNO: N,CONSIDERADO(A): APROVADO"';
    if(ano==2023)return 'cab\n"ESCOLA: 33140049 - CE TESTE,ANO:2023,CURSO: MÉDIO,TURMA: 3001,SÉRIE: 3,TURNO: N,CONSIDERADO(A): APROVADO"';
    if(ano==2020)return 'cab\n"ESCOLA: X,ANO:2020,CURSO: FUNDAMENTAL,TURMA: 901,SÉRIE: 9"';}
  if(mat==='20220000000002'&&ano==2024&&per!=='ANUAL')return `cab\n"ESCOLA: 33140049 - CE TESTE,ANO:2024,CURSO: EJA,TURMA: EJA_GD_${per==='PRIMEIRO'?'III':'IV'}01,SÉRIE: ${per==='PRIMEIRO'?3:4},TURNO: N,CONSIDERADO(A): APROVADO"`;
  return 'cab\n';}
const csvAta=()=>'Aluno,Matricula,Situacao\n'+ALUNOS.map(a=>`"${a.nome}",${a.mat},APROVADO`).join('\n');
function form(report,q){const fia=/Ficha/.test(report);const opt=(id,arr,ch)=>`<select id="${id}" name="${id.replace(/_/g,'$')}"${ch?' onchange="__doPostBack()"':''}>${arr.map((t,i)=>`<option value="${i}">${t}</option>`).join('')}</select>`;
  const anos=['&lt;Selecione&gt;',...Array.from({length:12},(_, i)=>String(2015+i))];
  const campos=fia?`<input id="rptViewer_ctl00_ctl03_txtValue" name="rptViewer$ctl00$ctl03$txtValue" value="">${opt('rptViewer_ctl00_ctl05_ddValue',anos)}${opt('rptViewer_ctl00_ctl07_ddValue',['ANUAL','PRIMEIRO','SEGUNDO'])}`
    :`${opt('rptViewer_ctl00_ctl03_ddValue',['&lt;Selecione&gt;','METROPOLITANA III'],1)}${opt('rptViewer_ctl00_ctl05_ddValue',['&lt;Selecione&gt;','RIO DE JANEIRO'],1)}${opt('rptViewer_ctl00_ctl07_ddValue',['&lt;Selecione&gt;','CE TESTE'],1)}${opt('rptViewer_ctl00_ctl09_ddValue',anos,1)}${opt('rptViewer_ctl00_ctl11_ddValue',['0','1','2'],1)}${opt('rptViewer_ctl00_ctl13_ddValue',['&lt;Selecione&gt;','1001-186959','2001-186959','3001-186959','EJA_GD_III01-186959','EJA_GD_IV01-186959'])}`;
  return `<html><body><form method="post" action="./PageViewer.aspx?report=${report}&amp;grp=GESTAO"><input type="hidden" name="__VIEWSTATE" value="x">${campos}<input type="submit" id="rptViewer_ctl00_ctl00" name="rptViewer$ctl00$ctl00" value="View Report"></form></body></html>`}
module.exports=async function(browser,fx){
  const pedidos=[];let falhas500=1,sessaoCai=0,armado=false;const fichasPedidas=[];const ctx=await browser.newContext({acceptDownloads:true});const pg=await ctx.newPage();
  pg.on('dialog',d=>d.accept());
  await ctx.route(HOST+'/**',async r=>{const u=new URL(r.request().url());pedidos.push(u.pathname);const m=r.request().method();
    if(/Inicio\.aspx$/.test(u.pathname))return r.fulfill({contentType:'text/html; charset=utf-8',body:'<html><body><h1>Conexão (falso)</h1></body></html>'});
    if(/FichaConfirmacao\.aspx$/.test(u.pathname)&&u.searchParams.get('Chave')!=='MTIz'){const cod=Buffer.from(u.searchParams.get('Chave'),'base64').toString();fichasPedidas.push(cod);const a=ALUNOS.find(x=>cod.startsWith('1'+x.mat.slice(-6)))||{mat:'0',nome:'?'};
      return r.fulfill({contentType:'text/html; charset=utf-8',body:`<html><body><h3>FICHA DE MATRÍCULA</h3><div>Nome: ${a.nome}</div><div>Data de Nascimento: 01/02/2005</div><div>Nacionalidade: BRASILEIRA</div><div>Naturalidade: RIO DE JANEIRO</div><div>Matrícula: ${a.mat}</div><div>Nome mãe: MÃE DE ${a.nome}</div><div>Número do Documento: 123456789   Órgão Emissor: DETRAN/RJ   Data de Expedição: 03/04/2019</div><div>CPF: 529.982.247-25</div></body></html>`})}
    if(/FichaConfirmacao\.aspx$/.test(u.pathname))return r.fulfill({contentType:'text/html; charset=utf-8',body:'<html><body><div>Dados Pessoais</div><div>Nome: ALUNO REGULAR FICTICIO</div><div>Data de Nascimento: 01/02/2005   Sexo: M</div><div>Nacionalidade: BRASILEIRA</div><div>Naturalidade: RIO DE JANEIRO   UF Nascimento: RJ</div><div>Matrícula: 20210000000001</div><div>Nome mãe: MAE FICTICIA</div><div>Nome Pai: PAI FICTICIO</div><div>CPF: 529.982.247-25</div><div>Endereço: RUA FICTICIA 1</div><div>Número do Documento: 123456789   Órgão Emissor: DETRAN/RJ   Data de Expedição: 03/04/2019</div></body></html>'});
    if(/PageViewer\.aspx$/.test(u.pathname)){const report=u.searchParams.get('report');
      if(m==='GET'&&sessaoCai===1){sessaoCai=2;return r.fulfill({contentType:'text/html; charset=utf-8',body:'<html><body>Tela de login</body></html>'})}
      if(m==='GET')return r.fulfill({contentType:'text/html; charset=utf-8',body:form(report,u)});
      const fd=new URLSearchParams(r.request().postData()||'');if(sessaoCai===0&&armado&&(r.request().postData()||'').includes('20220000000002'))sessaoCai=1;if(fd.get('__EVENTTARGET'))return r.fulfill({contentType:'text/html; charset=utf-8',body:form(report,u)});
      const anos=['',...Array.from({length:12},(_, i)=>String(2015+i))];
      const k=/Ficha/.test(report)?['fia',fd.get('rptViewer$ctl00$ctl03$txtValue'),anos[+fd.get('rptViewer$ctl00$ctl05$ddValue')],['ANUAL','PRIMEIRO','SEGUNDO'][+fd.get('rptViewer$ctl00$ctl07$ddValue')]].join('|'):['ata',anos[+fd.get('rptViewer$ctl00$ctl09$ddValue')]].join('|');
      return r.fulfill({contentType:'text/html; charset=utf-8',body:`<html><body><script>var x={"ExportUrlBase":"\\/ConexaoEducacao\\/Relatorio\\/Reserved.ReportViewerWebControl.axd?ReportSession=abc\\u0026OpType=Export\\u0026K=${encodeURIComponent(k)}\\u0026Format="};</script></body></html>`})}
    if(/Reserved\.ReportViewerWebControl\.axd$/.test(u.pathname)){if(falhas500>0){falhas500--;return r.fulfill({status:500,body:'erro passageiro'})}const [t,mat,ano,per]=decodeURIComponent(u.searchParams.get('K')).split('|');const f=u.searchParams.get('Format');
      if(f==='CSV')return r.fulfill({contentType:'text/csv',body:t==='fia'?csvFia(mat,ano,per):csvAta()});
      if(f==='PDF')return r.fulfill({contentType:'application/pdf',body:'%PDF-1.4 falso'});
      return r.fulfill({contentType:'application/octet-stream',body:fs.readFileSync(fx('FIA_2021.xlsx'))})}
    if(/Alunos\.aspx$/.test(u.pathname)){if(m!=='GET')return r.fulfill({status:500,body:'o coletor nao pode enviar nada ao cadastro'});
      const al=u.searchParams.get('aluno'),aba=u.searchParams.get('aba');
      const confirm=al&&aba?['2021','2022','2023','2024'].map((ano,i)=>`<tr><td>${'1'+al.slice(-6)+i}</td><td>${ano}</td><td>0</td><td>CE TESTE</td><td>MÉDIO</td><td>${i+1}</td><td>N</td><td><input type="radio" ${i<3?'checked':''}><input type="radio" ${i<3?'':'checked'}></td></tr>`).join(''):'';
      return r.fulfill({contentType:'text/html; charset=utf-8',body:`<html><body><form><input id="ctl00_cphFormulario_tseAluno_ValueBox" onchange="location.href='Alunos.aspx?aluno='+this.value"><script>function __doPostBack(t,a){var u=new URL(location.href);u.searchParams.set('aba','1');location.href=u.href}</script><table id="conf">${confirm}</table><input id="ctl00_cphFormulario_tseAluno_filter0"><button type="button" id="ctl00_cphFormulario_tseAluno_filterButton">Pesquisar</button>
        <button type="button" id="ctl00_cphFormulario_btnSalvar" onclick="document.title='SALVOU'">Salvar</button><table id="grade"><tr><th>Matrícula</th><th>Nome</th></tr></table></form>
        <script>document.getElementById('ctl00_cphFormulario_tseAluno_filterButton').onclick=()=>{setTimeout(()=>{const t=document.getElementById('grade');const q=document.getElementById('ctl00_cphFormulario_tseAluno_filter0').value.toUpperCase();
          if(q.includes('ANA PAULA'))t.innerHTML+='<tr><td>20230000000003</td><td>ANA PAULA DOS SANTOS FICTICIA</td><td>MAE UM FICTICIA</td><td>01/01/2007</td></tr><tr><td>20230000000004</td><td>ANA PAULA DOS SANTOS FICTICIA</td><td>MAE DOIS FICTICIA</td><td>05/09/2006</td></tr>'},300)}</script></body></html>`})}
    return r.fulfill({status:404,body:''})});
  const codigo=fs.readFileSync(path.join(__dirname,'..','coletor','coletor-conexao.js'),'utf8');
  await pg.goto(HOST+'/ConexaoEducacao/Inicio.aspx');await pg.evaluate(()=>{window.__COLETOR_TESTE=true;try{indexedDB.deleteDatabase('coletor-historico')}catch(e){}});
  await pg.addScriptTag({content:codigo});await pg.waitForSelector('#nome');
  // busca por nome com homônimos: aparecem matrícula e mãe para escolher
  await pg.fill('#nome','Ana Paula dos Santos');await pg.click('#buscar');await pg.waitForSelector('#res button');
  const homonimos=await pg.$$eval('#res > div',d=>d.map(x=>x.textContent.replace(/Adicionar$/,'').trim()));
  await pg.click('#res > div:nth-of-type(2) button');await pg.waitForSelector('#est.ok, #est.aviso');const salvouCadastro=await pg.evaluate(()=>{const f=document.getElementById('__coletor_busca');return f&&f.contentDocument.title==='SALVOU'});
  const adicionada=await pg.$eval('#est-t',e=>e.textContent.replace(/em \d+ s/,'em N s'));
  // por matrícula: digita e baixa
  await pg.click('.aba[data-aba="mat"]');await pg.fill('#mat1','2021');await pg.click('#baixar1');const curta=await pg.$eval('#est-t',e=>e.textContent);
  await pg.evaluate(()=>{localStorage.removeItem('coletor.feitos')});
  await pg.click('.aba[data-aba="varios"]');
  // matrículas com uma linha inválida e uma repetida; a sessão cai no meio do segundo aluno
  await pg.fill('#mats','20210000000001\nNOME SEM MATRICULA\n20210000000001\n20220000000002\n20230000000099');
  sessaoCai=0;armado=true;
  await pg.click('#coletar');
  if(process.env.COLETOR_FOTOS){await pg.waitForSelector('#est.rodando');await pg.waitForTimeout(150);await (await pg.$('#est')).screenshot({path:process.env.COLETOR_FOTOS+'/rodando.png'})}
  for(let i=0;i<600;i++){const t=await pg.$eval('#log',e=>e.textContent);if(/SESSÃO DO CONEXÃO EXPIROU|Erro/.test(t))break;await pg.waitForTimeout(100)}
  const aposQueda=await pg.evaluate(()=>JSON.parse(localStorage.getItem('coletor.feitos')||'{}'));
  // entra de novo e continua: o primeiro aluno é pulado
  await pg.click('#coletar');
  for(let i=0;i<600;i++){const t=await pg.$eval('#log',e=>e.textContent);if(/Terminado|Erro/.test(t.split('SESSÃO').pop()))break;await pg.waitForTimeout(100)}
  if(process.env.COLETOR_FOTOS){await pg.waitForSelector('#est.ok, #est.aviso');await (await pg.$('.p')).screenshot({path:process.env.COLETOR_FOTOS+'/final.png'})}
  const log=await pg.$eval('#log',e=>e.textContent);
  // ficha de matrícula: o secretário abre a ficha e clica no favorito de novo
  await pg.goto(HOST+'/ConexaoEducacao/Academico/FichaConfirmacao.aspx?Chave=MTIz');await pg.evaluate(()=>{window.__COLETOR_TESTE=true});await pg.addScriptTag({content:codigo});await pg.waitForTimeout(500);
  await pg.goto(HOST+'/ConexaoEducacao/Inicio.aspx');await pg.evaluate(()=>{window.__COLETOR_TESTE=true});await pg.addScriptTag({content:codigo});await pg.waitForSelector('#salvar');await pg.waitForTimeout(300);
  // salvar direto numa pasta: uma pasta falsa em memória faz o papel do disco
  await pg.evaluate(()=>{window.__arqs=[];const dir=nome=>({name:nome.split('/')[0],getDirectoryHandle:async n=>dir(nome+'/'+n),getFileHandle:async n=>({createWritable:async()=>({write:async()=>{window.__arqs.push(nome+'/'+n)},close:async()=>{}})})});window.showDirectoryPicker=async()=>dir('Downloads')});
  await pg.click('#salvar');await pg.waitForSelector('#est.ok, #est.erro');const salvouPastas=await pg.evaluate(()=>window.__arqs.filter(n=>!/LEIA-ME/.test(n)).map(n=>n.split('/').slice(0,2).join('/')).filter((v,i,a)=>a.indexOf(v)===i).sort());
  const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#zip')]);const zp=await dl.path();const buf=fs.readFileSync(zp);
  const nomes=[];let json=null;
  { // lê o ZIP gerado (sem compressão): diretório central
    let e=buf.length-22;while(e>0&&buf.readUInt32LE(e)!==0x06054b50)e--;let p=buf.readUInt32LE(e+16);const n=buf.readUInt16LE(e+10);
    for(let i=0;i<n;i++){const nl=buf.readUInt16LE(p+28),off=buf.readUInt32LE(p+42),nome=buf.slice(p+46,p+46+nl).toString('utf8');nomes.push(nome);
      if(/aluno\.json$/.test(nome)){const ln=buf.readUInt16LE(off+26),sz=buf.readUInt32LE(off+18);json=JSON.parse(buf.slice(off+30+ln,off+30+ln+sz).toString('utf8'))}p+=46+nl}}
  await ctx.close();
  return {fichasPedidas,salvouPastas,homonimos,adicionada,matriculaCurta:curta,salvouCadastro,retomada:{feitosAntesDeCair:Object.keys(aposQueda).length,repetiuPassageira:falhas500===0},pendencias:(log.match(/PENDENTE [^\n]*/g)||[]),resumo:(log.match(/RESUMO: [^\n]*/g)||[]).pop(),
    sóRelatóriosEBusca:pedidos.every(p=>/\/Relatorio\/|Inicio\.aspx|FichaConfirmacao\.aspx|Alunos\.aspx/.test(p)),
    zip:nomes.sort(),ficha:json&&json.aluno,fichaSemCpfEndereco:!!json&&!/529\.982|RUA FICTICIA/.test(JSON.stringify(json)),terminou:/Terminado/.test(log)}};

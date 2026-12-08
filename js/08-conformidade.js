/* Gerador de Histórico do Beto — proteção de dados: regras com fonte, conferência aluno por aluno, registro com processo SEI.
   Base: LGPD e política de proteção de dados da escola. Nada daqui sai do computador: tudo fica no navegador. */

/* ---------- regras aplicadas, cada uma com a norma (item 3 da política) ---------- */
const REGRAS=[
  {id:'R1',regra:'Travessão (—) quando não há nota, salvo ciclo único registrado.',fonte:'Deliberações CEE-RJ nº 376/2020, 384/2020, 387/2020 e 401/2022 (indicar o artigo).',como:'O gerador avisa as notas vazias que têm carga horária e oferece pôr o travessão. O ciclo único fica a critério de quem confere.'},
  {id:'R2',regra:'PROMOVIDO em 2020 e 2021.',fonte:'Resolução SEEDUC/SUGEN nº 5.879/2020 (2020) e nº 6.015/2021 (2021).',como:'Avisa quando 2020 ou 2021 estiver com outra situação. O amparo sai na observação.'},
  {id:'R3',regra:'APROVADO a partir de 2022.',fonte:'Deliberação CEE-RJ nº 401/2022 (indicar o artigo).',como:'Avisa quando um ano a partir de 2022 estiver como PROMOVIDO.'},
  {id:'R4',regra:'Frequência da pandemia (2020 e 2021) tratada como participação.',fonte:'Deliberações CEE-RJ nº 376/2020, 384/2020 e 387/2020; Resoluções SEEDUC nº 5.879/2020 e 6.015/2021 (indicar o artigo).',como:'Lembra de conferir a frequência desses anos. O gerador não muda o número lido da ficha.'},
  {id:'R5',regra:'Dependência: a nota final é a maior nota tirada em qualquer bimestre.',fonte:'Orientação da secretaria escolar (indicar a norma).',como:'Calculada sozinha a partir da ficha de dependência.'},
  {id:'R6',regra:'Aluno com fichas do regular e da EJA: vale o tipo de ensino do último ano.',fonte:'Orientação da secretaria escolar (indicar a norma).',como:'Escolhido sozinho; o aviso "Confira o modelo" mostra o que foi decidido.'}];
const REGRAS_VAL='hist.regras.validacao';
function regrasValidacao(){try{return JSON.parse(localStorage.getItem(REGRAS_VAL)||'null')}catch(e){return null}}
function regrasTexto(){const v=regrasValidacao();return v&&v.data?`Regras validadas pela Inspeção Escolar em ${v.data}${v.doc?' ('+v.doc+')':''}.`:'Regras pendentes de validação pela Inspeção Escolar.'}

const _anoP=(st,i)=>+(st.periods[i]&&st.periods[i].ano)||0;
const _temDados=(st,i)=>st.subjects.some(s=>s.g[i]&&(s.g[i].nota!==''||s.g[i].ch!==''));
/* notas vazias com carga horária, por período */
function notasVazias(st){const out=[];st.subjects.forEach((s,si)=>s.g.forEach((g,p)=>{if(_temDados(st,p)&&String(g.nota||'').trim()===''&&String(g.ch||'').trim()!=='')out.push([si,p])}));return out}
/* quais regras valem para este aluno (vai para a aba Conferência) */
function regrasDoAluno(st){const r=new Set();st.periods.forEach((P,i)=>{if(!_temDados(st,i))return;const y=_anoP(st,i);if(y===2020||y===2021){r.add('R2');if(P.freq)r.add('R4')}if(y>=2022)r.add('R3')});
  if(st.subjects.some(s=>s.g.some(g=>/^[—–-]$/.test(String(g.nota||'').trim()))))r.add('R1');
  if(st.deps.some(d=>d.nota&&d.depMax!=null))r.add('R5');if(st.kindAno&&st.kindAno.reg!=null&&st.kindAno.eja!=null)r.add('R6');return [...r]}
/* avisos para o quadro "O que precisa da sua atenção" */
function checksRegras(st){const out=[];const L=LABELS[st.mode];
  st.periods.forEach((P,i)=>{if(!_temDados(st,i))return;const y=_anoP(st,i),s=String(P.sit||'');if(!y||!s)return;
    /* vale o que a FIA/ata diz: se o próprio documento traz esta situação, não avisa */
    if((y===2020||y===2021)&&!/PROMOV/.test(s)&&P.sitDoc!==s)out.push(['w',`${L[i]} (${y}): a situação está "${s}". Pela regra R2, 2020 e 2021 são PROMOVIDO. Confira.`,'#places']);
    if(y>=2022&&/PROMOV/.test(s))out.push(['w',`${L[i]} (${y}): a situação está "PROMOVIDO". Pela regra R3, a partir de 2022 é APROVADO. Confira.`,'#places'])});
  if(typeof assinCadastros==='function'&&!assinAtiva()&&!(sig.sec.nome&&sig.dir.nome)&&assinCadastros().length)out.push(['w','Assinatura da escola: no item 6, clique em "Usar assinatura da escola" e digite a senha.','#assin-box']);
  if(typeof escConfigurada==='function'&&!escConfigurada())out.push(['w','Dados da escola vazios: no item 6, digite o código do censo da escola. Nome, endereço e município se preenchem sozinhos.','#es-censo']);
  const nv=notasVazias(st);if(nv.length)out.push(['w',`${nv.length} nota(s) vazia(s) com carga horária. Pela regra R1, use o travessão (—), salvo ciclo único registrado. Há um botão no aviso de regras, no topo da coluna da direita.`,'#grades']);
  return out}
function porTravessao(){for(const [si,p] of notasVazias(state))state.subjects[si].g[p].nota='—';renderAll();schedulePreview();renderChecks()}

/* ---------- conferência aluno por aluno (item 5) e registro (item 6) ---------- */
/* conferência obrigatória (nome, processo SEI e marcação antes de baixar): desligada a pedido da escola.
   Para religar, troque para true: volta o quadro "Conferência e registro" e o bloqueio de baixar e imprimir. */
const EXIGE_CONFERENCIA=false;
const RESP_KEY='hist.responsavel';
function responsavel(){try{return localStorage.getItem(RESP_KEY)||''}catch(e){return ''}}
function sigDe(st){if(st===state)return stateSig();const k=state;state=st;try{return stateSig()}finally{state=k}}
function confValida(st){if(!EXIGE_CONFERENCIA)return true;st=st||state;const c=st.conf;return !!(c&&c.por&&c.em&&c.sig===sigDe(st)&&String(st.sei||'').trim())}
/* de onde veio cada dado deste aluno */
function fontesDoAluno(st,fl){const docs=docList(fl);const L=LABELS[st.mode];const out=[];const nomes=r=>[...new Set(docs.filter(x=>x.d.role===r).map(x=>x.f.name))];
  const mat=nomes('mat');out.push('Dados do aluno: '+(mat.length?'ficha de matrícula ('+mat.join(', ')+')':'FIA'+(st.aluno.nome?'':' (vazio)')));
  st.periods.forEach((P,i)=>{if(!_temDados(st,i))return;const fia=[...new Set(docs.filter(x=>x.d.role==='fia'&&x.d.p===i).map(x=>x.f.name))];const ata=[...new Set(docs.filter(x=>x.d.role==='arf'&&String(x.d.ano||'')===String(P.ano||'')).map(x=>x.f.name))];
    out.push(`${L[i]}${P.ano?' '+P.ano:''}: `+(fia.length?'FIA ('+fia.join(', ')+')':'digitado ou de histórico anterior')+(ata.length?'; ata ('+ata.join(', ')+')':''))});
  const dep=nomes('dep');if(st.deps.length)out.push('Dependências: '+(dep.length?'ficha de dependência ('+dep.join(', ')+')':'digitadas'));
  out.push('Escola e assinaturas: item 6'+(esc.censo?' (censo '+esc.censo+')':''));return out}
function linhaConferencia(st,fl){const c=st.conf||{};const ok=EXIGE_CONFERENCIA&&confValida(st);
  return [st.aluno.nome||'',st.aluno.matricula||'',st.mode==='eja'?'EJA':'Regular',fontesDoAluno(st,fl).join(' | '),regrasDoAluno(st).map(id=>{const r=REGRAS.find(x=>x.id===id);return id+' '+r.regra}).join(' | ')||'—',ok?c.por:'',ok?new Date(c.em).toLocaleDateString('pt-BR'):'',String(st.sei||''),'']}
const CONF_CAB=['Aluno','Matrícula','Ensino','Fonte de cada dado','Regras aplicadas','Conferido por','Data da conferência','Processo SEI','Rubrica de quem conferiu'];

function renderConfPol(){const box=$("#confpol");if(!box||!state)return;const vazio=isPristine()||state.example;box.hidden=vazio||!EXIGE_CONFERENCIA;
  {const tr=$('#cp-trav'),nv=vazio?0:notasVazias(state).length;if(tr){tr.hidden=!nv;tr.textContent=`Pôr travessão (—) nas ${nv} nota(s) vazia(s)`}}
  const f=$('#regras-faixa');if(f){const v=regrasValidacao();f.className='regras-faixa'+(v&&v.data?' ok':'');f.querySelector('span').textContent=regrasTexto()}
  if(vazio)return;const n=$('#cp-nome'),s=$('#cp-sei'),ok=$('#cp-ok'),info=$('#cp-info'),tr=$('#cp-trav');
  if(n&&document.activeElement!==n)n.value=responsavel();if(s&&document.activeElement!==s)s.value=state.sei||'';
  const c=state.conf,val=confValida();if(ok)ok.checked=val;
  const reg=regrasDoAluno(state);
  if(info)info.innerHTML=(val?`<b class="ok">Conferido por ${esc_(c.por)} em ${new Date(c.em).toLocaleString('pt-BR')}.</b>`:(c&&c.por?'<b class="w">A conferência foi desfeita porque os dados mudaram depois. Confira de novo.</b>':'<b class="w">Ainda não conferido.</b> Baixar e imprimir ficam liberados depois da conferência.'))+
    `<br>Regras aplicadas: ${reg.length?reg.join(', '):'nenhuma'} (<button type="button" class="linklike" id="cp-regras">ver regras</button>).`}
document.addEventListener('input',e=>{const t=e.target;if(!t)return;
  if(t.id==='cp-nome'){try{localStorage.setItem(RESP_KEY,t.value.trim())}catch(_){}if(state.conf&&state.conf.por!==t.value.trim()){state.conf=null}renderConfPol()}
  if(t.id==='cp-sei'){state.sei=t.value.trim();renderConfPol()}});
document.addEventListener('change',e=>{const t=e.target;if(!t||t.id!=='cp-ok')return;
  if(!t.checked){state.conf=null;renderConfPol();return}
  const por=responsavel(),sei=String(state.sei||'').trim();
  if(!por||!sei){t.checked=false;setStatus('Para marcar a conferência, escreva seu nome e o processo SEI.',true);(por?$('#cp-sei'):$('#cp-nome')).focus();return}
  state.conf={por,em:Date.now(),sig:stateSig()};renderConfPol();try{sessSave&&sessSave()}catch(_){}});
document.addEventListener('click',e=>{const id=e.target&&e.target.id;
  if(id==='cp-trav')porTravessao();
  if(id==='cp-regras'||id==='regras-ver')verRegras();
  if(id==='gate-conf'){$('#gate').hidden=true;const b=$('#confpol');if(b){b.scrollIntoView({behavior:'smooth',block:'center'});($('#cp-nome').value?$('#cp-sei').value?$('#cp-ok'):$('#cp-sei'):$('#cp-nome')).focus()}}});
async function verRegras(){const v=regrasValidacao()||{};
  const html=`<h3>Regras do gerador</h3><p>${esc_(regrasTexto())}</p><div class="tablebox"><table class="g"><thead><tr><th>Regra</th><th>Fonte</th><th>Como o gerador aplica</th></tr></thead><tbody>${REGRAS.map(r=>`<tr><td><b>${r.id}</b> ${esc_(r.regra)}</td><td>${esc_(r.fonte)}</td><td>${esc_(r.como)}</td></tr>`).join('')}</tbody></table></div>
    <p class="hint">Quando a Inspeção Escolar validar, anote aqui. O aviso de pendência some.</p><div class="form"><label class="f">Data da validação<input id="rv-data" placeholder="dd/mm/aaaa" value="${esc_(v.data||'')}"></label><label class="f wide">Documento (ex.: processo SEI ou ofício)<input id="rv-doc" value="${esc_(v.doc||'')}"></label></div>`;
  await askModal(html,[{label:'Fechar',value:true,primary:true}],{wide:true});renderConfPol()}
/* askModal fecha o diálogo antes de devolver: guardo os campos enquanto a pessoa digita */
document.addEventListener('input',e=>{const t=e.target;if(!t||(t.id!=='rv-data'&&t.id!=='rv-doc'))return;const v=regrasValidacao()||{};v[t.id==='rv-data'?'data':'doc']=t.value.trim();try{localStorage.setItem(REGRAS_VAL,JSON.stringify(v))}catch(_){}renderConfPol()});

/* baixar e imprimir só depois da conferência deste aluno */
{const _g=guard;guard=async function(kind,go){if(!EXIGE_CONFERENCIA||state.example||confValida())return _g(kind,go);
  const g=$('#gate');const falta=[!responsavel()&&'seu nome',!String(state.sei||'').trim()&&'o processo SEI',!confValida()&&'a marcação "Conferi este histórico"'].filter(Boolean);
  g.innerHTML=`<b>Antes de ${kind==='print'?'imprimir':'baixar'}, confira este aluno.</b><span>Falta: ${falta.join(', ')}. A conferência é feita aluno por aluno, e cada emissão fica registrada com quem gerou e o processo SEI.</span><div class="row"><button type="button" class="btn small primary" id="gate-conf">Ir para a conferência</button></div>`;g.hidden=false}}

/* registro: sempre ligado, com quem gerou e o processo SEI */
logAtivo=function(){return true};
logEmissao=function(tipo,st){st=st||state;if(st.example||(st===state&&isPristine()))return;const a=logLer();
  a.push({t:Date.now(),aluno:st.aluno.nome||'',matricula:st.aluno.matricula||'',ensino:st.mode==='eja'?'EJA':'Regular',tipo,escola:esc.curto||'',...(EXIGE_CONFERENCIA?{por:(st.conf&&st.conf.por)||responsavel(),sei:st.sei||''}:{})});logGravar(a);logRender()};

/* ---------- abas "Conferência" e "Regras" no Excel do aluno ---------- */
const _x=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
function sheetXmlSimples(linhas,larg){const cols='<cols>'+larg.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')+'</cols>';
  const rows=linhas.map((l,r)=>`<row r="${r+1}">`+l.map((v,c)=>`<c r="${colL(c+1)}${r+1}" t="inlineStr"><is><t xml:space="preserve">${_x(v)}</t></is></c>`).join('')+'</row>').join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols}<sheetData>${rows}</sheetData><pageMargins left="0.4" right="0.4" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`}
async function addAbasConformidade(z,st,fl){
  const abas=[['Conferência',[CONF_CAB,linhaConferencia(st,fl)],[34,14,9,60,50,24,14,22,24]],
    ['Regras',[['Regra','Fonte (norma)','Como o gerador aplica'],...REGRAS.map(r=>[r.id+' '+r.regra,r.fonte,r.como]),[],[regrasTexto()]],[55,60,60]]];
  let wb=await z.file('xl/workbook.xml').async('string'),rels=await z.file('xl/_rels/workbook.xml.rels').async('string'),ct=await z.file('[Content_Types].xml').async('string');
  let rid=Math.max(...[...rels.matchAll(/Id="rId(\d+)"/g)].map(m=>+m[1]))+1,sid=Math.max(...[...wb.matchAll(/sheetId="(\d+)"/g)].map(m=>+m[1]))+1,num=2;
  for(const [nome,linhas,larg] of abas){while(z.file(`xl/worksheets/sheet${num}.xml`))num++;
    z.file(`xl/worksheets/sheet${num}.xml`,sheetXmlSimples(linhas,larg));
    wb=wb.replace('</sheets>',`<sheet name="${nome}" sheetId="${sid++}" r:id="rId${rid}"/></sheets>`);
    rels=rels.replace('</Relationships>',`<Relationship Id="rId${rid++}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${num}.xml"/></Relationships>`);
    ct=ct.replace('</Types>',`<Override PartName="/xl/worksheets/sheet${num}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);num++}
  z.file('xl/workbook.xml',wb);z.file('xl/_rels/workbook.xml.rels',rels);z.file('[Content_Types].xml',ct)}
/* turma: uma planilha de conferência com uma linha por aluno */
async function planilhaConferenciaTurma(){if(!TURMA||!TURMA.alunos.length)return;tmSync();
  const linhas=[CONF_CAB,...TURMA.alunos.map(w=>linhaConferencia(w.state,w.files))];
  const wb=XLSX.utils.book_new();const ws=XLSX.utils.aoa_to_sheet(linhas);ws['!cols']=[34,14,9,60,50,24,14,22,24].map(w=>({wch:w}));XLSX.utils.book_append_sheet(wb,ws,'Conferência');
  const wr=XLSX.utils.aoa_to_sheet([['Regra','Fonte (norma)','Como o gerador aplica'],...REGRAS.map(r=>[r.id+' '+r.regra,r.fonte,r.como]),[],[regrasTexto()]]);wr['!cols']=[{wch:55},{wch:60},{wch:60}];XLSX.utils.book_append_sheet(wb,wr,'Regras');
  const out=XLSX.write(wb,{type:'array',bookType:'xlsx'});await saveBlob(`Conferencia_turma_${new Date().toISOString().slice(0,10)}.xlsx`,new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  setStatus('Planilha de conferência da turma baixada. Ela tem dados pessoais: guarde em local seguro.')}

/* ---------- ficha de matrícula no conjunto para assinatura: fora, salvo se a escola pedir (item 4) ---------- */
const MAT_PACK='hist.mat.pack';
function incluirMatricula(){try{return localStorage.getItem(MAT_PACK)==='1'}catch(e){return false}}
document.addEventListener('change',e=>{if(e.target&&e.target.id==='mat-pack'){try{localStorage.setItem(MAT_PACK,e.target.checked?'1':'0')}catch(_){}}});

function initConformidade(){const c=$('#mat-pack');if(c)c.checked=incluirMatricula();
  const _rc=renderChecks;renderChecks=function(){try{autoEscola()}catch(e){console.warn(e)}_rc.apply(this,arguments);try{renderConfPol()}catch(e){console.warn(e)}};renderConfPol()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initConformidade,{once:true});else initConformidade();

/* ---------- ZIP e pastas com vários alunos (ex.: o ZIP do Coletor do Conexão) ----------
   - .zip é aberto aqui mesmo, sem descompactar no computador;
   - pastas que começam com "_" (ex.: "_Ano 2026 em andamento") são ignoradas;
   - se a pasta raiz não tem documentos soltos e tem 2 ou mais subpastas, cada subpasta é um aluno: abre como turma. */
const LIMITE_ZIP=400*1024*1024;
async function abrirZips(lista){const out=[],erros=[];let total=0;
  for(const f of lista){if(!/\.zip$/i.test(f.name)){out.push(f);continue}
    try{const z=await JSZip.loadAsync(f);for(const e of Object.values(z.files)){if(e.dir)continue;const tam=(e._data&&e._data.uncompressedSize)||0;total+=tam;if(total>LIMITE_ZIP)throw new Error('o conteúdo passa de 400 MB');
      const nome=e.name.split('/').pop();const nf=new File([await e.async('arraybuffer')],nome);nf._caminho=(e.name.includes('/')?'':f.name.replace(/\.zip$/i,'')+'/')+e.name;out.push(nf)}}
    catch(e){erros.push(`${f.name}: ${e.message||e}`)}}
  return {out,erros}}
const _cam=f=>String(f._caminho||f.webkitRelativePath||f.name);
function gruposPorAluno(lista){const partes=lista.map(f=>_cam(f).split('/').slice(0,-1));
  let raiz=partes[0]||[];for(const p of partes){let i=0;while(i<raiz.length&&i<p.length&&raiz[i]===p[i])i++;raiz=raiz.slice(0,i)}
  const g=new Map();let soltos=0;lista.forEach((f,i)=>{const k=partes[i][raiz.length];if(k==null)soltos++;const key=k==null?'':k;if(!g.has(key))g.set(key,[]);g.get(key).push(f)});
  return {soltos,grupos:[...g.entries()].filter(([k])=>k!=='')}}
async function importarTurmaDePastas(grupos){
  const ok=await askModal(`<h3>Abrir como turma?</h3><p>Encontrei <b>${grupos.length} pastas de alunos</b>: ${grupos.slice(0,6).map(([k])=>esc_(k)).join(', ')}${grupos.length>6?'…':''}.</p><p>Cada pasta vira um aluno no modo turma. Depois, abra um por um para conferir.</p>`,[{label:'Cancelar',value:false},{label:'Abrir como turma',value:true,primary:true}]);
  if(!ok){setStatus('Nada foi anexado.');return}
  if(!TURMA||!TURMA.on){const atual=!isPristine()&&!state.example;TURMA=tmNew();if(atual){const w=tmAddWorkspace(state,files)}}else tmSync();
  TURMA.cur=null;let n=0;
  for(const [pasta,lista] of grupos){n++;setStatus(`Turma: lendo a pasta ${n} de ${grupos.length}: ${pasta}…`);
    const recs=[];for(const f of lista)recs.push({name:f.name,type:f.type,buf:await f.arrayBuffer()});
    const w=tmAddWorkspace(Object.assign(blankState(TURMA.mode),{example:false}),[]);
    try{await tmRunIn(w,recs)}catch(e){console.error(e)}if(!w.nome)w.nome=pasta.toUpperCase()}
  TURMA.started=true;TURMA.escolhendo=false;tmBlank();renderFiles();renderAll();tmRender();tmSave();
  setStatus(`Turma: ${grupos.length} aluno(s) lido(s) das pastas. Abra cada um no resumo para conferir.`)}
aceitarArquivos=async function(lista,dePasta){
  const temZip=lista.some(f=>/\.zip$/i.test(f.name));if(temZip)setStatus('Abrindo o ZIP…');
  const {out,erros}=await abrirZips(lista);if(temZip)dePasta=true;
  const lixo=f=>/^(\.|~\$)|^(thumbs\.db|desktop\.ini)$/i.test(f.name)||/(^|\/)__MACOSX\//.test(_cam(f));
  const emAndamento=out.filter(f=>_cam(f).split('/').slice(0,-1).some(p=>p.startsWith('_')));
  const docs=out.filter(f=>!lixo(f)&&!emAndamento.includes(f)&&EXT_OK.test(f.name)&&!/\.zip$/i.test(f.name));
  if(dePasta)docs.sort((a,b)=>_cam(a).localeCompare(_cam(b),'pt',{numeric:true}));
  const fora=out.filter(f=>!lixo(f)&&!emAndamento.includes(f)&&!EXT_OK.test(f.name));
  const extra=[erros.length?`não consegui abrir: ${erros.join('; ')}`:'',emAndamento.length?`${emAndamento.length} arquivo(s) do ano em andamento ficaram de fora`:'',fora.length?`${fora.length} arquivo(s) de outro tipo ignorado(s) (${fora.slice(0,3).map(f=>f.name).join(', ')}${fora.length>3?'…':''})`:''].filter(Boolean).join('; ');
  if(!docs.length){setStatus((dePasta?'Nenhum documento na pasta ou no ZIP (PDF, Excel ou foto).':'Nenhum arquivo aceito.')+(extra?' '+extra+'.':''),true);return}
  if(dePasta){const {soltos,grupos}=gruposPorAluno(docs);if(!soltos&&grupos.length>=2){await importarTurmaDePastas(grupos);if(extra)setStatus($('#status').textContent+' '+extra[0].toUpperCase()+extra.slice(1)+'.');return}}
  await handleFiles(docs);if(dePasta)setStatus(`Pasta lida: ${docs.length} documento(s)${extra?'; '+extra:''}. Confira os dados do aluno.`)};

/* ---------- várias escolas: configuração automática e portátil ---------- */
const escConfigurada=()=>!!(esc.censo||esc.nome||esc.curto);
/* primeiro uso: a escola vem do censo da FIA do último ano (lista pública do INEP) */
function autoEscola(){if(escConfigurada()||!state||state.example)return;const P=escolaDaFicha();const x=P&&escolaPorCenso(P.censo);if(!x)return;
  aplicarEscola(x);setStatus(`Escola preenchida pelo censo da ficha: ${x.curto}. Confira no item 6 e complete o que faltar (decreto, D.O., U.A.).`)}
/* configuração da escola num arquivo: para outro computador da secretaria ou para a próxima versão */
async function exportarConfig(){const cfg={app:'gerador-historico-beto',kind:'config',v:1,salvo:new Date().toISOString(),esc,sig,depano:regraAnoDep(),regras:regrasValidacao(),matPack:incluirMatricula(),assinaturas:(()=>{try{return JSON.parse(localStorage.getItem('hist.assinaturas')||'[]')}catch(e){return []}})(),
    chmin:Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('hist.chmin.')).map(k=>[k,localStorage.getItem(k)]))};
  await saveBlob(`Configuracao_${slug(esc.curto||'escola')}.historico-config.json`,new Blob([JSON.stringify(cfg,null,1)],{type:'application/json'}));
  setStatus('Configuração exportada. Ela tem os nomes e matrículas de quem assina, mas nenhum dado de aluno. Abra esse arquivo no passo 1 do outro computador.')}
function importarConfig(c){esc=Object.assign({},DEFAULT_ESC,c.esc||{});store.set('hist.esc',esc);sig=Object.assign({},DEFAULT_SIG,c.sig||{});store.set('hist.sig',sig);
  try{if(c.depano)localStorage.setItem('hist.depano',c.depano);if(c.regras)localStorage.setItem(REGRAS_VAL,JSON.stringify(c.regras));localStorage.setItem(MAT_PACK,c.matPack?'1':'0');if(Array.isArray(c.assinaturas)&&c.assinaturas.length)localStorage.setItem('hist.assinaturas',JSON.stringify(c.assinaturas));for(const [k,v] of Object.entries(c.chmin||{}))if(/^hist\.chmin\./.test(k))localStorage.setItem(k,v)}catch(_){}
  renderSig();try{renderPlaces()}catch(_){}renderChecks();schedulePreview();setStatus(`Configuração da escola ${esc.curto||''} importada.`)}
document.addEventListener('click',e=>{if(e.target&&e.target.id==='cfg-exportar')exportarConfig()});
{const _os=openSaved;openSaved=async function(file){let raw=null;try{raw=JSON.parse(await file.text())}catch(_){}
  if(raw&&raw.app==='gerador-historico-beto'&&raw.kind==='config'){const ok=escConfigurada()&&esc.censo!==((raw.esc||{}).censo)?await askModal(`<h3>Trocar a configuração da escola?</h3><p>Os dados de ${esc_(esc.curto)} serão trocados pelos de ${esc_((raw.esc||{}).curto||'outra escola')}.</p>`,[{label:'Cancelar',value:false},{label:'Trocar',value:true,primary:true}]):true;if(ok)importarConfig(raw);return true}
  /* coletor: U.A. da escola (vem do código da turma na ata) */
  if(raw&&raw.app==='coletor-conexao'&&raw.escola&&raw.escola.ua&&!raw.aluno){if(!esc.ua&&(!esc.censo||!raw.escola.censo||raw.escola.censo===esc.censo)){esc.ua=String(raw.escola.ua);store.set('hist.esc',esc);renderSig()}return true}
  return _os(file)}}

/* ---------- assinatura da escola protegida por senha ----------
   A escola cadastra (dados da escola + secretário e diretor) com uma senha. Quem digita a senha usa a assinatura
   nesta aba até fechá-la: os nomes ficam só na sessão da aba (sessionStorage), não ficam salvos no computador.
   O cadastro do CE Oswaldo Teixeira vem embutido, cifrado (AES-256, PBKDF2): sem a senha, ninguém lê os nomes. */
const ASSIN_EMBUTIDAS=[{curto:'CE OSWALDO TEIXEIRA',censo:'33140049',cofre:{"app":"gerador-historico-beto","cifrado":"AES-GCM-256/PBKDF2-SHA256","iter":310000,"salt":"Ev8dTxfEzAeIOcFAwfvG7A==","iv":"AKjjDN4sBTvilod6","dados":"h+7C9P4+JLj8iIxDe+fo99N3bP4xahef3afs8m2Jm9vDqtRr/bf9Ajza7mv+dqu9LSzWhcZ15cn9gc4vLx6G2gIwCesblg+roYEHmziHdadqZDHDU1RZ5v3G+9Cx4Ed2+oWEKNTa0oA1bb45ANMY6hqY/kWLptdnoDb139bS6eWDKftY55PrjZOVN4JqbjYhGId/+sXfkWZdzqZCqYYEtgr+ghuma5OmCNubm1e8z1fH/gjKKJrEywI3wKR1GPehU6OXQNPg1RX0vyYOM9ve6CqiTtBzl3a9jbZKdFU3sai6DDrQ5dk68t8tSzN7m3dCzXyIgzMq03bd1yHbmrZ3dYT+iGnT0cruUpMAByiyb9TUkROs37wqtoBvJmobEzfEYpIHxCJQCv3xhX+GnYT06PK8YKAdYGkuLxH7I2MNub+dw4UYLepHlYtVBOHBLL0n+eCCnK/OmKDuTl5mPuAo//AOtgTUeakdtapatlCCIXrcihlpQbGLeekmaXxdTOGeA5Xsbp1w3aiZVWmDRob10/NgjqUuV2L5dXakh8CY+yjSMHCPFQbc5tv88abHPBH9MOdyq0dYo9cAB7svkBq4ubORzDWZ4awi1lGtSjwfuaS+ks6dp9qCr7L7XwBo5HIl7iVrW+WQNsjbXVzci5guHze5ViRoOv8w+DffzZTCP56IOY29pkB3odF2mEZcY8C1jQUu6aPPSiS/9BizuM4pNz34RYQYpYHmNvLPaUI="}}];
const ASSIN_KEY='hist.assinaturas',ASSIN_SESS='hist.assin.sessao';
function assinCadastros(){let a=[];try{a=JSON.parse(localStorage.getItem(ASSIN_KEY)||'[]')}catch(e){}const vistos=new Set(a.map(x=>x.censo||x.curto));
  const todas=a.concat(ASSIN_EMBUTIDAS.filter(x=>!vistos.has(x.censo||x.curto)));const c=String(esc.censo||'');const daEscola=c?todas.filter(x=>!x.censo||x.censo===c):todas;return daEscola.length?daEscola:todas}
function assinAtiva(){try{return JSON.parse(sessionStorage.getItem(ASSIN_SESS)||'null')}catch(e){return null}}
/* enquanto a assinatura estiver ativa, escola e assinaturas são lidas e gravadas só na sessão da aba */
{const g=store.get,s=store.set;
  store.get=function(k){const a=assinAtiva();if(a&&(k==='hist.sig'||k==='hist.esc'))return a[k==='hist.sig'?'sig':'esc'];return g.call(store,k)};
  store.set=function(k,v){const a=assinAtiva();if(a&&(k==='hist.sig'||k==='hist.esc')){a[k==='hist.sig'?'sig':'esc']=v;try{sessionStorage.setItem(ASSIN_SESS,JSON.stringify(a))}catch(e){}return}return s.call(store,k,v)}}
{const a=assinAtiva();if(a){esc=Object.assign({},DEFAULT_ESC,a.esc||{});sig=Object.assign({},DEFAULT_SIG,a.sig||{})}}
function senhaModal(titulo,texto,erro){return new Promise(res=>{const bg=document.createElement('div');bg.className='mdl-bg';
  bg.innerHTML=`<div class="mdl" role="dialog" aria-modal="true" aria-labelledby="as-t"><div class="mdl-body"><h3 id="as-t">${esc_(titulo)}</h3><p class="hint">${texto}</p>
    <label class="pw-f">Senha<input type="password" id="as-pw" autocomplete="current-password"></label><div class="pw-err" role="alert">${esc_(erro||'')}</div></div>
    <div class="mdl-foot"><button type="button" class="btn small" data-as="x">Cancelar</button><button type="button" class="btn small primary" data-as="ok">Usar</button></div></div>`;
  document.body.appendChild(bg);const p=bg.querySelector('#as-pw');p.focus();const fim=v=>{bg.remove();res(v)};
  bg.addEventListener('click',e=>{const k=e.target.dataset&&e.target.dataset.as;if(k==='x')fim(null);else if(k==='ok'&&p.value)fim(p.value)});
  bg.addEventListener('keydown',e=>{if(e.key==='Escape')fim(null);else if(e.key==='Enter'&&p.value)fim(p.value)})})}
function aplicarAssin(dados,curto){const a={curto,esc:Object.assign({},DEFAULT_ESC,dados.esc||{}),sig:Object.assign({},DEFAULT_SIG,dados.sig||{})};
  try{sessionStorage.setItem(ASSIN_SESS,JSON.stringify(a))}catch(e){}esc=Object.assign({},a.esc);sig=JSON.parse(JSON.stringify(a.sig));
  state.periods.forEach(P=>{if(!P.escola)P.escola=esc.curto});renderSig();try{renderPlaces()}catch(_){}renderAssin();renderChecks();schedulePreview()}
async function usarAssinatura(){const lista=assinCadastros();if(!lista.length){setStatus('Nenhuma assinatura cadastrada neste computador. Preencha o item 6 e clique em "Cadastrar com senha".',true);return}
  let c=lista[0];if(lista.length>1){const i=await askModal('<h3>Qual escola?</h3>',lista.map((x,i)=>({label:x.curto,value:i})).concat([{label:'Cancelar',value:null}]));if(i==null)return;c=lista[i]}
  let erro='';for(let t=0;t<3;t++){const s=await senhaModal('Assinatura de '+c.curto,'Digite a senha da escola. A assinatura fica nos documentos até você fechar esta aba.',erro);if(!s)return;
    let d=null;for(const tent of [...new Set([s,s.trim(),s.trim().toLowerCase()])]){try{d=JSON.parse(await decifrar(c.cofre,tent));break}catch(e){}}
    if(d){aplicarAssin(d,c.curto);setStatus(`Assinatura de ${c.curto} ativa até fechar esta aba.`);return}
    erro='Senha errada. Confira se digitou a senha certa da escola.'}
  setStatus('Senha errada: a assinatura não foi aberta.',true)}
async function cadastrarAssinatura(){if(!esc.curto||!sig.sec.nome||!sig.dir.nome){setStatus('Preencha no item 6 os dados da escola e os nomes do secretário e do diretor antes de cadastrar.',true);return}
  const s=await pedirSenha(true);if(!s)return;const cofre=JSON.parse(await cifrar(JSON.stringify({v:1,esc,sig}),s));
  let a=[];try{a=JSON.parse(localStorage.getItem(ASSIN_KEY)||'[]')}catch(e){}a=a.filter(x=>(x.censo||x.curto)!==(esc.censo||esc.curto));a.push({curto:esc.curto,censo:esc.censo||'',cofre});
  try{localStorage.setItem(ASSIN_KEY,JSON.stringify(a))}catch(e){}
  /* os nomes deixam de ficar abertos no computador: a partir daqui só com a senha */
  const dados={esc:Object.assign({},esc),sig:JSON.parse(JSON.stringify(sig))};const limpo={sec:Object.assign({},sig.sec,{nome:'',mat:'',id:''}),dir:Object.assign({},sig.dir,{nome:'',mat:'',id:''})};
  try{sessionStorage.removeItem(ASSIN_SESS)}catch(e){}store.set('hist.sig',limpo);aplicarAssin(dados,esc.curto);
  setStatus(`Assinatura de ${esc.curto} cadastrada com senha. Nos próximos usos, clique em "Usar assinatura da escola" e digite a senha.`)}
function sairAssinatura(){try{sessionStorage.removeItem(ASSIN_SESS)}catch(e){}esc=Object.assign({},DEFAULT_ESC,store.get('hist.esc')||{});sig=Object.assign({},DEFAULT_SIG,store.get('hist.sig')||{});
  renderSig();try{renderPlaces()}catch(_){}renderAssin();renderChecks();schedulePreview();setStatus('Assinatura fechada.')}
function renderAssin(){const i=$('#assin-info');if(!i)return;const a=assinAtiva(),n=assinCadastros().length;
  i.textContent=a?`Ativa: ${a.curto}, até fechar esta aba.`:n?`${n} assinatura(s) cadastrada(s). Clique em "Usar assinatura da escola" e digite a senha.`:'Nenhuma cadastrada. Preencha a escola e quem assina e clique em "Cadastrar com senha".';
  const sa=$('#assin-sair');if(sa)sa.hidden=!a;const us=$('#assin-usar');if(us)us.hidden=!!a||!n}
document.addEventListener('click',e=>{const id=e.target&&e.target.id;if(id==='assin-usar')usarAssinatura();else if(id==='assin-cad')cadastrarAssinatura();else if(id==='assin-sair')sairAssinatura()});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(renderAssin,0),{once:true});else setTimeout(renderAssin,0);

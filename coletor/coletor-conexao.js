/* Coletor do Conexão — Gerador de Histórico do Beto
   Roda na aba do Conexão Educação, depois que o secretário entrou com a própria senha.
   - Só LÊ relatórios (FIA e ata). Nunca abre a página de cadastro de alunos nem aperta salvar.
   - Um pedido por vez, com pausa, e botão Parar.
   - Não usa IA, não guarda senha, não envia nada para fora: os arquivos vão do Conexão para este computador.
   - Ficha de matrícula: o secretário abre a ficha (Imprimir Matrícula) e clica no favorito de novo.
   O resultado é um ZIP com uma pasta por aluno, no formato que o gerador aceita. */
(async()=>{
const VERSAO='1.8';
const TESTE=!!window.__COLETOR_TESTE;
if(!/(^|\.)conexao\.educacao\.rj\.gov\.br$/i.test(location.hostname)&&!TESTE){alert('O Coletor só funciona dentro do Conexão Educação, depois do login.');return}
if(window.__coletorAberto&&!/FichaConfirmacao\.aspx/i.test(location.pathname)){window.__coletorAberto.mostrar();return}
const BASE='/ConexaoEducacao/Relatorio/';
const PAUSA=TESTE?5:1500;
/* até 3 alunos: pausa curta (mais rápido que uma pessoa clicando); lote maior: pausa de 1,5 s para não pesar no Conexão */
let PAUSA_ATUAL=PAUSA;
const ANO_ATUAL=new Date().getFullYear();
let parar=false;
const dorme=ms=>new Promise(r=>setTimeout(r,ms));
const norm=t=>String(t==null?'':t).replace(/\s+/g,' ').trim();
const html=h=>new DOMParser().parseFromString(h,'text/html');
const seguro=s=>norm(s).replace(/[\\/:*?"<>|]+/g,'-').slice(0,80);

/* ---------- segurança: só endereços de relatório do próprio Conexão ---------- */
function permitido(u){const x=new URL(u,location.origin+BASE);return x.origin===location.origin&&(x.pathname.startsWith(BASE)||/\/Reserved\.ReportViewerWebControl\.axd$/i.test(x.pathname))}
class SessaoExpirada extends Error{}
/* camada 2: falha passageira (rede, Conexão lento, erro 5xx) é repetida até 3 vezes, com espera crescente
   camada 3: se o Conexão mandar para o login, a sessão expirou: para tudo, sem baixar página errada */
async function pega(u,opt){const x=new URL(u,location.origin+BASE).href;if(!permitido(x))throw new Error('endereço fora dos relatórios (bloqueado por segurança)');
  let ultimo=null;
  for(let t=0;t<3;t++){if(parar)throw new Error('parado');await dorme(PAUSA_ATUAL*(t?3*t:1)+(t?1500*t:0));
    let r;try{r=await fetch(x,Object.assign({credentials:'include'},opt||{}))}catch(e){ultimo=new Error('sem resposta do Conexão (rede)');continue}
    if(r.redirected&&!permitido(r.url))throw new SessaoExpirada('a sessão do Conexão expirou');
    if(r.status===401||r.status===403)throw new SessaoExpirada('a sessão do Conexão expirou');
    if(r.status>=500||r.status===429){ultimo=new Error('o Conexão respondeu '+r.status);continue}
    if(!r.ok)throw new Error('o Conexão respondeu '+r.status);return r}
  throw ultimo||new Error('o Conexão não respondeu')}

/* ---------- relatórios SSRS (ReportViewer) por formulário, sem clicar na tela ---------- */
function dadosForm(doc,esc){const fd=new URLSearchParams();const f=doc.querySelector('form');if(!f)throw new SessaoExpirada('a página do relatório não abriu: a sessão do Conexão expirou');
  for(const el of f.querySelectorAll('input,select,textarea')){if(!el.name||['submit','image','button','file'].includes(el.type))continue;if((el.type==='checkbox'||el.type==='radio')&&!el.checked)continue;fd.set(el.name,esc[el.id]!=null?esc[el.id]:(el.value||''))}return fd}
async function abrir(report,passos,alvo){const url=BASE+'PageViewer.aspx?report='+encodeURIComponent(report)+'&grp=GESTAO';
  let doc=html(await (await pega(url)).text());const esc={},txt={};
  /* sem o formulário do relatório = não é a página do relatório (login, aviso, erro): para tudo em vez de seguir */
  if(!doc.querySelector('form')||!doc.querySelector('[id^="rptViewer"]'))throw new SessaoExpirada('a página do relatório não abriu: a sessão do Conexão expirou');
  const acao=()=>new URL(doc.querySelector('form').getAttribute('action')||url,location.origin+BASE).href;
  const post=async fd=>html(await (await pega(acao(),{method:'POST',body:fd,headers:{'Content-Type':'application/x-www-form-urlencoded'}})).text());
  for(const [id,v] of passos){const el=doc.getElementById(id);if(!el)return {erro:'campo '+id+' não encontrado'};
    if(el.tagName==='SELECT'){const o=[...el.options].find(o=>typeof v==='function'?v(norm(o.text)):norm(o.text)===String(v));
      if(!o)return {erro:'opção não encontrada',campo:id,opcoes:[...el.options].map(o=>norm(o.text))};esc[id]=o.value;txt[id]=norm(o.text);
      if(el.getAttribute('onchange')){const fd=dadosForm(doc,esc);fd.set('__EVENTTARGET',el.name);fd.set('__EVENTARGUMENT','');doc=await post(fd)}}
    else esc[id]=v}
  if(alvo){const el=doc.getElementById(alvo);return {opcoes:el?[...el.options].map(o=>norm(o.text)):[]}}
  const fd=dadosForm(doc,esc);const btn=doc.querySelector('input[type=submit][id^=rptViewer]')||doc.querySelector('input[type=submit]');
  fd.set('__EVENTTARGET','');fd.set('__EVENTARGUMENT','');if(btn)fd.set(btn.name,btn.value);
  const res=(await post(fd)).documentElement.innerHTML;const m=res.match(/[^"'\s]*OpType=Export[^"'\s]*/);if(!m)return {vazio:true};
  return {txt,exp:m[0].replace(/&amp;/g,'&').split('\\/').join('/').split('\\u0026').join('&')}}
async function exporta(exp,fmt){const r=await pega(exp.replace(/Format=[^&]*/,'Format='+fmt));return fmt==='CSV'?r.text():r.blob()}
/* camada 4: o arquivo tem que ser Excel (começa com PK) ou PDF (começa com %PDF) de verdade; senão baixa de novo */
async function arquivoOk(b,fmt){if(!b||b.size<200)return false;const u=new Uint8Array(await b.slice(0,4).arrayBuffer());
  return fmt==='PDF'?String.fromCharCode(...u)==='%PDF':u[0]===0x50&&u[1]===0x4B}
async function exportaConferido(exp,fmt){for(let t=0;t<3;t++){const b=await exporta(exp,fmt);if(await arquivoOk(b,fmt))return b}throw new Error('o arquivo '+fmt+' veio estragado 3 vezes')}
const csvLinhas=t=>String(t||'').split(/\r?\n/).filter(l=>l.trim()).map(l=>{const out=[];let cur='',q=false;for(let i=0;i<l.length;i++){const c=l[i];if(q){if(c==='"'&&l[i+1]==='"'){cur+='"';i++}else if(c==='"')q=false;else cur+=c}else if(c==='"')q=true;else if(c===','){out.push(cur);cur=''}else cur+=c}out.push(cur);return out});
const placeholder=t=>!t||/^(<|\(|selecione|escolha|todos|todas|--)/i.test(t);

/* ---------- ata da turma (baixada uma vez e copiada para cada aluno) ---------- */
const relAta=ano=>+ano===2020?'Ata_resultados_Finais_2020':+ano===2021?'Ata_resultados_Finais_2021':'Ata_resultados_finais';
const passosAta=(ano,per)=>[['rptViewer_ctl00_ctl03_ddValue',t=>!placeholder(t)],['rptViewer_ctl00_ctl05_ddValue',t=>!placeholder(t)],['rptViewer_ctl00_ctl07_ddValue',t=>!placeholder(t)],['rptViewer_ctl00_ctl09_ddValue',String(ano)],['rptViewer_ctl00_ctl11_ddValue',String(per)]];
const cacheAta=new Map();
async function ata(ano,per,turma){const k=ano+'|'+per+'|'+turma;if(cacheAta.has(k))return cacheAta.get(k);
  const r=await abrir(relAta(ano),[...passosAta(ano,per),['rptViewer_ctl00_ctl13_ddValue',t=>t===turma||t.startsWith(turma+'-')]]);
  const v=r.exp?{exp:r.exp,csv:await exporta(r.exp,'CSV'),ua:((r.txt||{}).rptViewer_ctl00_ctl13_ddValue||'').split('-').pop().replace(/\D/g,''),escola:(r.txt||{}).rptViewer_ctl00_ctl07_ddValue||''}:{erro:r.erro||'ata vazia'};cacheAta.set(k,v);return v}
/* nome do aluno na ata (a FIA não traz o nome no CSV) */
/* a matrícula está na ata? true / false / null (a ata não mostra matrículas: não dá para conferir) */
function matNaAta(csv,mat){let alguma=false;for(const l of csvLinhas(csv))for(const c of l){const d=String(c).replace(/\D/g,'');if(d.length>=9&&d.length<=16){alguma=true;if(d===mat)return true}}return alguma?false:null}
function nomeNaAta(csv,mat){for(const l of csvLinhas(csv)){const c=l.map(norm);if(!c.some(x=>x.replace(/\D/g,'')===mat))continue;
    const n=c.filter(x=>/^[A-Za-zÀ-ÿ' .-]{5,}$/.test(x)&&x.split(' ').length>=2&&!/^(APROVADO|REPROVADO|RETIDO|PROMOVIDO|TRANSFERIDO|ABANDONO)/i.test(x)).sort((a,b)=>b.length-a.length)[0];if(n)return n.toUpperCase()}return ''}

/* ---------- busca por nome: usa a pesquisa da página Alunos, numa janela escondida ----------
   Só preenche o campo Nome e aperta o botão de pesquisar. Nenhum outro botão daquela página é tocado. */
async function buscaNome(nome){let fr=document.getElementById('__coletor_busca');
  if(!fr){fr=document.createElement('iframe');fr.id='__coletor_busca';fr.style.cssText='position:fixed;left:-9999px;width:800px;height:600px';document.body.appendChild(fr)}
  const sujo=()=>{const d=fr.contentDocument;return d&&d.getElementById('ctl00_cphFormulario_tseAluno_filter0')};
  if(!sujo()){await new Promise((res,rej)=>{fr.onload=res;fr.onerror=rej;fr.src='/ConexaoEducacao/Academico/Alunos.aspx'});for(let i=0;i<40&&!sujo();i++)await dorme(250)}
  const d=fr.contentDocument,campo=sujo(),botao=d&&d.getElementById('ctl00_cphFormulario_tseAluno_filterButton');
  if(!campo||!botao)throw new Error('não achei a pesquisa de alunos (Gestão Escolar > Alunos). Use a matrícula.');
  d.querySelectorAll('tr').forEach(tr=>tr.dataset.velho='1');campo.value=nome;botao.click();
  let linhas=[];for(let i=0;i<40&&!linhas.length;i++){await dorme(500);linhas=[...d.querySelectorAll('tr')].filter(tr=>!tr.dataset.velho&&tr.children.length>=2&&/^\d{9,16}$/.test(norm(tr.children[0].textContent)))}
  return linhas.map(tr=>{const c=[...tr.children].map(td=>norm(td.textContent));return {mat:c[0],nome:c[1],extra:c.slice(2).filter(Boolean)}})}

/* ---------- FIA de cada ano fechado ---------- */
const relFia=ano=>+ano===2020?'FichaIndividualAlunoHistorico2020':+ano===2021?'FichaIndividualAlunoHistorico2021':'RS_FichaIndividualAlunoHistorico';
function enturmacoes(csv){const out=[];for(const l of csvLinhas(csv)){const t=l.join(' ');if(!/TURMA\s*:/i.test(t))continue;const g=re=>{const m=t.match(re);return m?norm(m[1]):''};
    out.push({curso:g(/CURSO\s*:\s*([^,]+?)(?=\s*(TURMA|SÉRIE|SERIE|TURNO|$))/i),turma:g(/TURMA\s*:\s*([A-Z0-9_.\-ª ]+?)(?=\s*(SÉRIE|SERIE|TURNO|,|$))/i),serie:g(/S[ÉE]RIE\s*:\s*(\d+)/i),sit:g(/CONSIDERADO\(A\)\s*:\s*([A-ZÇÃÕÁÉÍÓÚ .\/]+)/i)})}return out}
function turmaPrincipal(ents){const ok=ents.filter(e=>!/DIVERSOS/i.test(e.curso)&&!/FUNDAMENTAL/i.test(e.curso));const c=ok.filter(e=>e.sit);return (c.length?c:ok).sort((a,b)=>(+b.serie||0)-(+a.serie||0))[0]||null}
function anosDe(mat){const y=+String(mat).slice(0,4);const ini=y>=1990&&y<=ANO_ATUAL?y:ANO_ATUAL-6;const a=[];for(let x=ini;x<ANO_ATUAL;x++)a.push(x);return a}

/* ---------- pacote guardado no navegador (sobrevive a recarregar a página) ---------- */
const DB='coletor-historico';
const db=()=>new Promise((res,rej)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('arquivos');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function guarda(caminho,blob){const d=await db();await new Promise((res,rej)=>{const t=d.transaction('arquivos','readwrite');t.objectStore('arquivos').put(blob,caminho);t.oncomplete=res;t.onerror=()=>rej(t.error)})}
async function todos(){const d=await db();return new Promise((res,rej)=>{const out=[];const t=d.transaction('arquivos');const c=t.objectStore('arquivos').openCursor();c.onsuccess=()=>{const x=c.result;if(x){out.push([x.key,x.value]);x.continue()}else res(out)};c.onerror=()=>rej(c.error)})}
const FEITOS='coletor.feitos';
function feitos(){try{return JSON.parse(localStorage.getItem(FEITOS)||'{}')}catch(e){return {}}}
function marcaFeito(m,v){const f=feitos();f[m]=v;try{localStorage.setItem(FEITOS,JSON.stringify(f))}catch(e){}}
async function apaga(){try{localStorage.removeItem(FEITOS)}catch(e){}const d=await db();await new Promise(res=>{const t=d.transaction('arquivos','readwrite');t.objectStore('arquivos').clear();t.oncomplete=res})}

/* ---------- ZIP simples (sem compressão), nomes em UTF-8 ---------- */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0};
async function zip(lista){const enc=new TextEncoder(),partes=[],central=[];let pos=0;const d=new Date();
  const hora=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),data=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  for(const [nome,blob] of lista){const n=enc.encode(nome),u=new Uint8Array(await blob.arrayBuffer()),c=crc32(u);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,hora,true);h.setUint16(12,data,true);h.setUint32(14,c,true);h.setUint32(18,u.length,true);h.setUint32(22,u.length,true);h.setUint16(26,n.length,true);h.setUint16(28,0,true);
    partes.push(h,n,u);const cd=new DataView(new ArrayBuffer(46));cd.setUint32(0,0x02014b50,true);cd.setUint16(4,20,true);cd.setUint16(6,20,true);cd.setUint16(8,0x0800,true);cd.setUint16(10,0,true);cd.setUint16(12,hora,true);cd.setUint16(14,data,true);cd.setUint32(16,c,true);cd.setUint32(20,u.length,true);cd.setUint32(24,u.length,true);cd.setUint16(28,n.length,true);cd.setUint32(42,pos,true);
    central.push(cd,n);pos+=30+n.length+u.length}
  const tam=central.reduce((s,x)=>s+(x.byteLength||x.length),0);const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,lista.length,true);e.setUint16(10,lista.length,true);e.setUint32(12,tam,true);e.setUint32(16,pos,true);
  return new Blob([...partes,...central,e],{type:'application/zip'})}
window.__coletorZip=zip;

/* ---------- ficha de matrícula: lida da página aberta pelo secretário ---------- */
const ROT={nome:['Nome'],nascimento:['Data de Nascimento'],nacionalidade:['Nacionalidade'],naturalidade:['Naturalidade'],matricula:['Matrícula','Matricula'],mae:['Nome mãe','Nome Mãe','Nome da Mãe'],pai:['Nome Pai','Nome pai','Nome do Pai'],identidade:['Número do Documento','Numero do Documento'],orgao:['Órgão Emissor','Orgao Emissor'],expedicao:['Data de Expedição','Data de Expedicao']};
function lerFicha(texto){const todosR=Object.values(ROT).flat().concat(['UF Nascimento','Sexo','Cor','CPF','Endereço','Bairro','Município','CEP','Telefone','Celular','E-mail','Certidão','Ano Letivo','Unidade de Ensino','Série','Turno','Modalidade','Tipo']);
  const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');const fim='(?=\\s*(?:'+todosR.map(esc).join('|')+')\\s*:|\\n|$)';const out={};
  for(const [k,rs] of Object.entries(ROT))for(const r of rs){const m=texto.match(new RegExp('(?:^|\\n|\\s)'+esc(r)+'\\s*:\\s*([^\\n]*?)'+fim));if(m&&norm(m[1])){out[k]=norm(m[1]);break}}return out}
async function modoFicha(){const a=lerFicha(document.body.innerText||'');
  const campos=Object.entries(a).map(([k,v])=>`${k}: ${v}`).join('\n');
  if(!a.nome||!a.matricula){alert('Não encontrei o nome e a matrícula nesta página. Abra a ficha do aluno (Imprimir Matrícula) e clique no favorito de novo.');return}
  if(!confirm(`Guardar no pacote os dados desta ficha de matrícula?\n\n${campos}\n\nCPF, endereço e telefone não são guardados.`))return;
  const pasta=seguro(a.nome)+' - '+a.matricula;await guarda('Documentos historicos/'+pasta+'/aluno.json',new Blob([JSON.stringify({app:'coletor-conexao',versao:1,origem:'ficha de matrícula',aluno:a},null,1)],{type:'application/json'}));
  alert('Ficha guardada no pacote: '+pasta+'.\nVolte à aba do Coletor para baixar o ZIP.')}

/* ---------- ficha de matrícula automática ----------
   Mesmo caminho que a pessoa faz: Gestão Escolar > Alunos > matrícula > Dados Escolares > confirmação do último ano > Imprimir Matrícula.
   Tudo numa janela escondida. Na página Alunos o Coletor só carrega o aluno e troca de aba; nunca aperta salvar, confirmar ou transferir. */
function janela(id){let fr=document.getElementById(id);if(!fr){fr=document.createElement('iframe');fr.id=id;fr.style.cssText='position:fixed;left:-10000px;top:0;width:1000px;height:3200px;border:0';document.body.appendChild(fr)}return fr}
function carrega(fr,url,ms){return new Promise(res=>{const t=setTimeout(()=>res(false),ms||30000);fr.onload=()=>{clearTimeout(t);res(true)};if(url)fr.src=url})}
async function esperaAte(fn,ms){const fim=Date.now()+(ms||20000);while(Date.now()<fim){if(parar)return null;try{const v=fn();if(v)return v}catch(e){}await dorme(300)}return null}
async function confirmacaoDoAluno(mat,anoAlvo){const fr=janela('__coletor_aluno');
  if(!await carrega(fr,'/ConexaoEducacao/Academico/Alunos.aspx'))throw new Error('a página Alunos não abriu');
  let d=fr.contentDocument;const vb=d&&d.getElementById('ctl00_cphFormulario_tseAluno_ValueBox');
  if(!vb)throw new SessaoExpirada('a página Alunos não abriu: a sessão do Conexão expirou');
  const recarga=carrega(fr,null,20000);vb.focus();vb.value=mat;vb.dispatchEvent(new Event('change',{bubbles:true}));vb.blur();await recarga;await dorme(Math.max(PAUSA_ATUAL,500));
  const w=fr.contentWindow;if(typeof w.__doPostBack!=='function')throw new Error('não consegui abrir a aba Dados Escolares');
  const recarga2=carrega(fr,null,20000);w.__doPostBack('ctl00$cphFormulario$tab','CLICK:1');await recarga2;
  const linhas=await esperaAte(()=>{const dd=fr.contentDocument;const ls=[...dd.querySelectorAll('tr')].filter(tr=>tr.children.length>=8&&/^\d{6,9}$/.test(norm(tr.children[0].textContent))&&/^(19|20)\d\d$/.test(norm(tr.children[1].textContent)));return ls.length?ls:null},20000);
  if(!linhas)throw new Error('não achei o Histórico de Confirmação de Matrícula');
  const L=linhas.map(tr=>({codigo:norm(tr.children[0].textContent),ano:+norm(tr.children[1].textContent),confirmada:!!(tr.querySelectorAll('input[type=radio]')[0]||{}).checked}));
  const ord=(a,b)=>b.ano-a.ano||(+b.codigo)-(+a.codigo);
  return L.filter(l=>l.ano===anoAlvo&&l.confirmada).sort(ord)[0]||L.filter(l=>l.ano===anoAlvo).sort(ord)[0]||L.filter(l=>l.confirmada&&l.ano<=ANO_ATUAL).sort(ord)[0]||null}
/* PDF da página da ficha: o texto de cada campo no mesmo lugar (Helvetica), em A4 */
const CP1252={'€':0x80,'‚':0x82,'„':0x84,'…':0x85,'–':0x96,'—':0x97,'‘':0x91,'’':0x92,'“':0x93,'”':0x94,'•':0x95,'™':0x99};
const pdfTxt=t=>[...t].map(c=>{const o=c.charCodeAt(0);let b=o<256?o:(CP1252[c]||63);const ch=String.fromCharCode(b);return ch==='('||ch===')'||ch==='\\'?'\\'+ch:ch}).join('');
if(window.__COLETOR_TESTE)window.__coletorPdfDaPagina=d=>pdfDaPagina(d);
function pdfDaPagina(doc){const W0=Math.max(600,doc.documentElement.scrollWidth||800),k=(595-56)/W0,pageH=(842-56)/k;const itens=[];
  const tw=doc.createTreeWalker(doc.body,NodeFilter.SHOW_TEXT);let n;
  while((n=tw.nextNode())){if(!n.textContent.trim())continue;const el=n.parentElement;if(!el)continue;const cs=doc.defaultView.getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||/^(SCRIPT|STYLE)$/.test(el.tagName))continue;
    const sz=parseFloat(cs.fontSize)||12,b=(+cs.fontWeight||400)>=600;const txt=n.textContent;const re=/\S+/g;let m;let linha=null;
    while((m=re.exec(txt))){const r=doc.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const q=r.getBoundingClientRect();if(!q.width)continue;
      if(linha&&Math.abs(linha.y-q.bottom)<2){linha.t+=' '+m[0]}else{if(linha)itens.push(linha);linha={x:q.left,y:q.bottom,t:m[0],sz,b}}}
    if(linha)itens.push(linha)}
  const pags=[];for(const it of itens){const p=Math.floor(it.y/pageH);(pags[p]=pags[p]||[]).push(it)}
  const objs=[],off=[];let out='%PDF-1.4\n';const add=o=>{objs.push(o);return objs.length+2};
  const pageIds=[];const conteudos=pags.map((lista,pi)=>(lista||[]).map(it=>`BT /${it.b?'F2':'F1'} ${(it.sz*k).toFixed(2)} Tf 1 0 0 1 ${(28+it.x*k).toFixed(2)} ${(842-28-(it.y-pi*pageH)*k+it.sz*k*0.2).toFixed(2)} Tm (${pdfTxt(it.t)}) Tj ET`).join('\n'));
  const corpo=[];corpo.push('<< /Type /Catalog /Pages 2 0 R >>');corpo.push(null);corpo.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');corpo.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  for(const c of (conteudos.length?conteudos:[''])){const cid=corpo.length+1;corpo.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);pageIds.push(corpo.length+1);corpo.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`)}
  corpo[1]=`<< /Type /Pages /Kids [${pageIds.map(i=>i+' 0 R').join(' ')}] /Count ${pageIds.length} >>`;
  corpo.forEach((o,i)=>{off.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
  const x=out.length;out+=`xref\n0 ${corpo.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${corpo.length+1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  const u=new Uint8Array(out.length);for(let i=0;i<out.length;i++)u[i]=out.charCodeAt(i)&255;return new Blob([u],{type:'application/pdf'})}
async function fichaDeMatricula(mat,anoAlvo){const c=await confirmacaoDoAluno(mat,anoAlvo);if(!c)throw new Error('nenhuma confirmação de matrícula encontrada');
  const fr=janela('__coletor_ficha');if(!await carrega(fr,'/ConexaoEducacao/Academico/FichaConfirmacao.aspx?Chave='+btoa(c.codigo)))throw new Error('a ficha não abriu');await dorme(400);
  const doc=fr.contentDocument;const dados=lerFicha(doc.body.innerText||'');
  /* conferência: a ficha tem que ser do mesmo aluno */
  if(String(dados.matricula||'').replace(/\D/g,'')!==mat)throw new Error('a ficha aberta não é desta matrícula');
  return {ano:c.ano,pdf:pdfDaPagina(doc),json:new Blob([JSON.stringify({app:'coletor-conexao',versao:1,origem:'ficha de matrícula '+c.ano,aluno:dados},null,1)],{type:'application/json'})}}

if(/FichaConfirmacao\.aspx/i.test(location.pathname)){await modoFicha();return}

/* ---------- painel ---------- */
const host=document.createElement('div');host.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483647';document.body.appendChild(host);
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
:host{all:initial}*{box-sizing:border-box;font-family:system-ui,Segoe UI,Arial,sans-serif}
.p{width:min(400px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:#fff;color:#0b1f4b;border:2px solid #0b1f4b;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.25);padding:14px;font-size:14px;line-height:1.45}
h2{font-size:17px;margin:0 0 2px}small{color:#5b6585}h3{font-size:14px;margin:14px 0 6px}
input,textarea{font:inherit;font-size:14px;padding:7px 9px;border:1px solid #9aa5c4;border-radius:6px;width:100%}input[type=checkbox]{width:auto;margin:0 6px 0 0;vertical-align:-2px}
.abas{display:flex;gap:4px;margin:12px 0 10px;background:#f4f6fb;border-radius:10px;padding:4px}.aba{flex:1;margin:0;border:0;padding:8px 6px;border-radius:8px;background:transparent;font-size:13.5px}.aba.on{background:#0b1f4b;color:#fff}
.rot{display:block;font-weight:600;margin:0 0 6px}.painel textarea{margin-bottom:8px}.mais{margin-top:10px;font-size:13px;color:#5b6585}.mais summary{cursor:pointer}.fim{margin-top:10px;flex-wrap:wrap}.fim button{margin:0}#salvar{flex:1}
.est{margin-top:10px;border-radius:10px;padding:10px 12px;font-size:14px;border:1.5px solid #9aa5c4;background:#f4f6fb}.est b{display:block;font-size:15px}.est.rodando{border-color:#3e5c76;background:#edf2f6}.est.ok{border-color:#2a6f4d;background:#e6f1ea;color:#1d4d36}.est.aviso{border-color:#8a5912;background:#faf0dd;color:#5e3c0b}.est.erro{border-color:#a23d37;background:#f9e8e6;color:#6e2723}
.giro{display:inline-block;width:14px;height:14px;border:2.5px solid #3e5c76;border-top-color:transparent;border-radius:50%;animation:g 0.9s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes g{to{transform:rotate(360deg)}}
.barra{height:8px;background:#dfe3ee;border-radius:99px;overflow:hidden;margin-top:8px}.barra i{display:block;height:100%;width:0;background:#3e5c76;transition:width .3s}.est.ok .barra i{background:#2a6f4d}textarea{min-height:90px}
button{font:inherit;font-weight:600;padding:8px 14px;border-radius:8px;border:1.5px solid #0b1f4b;background:#fff;color:#0b1f4b;cursor:pointer;margin:6px 6px 0 0}button.pri{background:#0b1f4b;color:#fff}button:disabled{opacity:.5;cursor:default}
.row{display:flex;gap:6px;align-items:center}.row input{flex:1}.row button{margin:0}
.res{margin-top:6px}.res div{display:flex;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid #dfe3ee;padding:6px 0}.res button{margin:0;padding:4px 10px}
.log{font-size:12.5px;background:#f4f6fb;border-radius:6px;padding:6px 8px;max-height:140px;overflow:auto;white-space:pre-wrap;margin-top:8px}.nota{font-size:12.5px;color:#5b6585;margin-top:8px}
.x{float:right;border:0;font-size:18px;padding:0 4px;margin:0}</style>
<div class="p"><button class="x" id="fechar" title="Fechar">×</button><h2>Coletor do Conexão</h2><small>versão ${VERSAO} · só leitura · nada sai deste computador</small>
<div class="abas" role="tablist"><button class="aba on" data-aba="nome" role="tab">Por nome</button><button class="aba" data-aba="mat" role="tab">Por matrícula</button><button class="aba" data-aba="varios" role="tab">Vários alunos</button></div>
<div class="painel" data-p="nome"><label class="rot">Nome do aluno</label><div class="row"><input id="nome" placeholder="Ex.: Maria da Silva"><button class="pri" id="buscar">Buscar</button></div><div class="res" id="res"></div></div>
<div class="painel" data-p="mat" hidden><label class="rot">Matrícula do aluno</label><div class="row"><input id="mat1" inputmode="numeric" placeholder="Ex.: 20210000000001"><button class="pri" id="baixar1">Baixar</button></div></div>
<div class="painel" data-p="varios" hidden><label class="rot">Matrículas, uma por linha</label><textarea id="mats" placeholder="20210000000001&#10;20220000000002"></textarea><button class="pri" id="coletar">Baixar de todos</button></div>
<details class="mais"><summary>Mais opções</summary><label style="display:block;margin:6px 0 0;font-size:13px"><input type="checkbox" id="ficha" checked> ficha de matrícula (do último ano do aluno na escola)</label><label style="display:block;margin:6px 0 0;font-size:13px"><input type="checkbox" id="pdf"> FIAs e atas também em PDF (mais lento; o gerador usa o Excel)</label></details>
<div class="est" id="est"><b id="est-t">Pronto para começar</b><span id="est-d">Escolha como procurar o aluno: por nome, por matrícula ou vários de uma vez.</span><div class="barra"><i id="est-b"></i></div></div>
<div class="row fim"><button class="pri" id="salvar">Salvar as pastas no computador</button><button id="zip">ZIP</button><button id="parar" disabled>Parar</button></div>
<div class="log" id="log">Aqui aparece o que o Coletor está fazendo.</div>
<p class="nota">Ficha de matrícula (opcional): abra a ficha do aluno no Conexão (Imprimir Matrícula) e clique no favorito nessa página. · <a href="#" id="limpa">Apagar o que foi baixado</a></p></div>`;
const $=id=>root.getElementById(id);
const log=t=>{const l=$('log');l.textContent+='\n'+t;l.scrollTop=l.scrollHeight};
const nomes=new Map();
/* quadro de situação: girando enquanto trabalha, verde quando termina, laranja/vermelho quando precisa de você */
let relogio=null,inicio=0,tituloOrig=document.title;
const seg=()=>{const t=Math.round((Date.now()-inicio)/1000);return t<60?t+' s':Math.floor(t/60)+' min '+String(t%60).padStart(2,'0')+' s'};
function estado(tipo,titulo,det,pct){const e=$('est');e.className='est '+(tipo||'');$('est-t').innerHTML=(tipo==='rodando'?'<span class="giro"></span>':tipo==='ok'?'✓ ':tipo==='erro'||tipo==='aviso'?'⚠ ':'')+titulo.replace(/</g,'&lt;');$('est-d').textContent=det||'';if(pct!=null)$('est-b').style.width=Math.max(0,Math.min(100,pct))+'%';
  document.title=(tipo==='rodando'?'⏳ Coletando… ':tipo==='ok'?'✓ Terminou · ':tipo==='erro'||tipo==='aviso'?'⚠ ':'')+tituloOrig}
let passo='',alunoAtual='',nAtual=0,nTotal=0;
function situacaoRodando(){estado('rodando',`Coletando… aluno ${nAtual} de ${nTotal}`,`${alunoAtual}${passo?' · '+passo:''} · ${seg()} até agora. Pode deixar a aba aberta.`,nTotal?((nAtual-1)/nTotal)*100:0)}
window.__coletorAberto={mostrar:()=>{host.style.display=''}};
$('fechar').onclick=()=>{host.style.display='none'};
root.querySelectorAll('.aba').forEach(b=>b.onclick=()=>{root.querySelectorAll('.aba').forEach(x=>x.classList.toggle('on',x===b));root.querySelectorAll('.painel').forEach(p=>p.hidden=p.dataset.p!==b.dataset.aba);const f=root.querySelector(`.painel[data-p="${b.dataset.aba}"] input, .painel[data-p="${b.dataset.aba}"] textarea`);if(f)f.focus()});
/* um aluno: baixa na hora, sem perguntar (e refaz se já tinha sido baixado) */
function baixarUm(m,nome){if(nome)nomes.set(m,nome);coletarAgora([m],true)}
$('baixar1').onclick=()=>{const m=$('mat1').value.replace(/\D/g,'');if(m.length<9||m.length>16){estado('aviso','Matrícula incompleta','Digite a matrícula inteira, só os números (de 9 a 16 dígitos).');return}baixarUm(m)};
$('mat1').onkeydown=e=>{if(e.key==='Enter')$('baixar1').click()};
const addMat=(m,n)=>{const t=$('mats');const l=t.value.split(/\n/).map(x=>x.replace(/\D/g,''));if(!l.includes(m))t.value=(t.value.trim()?t.value.trim()+'\n':'')+m;if(n)nomes.set(m,n)};
$('buscar').onclick=async()=>{const n=norm($('nome').value);
  /* matrícula digitada no campo de nome: vai direto para a lista */
  if(/^\d[\d .\-]*$/.test(n)&&n.replace(/\D/g,'').length>=9){const m=n.replace(/\D/g,'');$('nome').value='';$('res').textContent='';baixarUm(m);return}if(n.length<3){log('Digite pelo menos 3 letras do nome.');return}$('buscar').disabled=true;$('res').textContent='Buscando…';
  try{const r=await buscaNome(n);const R=$('res');if(!r.length){R.textContent='Ninguém encontrado com esse nome.';return}
    R.innerHTML=(r.length>1?'<small>Mais de um aluno: confira a matrícula, o nascimento e a mãe.</small>':'')+r.map((a,i)=>`<div><span><b>${a.nome.replace(/</g,'&lt;')}</b><br><small>${a.mat}${a.extra.length?' · '+a.extra.join(' · ').replace(/</g,'&lt;'):''}</small></span><button class="pri" data-i="${i}">Baixar</button></div>`).join('');
    R.querySelectorAll('button').forEach(b=>b.onclick=()=>{const a=r[+b.dataset.i];b.textContent='✓';b.disabled=true;baixarUm(a.mat,a.nome)})}
  catch(e){$('res').textContent='';log('Busca por nome: '+e.message)}finally{$('buscar').disabled=false}};
$('nome').onkeydown=e=>{if(e.key==='Enter')$('buscar').click()};
$('parar').onclick=()=>{parar=true;log('Parando depois do pedido atual…')};
$('limpa').onclick=async e=>{e.preventDefault();if(!confirm('Apagar tudo o que o Coletor baixou neste navegador?'))return;await apaga();cacheAta.clear();log('Apagado.')};
/* salvar direto numa pasta do computador (Chrome e Edge): uma pasta por aluno, já descompactada */
$('salvar').onclick=async()=>{const a=(await todos()).sort((x,y)=>x[0].localeCompare(y[0],'pt'));if(!a.length){estado('aviso','Nada para salvar','Primeiro baixe os documentos de um aluno.');return}
  if(!window.showDirectoryPicker){estado('aviso','Este navegador não salva pastas','Use "Baixar em ZIP", ou abra o Conexão no Chrome ou no Edge.');return}
  let raiz;try{raiz=await window.showDirectoryPicker({id:'historicos',mode:'readwrite',startIn:'downloads'})}catch(e){estado('aviso','Nenhuma pasta escolhida','Clique de novo e escolha onde salvar (por exemplo, Downloads).');return}
  estado('rodando','Salvando as pastas…','Gravando os arquivos na pasta que você escolheu.');let n=0,al=new Set();
  try{for(const [cam,blob] of a){const partes=cam.split('/').slice(1);if(!partes.length)continue;let d=raiz;for(const p of partes.slice(0,-1)){d=await d.getDirectoryHandle(p,{create:true});al.add(p)}
      const fh=await d.getFileHandle(partes.at(-1),{create:true});const w=await fh.createWritable();await w.write(blob);await w.close();n++}
    estado('ok',`${al.size} pasta(s) de aluno salva(s)`,`${n} arquivo(s) gravado(s) na pasta "${raiz.name}". Arraste as pastas no Gerador de Histórico. Depois clique em "Apagar o que foi baixado".`,100);log(`Salvo em "${raiz.name}": ${al.size} pasta(s), ${n} arquivo(s).`)}
  catch(e){estado('erro','Não consegui salvar na pasta',(e.message||e)+'. Use "Baixar em ZIP".')}};
/* camada 8: ZIP em partes de 10 alunos, para não travar o navegador com um arquivo enorme */
$('zip').onclick=async()=>{const a=(await todos()).sort((x,y)=>x[0].localeCompare(y[0],'pt'));if(!a.length){log('Nada baixado ainda.');estado('aviso','Nada para baixar','Primeiro baixe os documentos de um aluno.');return}
  estado('rodando','Montando o ZIP…','Aguarde: o navegador vai perguntar onde salvar ou baixar sozinho.');
  const leia=a.filter(([k])=>/\/LEIA-ME\.txt$/.test(k)),porAluno=new Map();for(const it of a){const p=it[0].split('/');if(p.length<3)continue;if(!porAluno.has(p[1]))porAluno.set(p[1],[]);porAluno.get(p[1]).push(it)}
  const alunos=[...porAluno.keys()],partes=Math.max(1,Math.ceil(alunos.length/10)),dia=new Date().toISOString().slice(0,10);
  for(let i=0;i<partes;i++){const lista=leia.concat(...alunos.slice(i*10,i*10+10).map(k=>porAluno.get(k)));const z=await zip(lista);const u=URL.createObjectURL(z);const l=document.createElement('a');l.href=u;
    l.download=partes>1?`Documentos historicos ${dia} parte ${i+1} de ${partes}.zip`:`Documentos historicos ${dia}.zip`;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),120000);await dorme(800)}
  log(partes>1?`${partes} ZIPs baixados (10 alunos em cada). Arraste todos juntos no Gerador de Histórico.`:'ZIP baixado. Arraste no Gerador de Histórico.');
  estado('ok',partes>1?`${partes} ZIPs baixados`:'ZIP baixado','Veja na pasta Downloads. Arraste no Gerador de Histórico. Depois clique em "Apagar o que foi baixado".',100);log('Depois clique em "Apagar o que foi baixado".')};
$('coletar').onclick=()=>coletarAgora(null,false);
async function coletarAgora(lista,umSo){if(!$('parar').disabled){estado('aviso','Já está coletando','Espere terminar ou clique em Parar.');return}
  /* camada 1: conferir as matrículas antes de começar */
  const linhas=lista||$('mats').value.split(/\n/).map(x=>x.trim()).filter(Boolean);const invalidas=[],vistas=new Set(),mats=[];
  for(const l of linhas){const m=l.replace(/\D/g,'');if(m.length<9||m.length>16||/[A-Za-z]{3,}/.test(l.replace(/;.*/,''))){invalidas.push(l);continue}if(vistas.has(m))continue;vistas.add(m);mats.push(m)}
  if(!mats.length){log('Cole pelo menos uma matrícula válida (só números, de 9 a 16 dígitos).');return}
  const F=feitos();const jaOk=umSo?[]:mats.filter(m=>F[m]&&F[m].status==='ok'),fazer=umSo?mats:mats.filter(m=>!(F[m]&&F[m].status==='ok'));
  if(!umSo&&!confirm(`${mats.length} matrícula(s) válida(s)`+(linhas.length-mats.length-invalidas.length>0?`, ${linhas.length-mats.length-invalidas.length} repetida(s) ignorada(s)`:'')+(invalidas.length?`\nIgnoradas por não parecerem matrícula: ${invalidas.slice(0,5).join(' | ')}${invalidas.length>5?'…':''}`:'')+(jaOk.length?`\n${jaOk.length} já foram coletadas antes e serão puladas.`:'')+`\n\nColetar ${fazer.length} aluno(s) agora?`))return;
  parar=false;for(const id of ['coletar','baixar1','buscar'])$(id).disabled=true;$('parar').disabled=false;const pdf=$('pdf').checked;let sessao=null;
  PAUSA_ATUAL=fazer.length<=3?(TESTE?5:300):PAUSA;
  inicio=Date.now();nTotal=fazer.length;nAtual=0;passo='';clearInterval(relogio);relogio=setInterval(()=>{if(nAtual)situacaoRodando()},1000);
  try{for(const [i,mat] of fazer.entries()){if(parar)break;const arqs=[],feito=[],falta=[];let nome=nomes.get(mat)||'',uaEscola=null,naAta=null;log(`(${i+1}/${fazer.length}) ${nome||mat}`);nAtual=i+1;alunoAtual=nome||'matrícula '+mat;passo='começando';situacaoRodando();
      try{
      for(const ano of anosDe(mat)){if(parar)break;
        for(const per of ['ANUAL','PRIMEIRO','SEGUNDO']){if(parar)break;passo=`procurando a FIA de ${ano}${per==='ANUAL'?'':per==='PRIMEIRO'?' (1º semestre)':' (2º semestre)'}`;situacaoRodando();let r;try{r=await abrir(relFia(ano),[['rptViewer_ctl00_ctl03_txtValue',mat],['rptViewer_ctl00_ctl05_ddValue',String(ano)],['rptViewer_ctl00_ctl07_ddValue',per]])}catch(e){if(e instanceof SessaoExpirada)throw e;if(parar)break;falta.push(`FIA ${ano} ${per}: ${e.message}`);continue}
          if(!r.exp){if(r.erro&&per==='ANUAL')falta.push(`FIA ${ano}: ${r.erro}`);continue}
          const ents=enturmacoes(await exporta(r.exp,'CSV'));if(!ents.length)continue;const tp=turmaPrincipal(ents);if(!tp)continue;
          const na=`FIA ${ano}${per==='ANUAL'?'':per==='PRIMEIRO'?' 1º semestre':' 2º semestre'}${tp.serie?' - '+tp.serie+'ª série':''}${tp.turma?' - turma '+seguro(tp.turma):''}`;
          try{arqs.push([na+'.xlsx',await exportaConferido(r.exp,'EXCELOPENXML')]);if(pdf)arqs.push([na+'.pdf',await exportaConferido(r.exp,'PDF')]);feito.push(na);log('  '+na)}catch(e){if(e instanceof SessaoExpirada)throw e;falta.push(`${na}: ${e.message}`)}
          if(tp.turma){const pa=per==='ANUAL'?'0':per==='PRIMEIRO'?'1':'2';passo=`baixando a ata de ${ano}, turma ${tp.turma}`;situacaoRodando();try{const at=await ata(ano,pa,tp.turma);
              if(at.exp){const nn=nomeNaAta(at.csv,mat);if(nn&&!nome)nome=nn;const na2=matNaAta(at.csv,mat);if(na2===true)naAta=true;else if(na2===false&&naAta==null)naAta=false;if(at.ua&&at.ua.length>=5)uaEscola={ua:at.ua,curto:at.escola};
                const nt=`ARF ${ano}${pa==='0'?'':' '+pa+'º semestre'} - turma ${seguro(tp.turma)}`;arqs.push([nt+'.xlsx',await exportaConferido(at.exp,'EXCELOPENXML')]);if(pdf)arqs.push([nt+'.pdf',await exportaConferido(at.exp,'PDF')]);feito.push(nt)}
              else falta.push(`Ata ${ano} turma ${tp.turma}: ${at.erro} (turma de outra escola?)`)}catch(e){if(e instanceof SessaoExpirada)throw e;falta.push(`Ata ${ano} turma ${tp.turma}: ${e.message}`)}}
          if(per==='ANUAL')break}}
        /* ficha de matrícula do último ano em que o aluno esteve na escola (pelas FIAs baixadas) */
        if(!parar&&$('ficha').checked&&feito.some(x=>x.startsWith('FIA'))){const anos=feito.map(x=>+((x.match(/^(?:FIA|ARF) (\d{4})/)||[])[1]||0)).filter(Boolean);const alvo=Math.max(...anos);
          passo=`abrindo a ficha de matrícula (confirmação de ${alvo})`;situacaoRodando();
          try{const f=await fichaDeMatricula(mat,alvo);arqs.push(['Ficha de Matricula '+f.ano+'.pdf',f.pdf],['aluno.json',f.json]);feito.push('Ficha de matrícula '+f.ano);log('  Ficha de matrícula '+f.ano)}
          catch(e){if(e instanceof SessaoExpirada)throw e;falta.push('ficha de matrícula: '+e.message+' (abra a ficha no Conexão e clique no favorito)')}}
      }catch(e){if(e instanceof SessaoExpirada){sessao=e;break}throw e}
      if(parar)break;
      /* camada 6: o aluno tem que aparecer na ata da própria turma */
      if(naAta===false)falta.push('a matrícula não aparece na ata da turma: confira se é o aluno certo');
      if(!feito.some(x=>x.startsWith('FIA')))falta.push('nenhuma FIA de ensino médio encontrada: confira a matrícula');
      const pasta='Documentos historicos/'+(nome?seguro(nome)+' - ':'')+mat;for(const [n,b] of arqs)await guarda(`${pasta}/${n}`,b);
      if(uaEscola)await guarda(`${pasta}/coletor.json`,new Blob([JSON.stringify({app:'coletor-conexao',versao:1,escola:uaEscola})],{type:'application/json'}));
      /* camada 5: cada aluno terminado fica anotado; se cair, recomeça do próximo */
      marcaFeito(mat,{nome,status:falta.length?'pendente':'ok',feito,falta,em:Date.now()});log(falta.length?`  PENDÊNCIA: ${falta[0]}`:'  ok')}
    if(sessao)log('\nA SESSÃO DO CONEXÃO EXPIROU. Entre de novo no Conexão (pode ser em outra aba), volte aqui e clique de novo em Baixar: ele continua de onde parou. Nada errado foi guardado.');
    /* camada 7: relatório de tudo o que já foi coletado */
    const T=feitos(),lista=Object.entries(T),ok=lista.filter(([,v])=>v.status==='ok'),pend=lista.filter(([,v])=>v.status!=='ok'),faltam=mats.filter(m=>!T[m]);
    const leia=[`Coletor do Conexão ${VERSAO} · ${new Date().toLocaleString('pt-BR')}`,'',`RESUMO: ${ok.length} completo(s), ${pend.length} com pendência`+(faltam.length?`, ${faltam.length} ainda não coletado(s)`:''),
      ...pend.map(([m,v])=>`  PENDENTE: ${v.nome||'(nome não encontrado)'} - ${m}: ${v.falta.join('; ')}`),...faltam.map(m=>`  NÃO COLETADO: ${m}`),'',
      ...lista.flatMap(([m,v])=>[`${v.nome||'(nome não encontrado)'} - ${m}`,...v.feito.map(x=>'  ok: '+x),...v.falta.map(x=>'  FALTA: '+x),'']),'Ficha de matrícula: abra a ficha de cada aluno no Conexão e clique no favorito (opcional).'];
    await guarda('Documentos historicos/LEIA-ME.txt',new Blob([leia.join('\r\n')],{type:'text/plain'}));
    log(`\nRESUMO: ${ok.length} completo(s), ${pend.length} com pendência`+(faltam.length?`, ${faltam.length} ainda não coletado(s)`:'')+'.');for(const [m,v] of pend)log(`  PENDENTE ${v.nome||m}: ${v.falta[0]}`);
    if(!sessao&&!parar)log('Terminado. Clique em Salvar as pastas no computador.');
    clearInterval(relogio);
    if(sessao)estado('erro','A sessão do Conexão expirou',`Entre de novo no Conexão e clique de novo em Baixar: ele continua do aluno em que parou. ${ok.length} já coletado(s).`,(ok.length+pend.length)/Math.max(1,mats.length)*100);
    else if(parar)estado('aviso','Parado por você',`${ok.length+pend.length} de ${mats.length} aluno(s) coletado(s). Clique de novo em Baixar para continuar.`,(ok.length+pend.length)/Math.max(1,mats.length)*100);
    else if(pend.length)estado('aviso',`Terminou em ${seg()}: ${ok.length} completo(s), ${pend.length} com pendência`,'Veja abaixo o motivo de cada pendência. Depois clique em "Salvar as pastas no computador".',100);
    else estado('ok',`Terminou em ${seg()}: ${ok.length} aluno(s) completo(s)`,'Agora clique em "Salvar as pastas no computador" e arraste no Gerador de Histórico.',100)}
  catch(e){clearInterval(relogio);log('Erro: '+e.message+'. O que já foi coletado está guardado; clique de novo em Baixar para continuar.');estado('erro','Parou por um erro',e.message+'. O que já foi coletado está guardado: clique de novo em Baixar para continuar.')}finally{clearInterval(relogio);for(const id of ['coletar','baixar1','buscar'])$(id).disabled=false;$('parar').disabled=true}}
})();

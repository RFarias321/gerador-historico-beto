/* Coletor do Conexão — Gerador de Histórico do Beto
   Roda na aba do Conexão Educação, depois que o secretário entrou com a própria senha.
   - Só LÊ relatórios (FIA e ata). Nunca abre a página de cadastro de alunos nem aperta salvar.
   - Um pedido por vez, com pausa, e botão Parar.
   - Não usa IA, não guarda senha, não envia nada para fora: os arquivos vão do Conexão para este computador.
   - Ficha de matrícula: o secretário abre a ficha (Imprimir Matrícula) e clica no favorito de novo.
   O resultado é um ZIP com uma pasta por aluno, no formato que o gerador aceita. */
(async()=>{
const VERSAO='1.0';
const TESTE=!!window.__COLETOR_TESTE;
if(!/(^|\.)conexao\.educacao\.rj\.gov\.br$/i.test(location.hostname)&&!TESTE){alert('O Coletor só funciona dentro do Conexão Educação, depois do login.');return}
if(window.__coletorAberto&&!/FichaConfirmacao\.aspx/i.test(location.pathname)){window.__coletorAberto.mostrar();return}
const BASE='/ConexaoEducacao/Relatorio/';
const PAUSA=TESTE?5:1500;
const ANO_ATUAL=new Date().getFullYear();
let parar=false;
const dorme=ms=>new Promise(r=>setTimeout(r,ms));
const norm=t=>String(t==null?'':t).replace(/\s+/g,' ').trim();
const html=h=>new DOMParser().parseFromString(h,'text/html');
const seguro=s=>norm(s).replace(/[\\/:*?"<>|]+/g,'-').slice(0,80);

/* ---------- segurança: só endereços de relatório do próprio Conexão ---------- */
function permitido(u){const x=new URL(u,location.origin+BASE);return x.origin===location.origin&&(x.pathname.startsWith(BASE)||/\/Reserved\.ReportViewerWebControl\.axd$/i.test(x.pathname))}
async function pega(u,opt){const x=new URL(u,location.origin+BASE).href;if(!permitido(x))throw new Error('endereço fora dos relatórios (bloqueado por segurança)');
  if(parar)throw new Error('parado');await dorme(PAUSA);const r=await fetch(x,Object.assign({credentials:'include'},opt||{}));if(!r.ok)throw new Error('o Conexão respondeu '+r.status);return r}

/* ---------- relatórios SSRS (ReportViewer) por formulário, sem clicar na tela ---------- */
function dadosForm(doc,esc){const fd=new URLSearchParams();const f=doc.querySelector('form');if(!f)throw new Error('a página do relatório não abriu (a sessão expirou? entre de novo no Conexão)');
  for(const el of f.querySelectorAll('input,select,textarea')){if(!el.name||['submit','image','button','file'].includes(el.type))continue;if((el.type==='checkbox'||el.type==='radio')&&!el.checked)continue;fd.set(el.name,esc[el.id]!=null?esc[el.id]:(el.value||''))}return fd}
async function abrir(report,passos,alvo){const url=BASE+'PageViewer.aspx?report='+encodeURIComponent(report)+'&grp=GESTAO';
  let doc=html(await (await pega(url)).text());const esc={};
  const acao=()=>new URL(doc.querySelector('form').getAttribute('action')||url,location.origin+BASE).href;
  const post=async fd=>html(await (await pega(acao(),{method:'POST',body:fd,headers:{'Content-Type':'application/x-www-form-urlencoded'}})).text());
  for(const [id,v] of passos){const el=doc.getElementById(id);if(!el)return {erro:'campo '+id+' não encontrado'};
    if(el.tagName==='SELECT'){const o=[...el.options].find(o=>typeof v==='function'?v(norm(o.text)):norm(o.text)===String(v));
      if(!o)return {erro:'opção não encontrada',campo:id,opcoes:[...el.options].map(o=>norm(o.text))};esc[id]=o.value;
      if(el.getAttribute('onchange')){const fd=dadosForm(doc,esc);fd.set('__EVENTTARGET',el.name);fd.set('__EVENTARGUMENT','');doc=await post(fd)}}
    else esc[id]=v}
  if(alvo){const el=doc.getElementById(alvo);return {opcoes:el?[...el.options].map(o=>norm(o.text)):[]}}
  const fd=dadosForm(doc,esc);const btn=doc.querySelector('input[type=submit][id^=rptViewer]')||doc.querySelector('input[type=submit]');
  fd.set('__EVENTTARGET','');fd.set('__EVENTARGUMENT','');if(btn)fd.set(btn.name,btn.value);
  const res=(await post(fd)).documentElement.innerHTML;const m=res.match(/[^"'\s]*OpType=Export[^"'\s]*/);if(!m)return {vazio:true};
  return {exp:m[0].replace(/&amp;/g,'&').split('\\/').join('/').split('\\u0026').join('&')}}
async function exporta(exp,fmt){const r=await pega(exp.replace(/Format=[^&]*/,'Format='+fmt));return fmt==='CSV'?r.text():r.blob()}
const csvLinhas=t=>String(t||'').split(/\r?\n/).filter(l=>l.trim()).map(l=>{const out=[];let cur='',q=false;for(let i=0;i<l.length;i++){const c=l[i];if(q){if(c==='"'&&l[i+1]==='"'){cur+='"';i++}else if(c==='"')q=false;else cur+=c}else if(c==='"')q=true;else if(c===','){out.push(cur);cur=''}else cur+=c}out.push(cur);return out});
const placeholder=t=>!t||/^(<|\(|selecione|escolha|todos|todas|--)/i.test(t);

/* ---------- ata: lista de alunos da turma ---------- */
const relAta=ano=>+ano===2020?'Ata_resultados_Finais_2020':+ano===2021?'Ata_resultados_Finais_2021':'Ata_resultados_finais';
const passosAta=(ano,per)=>[['rptViewer_ctl00_ctl03_ddValue',t=>!placeholder(t)],['rptViewer_ctl00_ctl05_ddValue',t=>!placeholder(t)],['rptViewer_ctl00_ctl07_ddValue',t=>!placeholder(t)],['rptViewer_ctl00_ctl09_ddValue',String(ano)],['rptViewer_ctl00_ctl11_ddValue',String(per)]];
async function turmasDoAno(ano,per){const r=await abrir(relAta(ano),passosAta(ano,per),'rptViewer_ctl00_ctl13_ddValue');if(r.erro)throw new Error(r.erro+(r.opcoes?' ('+r.opcoes.slice(0,5).join(', ')+')':''));return r.opcoes.filter(t=>!placeholder(t))}
const cacheAta=new Map();
async function ata(ano,per,turma){const k=ano+'|'+per+'|'+turma;if(cacheAta.has(k))return cacheAta.get(k);
  const r=await abrir(relAta(ano),[...passosAta(ano,per),['rptViewer_ctl00_ctl13_ddValue',t=>t===turma||t.startsWith(turma+'-')]]);
  const v=r.exp?{exp:r.exp,csv:await exporta(r.exp,'CSV')}:{erro:r.erro||'ata vazia'};cacheAta.set(k,v);return v}
function alunosDaAta(csv){const vist=new Map();for(const l of csvLinhas(csv)){const m=l.map(norm).find(c=>/^\d{9,16}$/.test(c));if(!m)continue;
    const nome=l.map(norm).filter(c=>/^[A-Za-zÀ-ÿ' .-]{5,}$/.test(c)&&c.split(' ').length>=2&&!/^(APROVADO|REPROVADO|RETIDO|PROMOVIDO|TRANSFERIDO|ABANDONO)/i.test(c)).sort((a,b)=>b.length-a.length)[0]||'';
    if(!vist.has(m))vist.set(m,{mat:m,nome:nome.toUpperCase()})}return [...vist.values()]}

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
async function apaga(){const d=await db();await new Promise(res=>{const t=d.transaction('arquivos','readwrite');t.objectStore('arquivos').clear();t.oncomplete=res})}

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
if(/FichaConfirmacao\.aspx/i.test(location.pathname)){await modoFicha();return}

/* ---------- painel ---------- */
const host=document.createElement('div');host.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483647';document.body.appendChild(host);
const root=host.attachShadow({mode:'open'});
root.innerHTML=`<style>
:host{all:initial}*{box-sizing:border-box;font-family:system-ui,Segoe UI,Arial,sans-serif}
.p{width:min(420px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:#fff;color:#0b1f4b;border:2px solid #0b1f4b;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.25);padding:14px;font-size:14px;line-height:1.45}
h2{font-size:17px;margin:0 0 2px}small{color:#5b6585}h3{font-size:14px;margin:12px 0 6px}
label{display:block;margin:6px 0}input,select,textarea{font:inherit;font-size:14px;padding:6px 8px;border:1px solid #9aa5c4;border-radius:6px}textarea{width:100%;min-height:60px}
button{font:inherit;font-weight:600;padding:7px 12px;border-radius:8px;border:1.5px solid #0b1f4b;background:#fff;color:#0b1f4b;cursor:pointer;margin:4px 4px 0 0}button.pri{background:#0b1f4b;color:#fff}button:disabled{opacity:.5;cursor:default}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.lista{max-height:180px;overflow:auto;border:1px solid #dfe3ee;border-radius:6px;padding:4px 8px}
.log{font-size:12.5px;background:#f4f6fb;border-radius:6px;padding:6px 8px;max-height:150px;overflow:auto;white-space:pre-wrap}.aviso{background:#fff4e0;border-radius:6px;padding:6px 8px;font-size:12.5px}
.x{float:right;border:0;font-size:18px;padding:0 4px;margin:0}</style>
<div class="p"><button class="x" id="fechar" title="Fechar">×</button><h2>Coletor do Conexão</h2><small>versão ${VERSAO} · só leitura · nada sai deste computador</small>
<h3>1. Alunos</h3>
<div class="row"><label>Ano <input id="ano" size="5" value="${ANO_ATUAL-1}"></label><label>Período <select id="per"><option value="0">anual</option><option value="1">1º semestre</option><option value="2">2º semestre</option></select></label><button id="turmas">Listar turmas</button></div>
<div class="row"><select id="turma" hidden></select><button id="carrega" hidden>Carregar alunos da ata</button></div>
<label>ou cole as matrículas (uma por linha; pode pôr ; e o nome)<textarea id="cola" placeholder="20230000000001;NOME DO ALUNO"></textarea></label>
<div class="lista" id="lista" hidden></div>
<h3>2. Coletar</h3>
<label><input type="checkbox" id="pdf" checked> baixar também em PDF (além do Excel)</label>
<div class="row"><button class="pri" id="coletar">Coletar FIAs e atas</button><button id="parar" disabled>Parar</button></div>
<div class="log" id="log">Pronto. Um relatório por vez, com pausa de ${PAUSA/1000} s.</div>
<h3>3. Ficha de matrícula (um clique por aluno)</h3>
<div class="aviso">Abra a ficha do aluno no Conexão (Imprimir Matrícula) e clique no favorito de novo nessa página. O Coletor guarda só os dados que o histórico usa, sem CPF, endereço e telefone.</div>
<h3>4. Pacote</h3><div id="pac">…</div>
<div class="row"><button class="pri" id="zip">Baixar ZIP</button><button id="limpa">Apagar pacote</button></div>
<div class="aviso" style="margin-top:8px">O ZIP tem dados pessoais de alunos: guarde em pasta de acesso restrito e apague o pacote depois.</div></div>`;
const $=id=>root.getElementById(id);
const log=t=>{const l=$('log');l.textContent+='\n'+t;l.scrollTop=l.scrollHeight};
async function pacote(){const a=await todos();const alunos=new Set(a.map(([k])=>k.split('/')[1]).filter(Boolean));$('pac').textContent=a.length?`${a.length} arquivo(s) de ${alunos.size} aluno(s) guardado(s) neste navegador.`:'Pacote vazio.';return a}
window.__coletorAberto={mostrar:()=>{host.style.display='';pacote()}};
$('fechar').onclick=()=>{host.style.display='none'};
let alunos=[];
function mostraLista(){const L=$('lista');L.hidden=!alunos.length;L.innerHTML=alunos.map((a,i)=>`<label><input type="checkbox" data-i="${i}" checked> ${a.nome?a.nome.replace(/</g,'&lt;'):'(sem nome)'} <small>${a.mat}</small></label>`).join('')}
$('turmas').onclick=async()=>{parar=false;$('turmas').disabled=true;try{log('Buscando as turmas…');const t=await turmasDoAno($('ano').value.trim(),$('per').value);const s=$('turma');s.innerHTML=t.map(x=>`<option>${x.replace(/</g,'&lt;')}</option>`).join('');s.hidden=!t.length;$('carrega').hidden=!t.length;log(t.length?`${t.length} turma(s).`:'Nenhuma turma nesse ano e período.')}catch(e){log('Erro: '+e.message)}finally{$('turmas').disabled=false}};
$('carrega').onclick=async()=>{parar=false;$('carrega').disabled=true;try{const turma=$('turma').value.split('-')[0];log('Gerando a ata da turma '+turma+'…');const r=await ata($('ano').value.trim(),$('per').value,turma);if(r.erro)throw new Error(r.erro);
    alunos=alunosDaAta(r.csv);mostraLista();log(alunos.length?`${alunos.length} aluno(s) na ata. Desmarque quem não precisa.`:'Não encontrei alunos nessa ata.')}catch(e){log('Erro: '+e.message)}finally{$('carrega').disabled=false}};
$('cola').oninput=()=>{alunos=$('cola').value.split(/\n/).map(l=>l.split(/[;\t]/)).map(([m,n])=>({mat:norm(m).replace(/\D/g,''),nome:norm(n).toUpperCase()})).filter(a=>a.mat.length>=9);mostraLista()};
$('parar').onclick=()=>{parar=true;log('Parando depois do pedido atual…')};
$('limpa').onclick=async()=>{if(!confirm('Apagar todos os arquivos guardados pelo Coletor neste navegador?'))return;await apaga();cacheAta.clear();log('Pacote apagado.');pacote()};
$('zip').onclick=async()=>{const a=(await pacote()).sort((x,y)=>x[0].localeCompare(y[0],'pt'));if(!a.length){log('O pacote está vazio.');return}
  const z=await zip(a);const u=URL.createObjectURL(z);const l=document.createElement('a');l.href=u;l.download=`Documentos historicos ${new Date().toISOString().slice(0,10)}.zip`;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);log('ZIP baixado. Arraste no Gerador de Histórico.')};
$('coletar').onclick=async()=>{const sel=[...root.querySelectorAll('#lista input:checked')].map(c=>alunos[+c.dataset.i]);if(!sel.length){log('Escolha os alunos primeiro.');return}
  parar=false;$('coletar').disabled=true;$('parar').disabled=false;const pdf=$('pdf').checked;const leia=[`Coletor do Conexão ${VERSAO} · ${new Date().toLocaleString('pt-BR')}`,''];
  try{for(const [i,a] of sel.entries()){if(parar)break;const pasta='Documentos historicos/'+(a.nome?seguro(a.nome)+' - ':'')+a.mat;const feito=[],falta=[];log(`(${i+1}/${sel.length}) ${a.nome||a.mat}`);
      for(const ano of anosDe(a.mat)){if(parar)break;
        for(const per of ['ANUAL','PRIMEIRO','SEGUNDO']){if(parar)break;let r;try{r=await abrir(relFia(ano),[['rptViewer_ctl00_ctl03_txtValue',a.mat],['rptViewer_ctl00_ctl05_ddValue',String(ano)],['rptViewer_ctl00_ctl07_ddValue',per]])}catch(e){if(parar)break;falta.push(`FIA ${ano} ${per}: ${e.message}`);continue}
          if(!r.exp){if(r.erro&&per==='ANUAL')falta.push(`FIA ${ano}: ${r.erro}`);continue}
          const ents=enturmacoes(await exporta(r.exp,'CSV'));if(!ents.length){continue}
          const tp=turmaPrincipal(ents);if(!tp){continue}
          const nomeArq=`FIA ${ano}${per==='ANUAL'?'':per==='PRIMEIRO'?' 1º semestre':' 2º semestre'}${tp.serie?' - '+tp.serie+'ª série':''}${tp.turma?' - turma '+seguro(tp.turma):''}`;
          await guarda(`${pasta}/${nomeArq}.xlsx`,await exporta(r.exp,'EXCELOPENXML'));if(pdf)await guarda(`${pasta}/${nomeArq}.pdf`,await exporta(r.exp,'PDF'));feito.push(nomeArq);log('  '+nomeArq);
          if(tp.turma){const pa=per==='ANUAL'?'0':per==='PRIMEIRO'?'1':'2';try{const at=await ata(ano,pa,tp.turma);if(at.exp){const na=`ARF ${ano}${pa==='0'?'':' '+pa+'º semestre'} - turma ${seguro(tp.turma)}`;
              await guarda(`${pasta}/${na}.xlsx`,await exporta(at.exp,'EXCELOPENXML'));if(pdf)await guarda(`${pasta}/${na}.pdf`,await exporta(at.exp,'PDF'));feito.push(na)}else falta.push(`Ata ${ano} turma ${tp.turma}: ${at.erro} (turma de outra escola?)`)}catch(e){falta.push(`Ata ${ano} turma ${tp.turma}: ${e.message}`)}}
          if(per==='ANUAL')break}}
      leia.push(`${a.nome||'(sem nome)'} - ${a.mat}`,...feito.map(x=>'  ok: '+x),...falta.map(x=>'  FALTA: '+x),'  ficha de matrícula: abra a ficha no Conexão e clique no favorito','')}
    leia.push(parar?'Coleta interrompida pelo botão Parar.':'Coleta terminada.');
    await guarda('Documentos historicos/LEIA-ME.txt',new Blob([leia.join('\r\n')],{type:'text/plain'}));log(parar?'Parado.':'Terminado. Agora a ficha de matrícula de cada aluno, ou já baixe o ZIP.')}
  catch(e){log('Erro: '+e.message)}finally{$('coletar').disabled=false;$('parar').disabled=true;pacote()}};
pacote();
})();

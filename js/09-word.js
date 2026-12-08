/* Gerador de Histórico do Beto — histórico em Word (.docx) e "Exportar tudo" (pasta do aluno em ZIP)
   O Word é montado a partir da mesma folha do Excel e do PDF: as mesmas colunas, células mescladas, bordas,
   letras e alinhamentos, numa tabela editável. Nada sai do computador. */

const _wx=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
const W_BORDA={thin:[4,'single'],hair:[2,'single'],medium:[12,'single'],thick:[18,'single'],double:[6,'double'],dotted:[4,'dotted'],dashed:[4,'dashed'],mediumDashed:[8,'dashed'],dashDot:[4,'dotDash'],mediumDashDot:[8,'dotDash'],dashDotDot:[4,'dotDotDash'],slantDashDot:[8,'dotDash']};

function docxDoHistorico(sheet){
  const sp=sheet.spec,nc=sp.lastcol,styles=sp.styles;
  const c0=2,c1=nc-1,r0=2,r1=Math.max(2,sheet.rows.length-1);           // área de impressão: B2 até a penúltima coluna e linha
  const cwPt=c=>{const k=sp.cols.find(q=>c>=q.min&&c<=q.max);return Math.round((k?k.width:8.43)*7)*0.75};
  const largura=11906-2*567;                                             // A4 em twips, margens de 1 cm
  let total=0;for(let c=c0;c<=c1;c++)total+=cwPt(c)*20;
  /* cabe numa folha: escala pela largura e pela altura (A4 menos 1 cm de cada lado), com folga para a medida das letras no Word */
  let altura=0;for(let r=2;r<=Math.max(2,sheet.rows.length-1);r++)altura+=((sheet.rows[r-1]||{}).ht||15)*20;
  const f=Math.min(1,largura/total,(16838-2*567)*0.96/altura);
  const grade=[];for(let c=c0;c<=c1;c++)grade.push(Math.round(cwPt(c)*20*f));
  /* células por posição, e mesclas */
  const cel=new Map();sheet.rows.forEach((row,i)=>{for(const x of row.cells)cel.set((i+1)+':'+x.c,x)});
  const dono=new Map();for(const m of sheet.merges)for(let r=m[1];r<=m[3];r++)for(let c=m[0];c<=m[2];c++)dono.set(r+':'+c,m);
  const est=(r,c)=>{const x=cel.get(r+':'+c);return x?styles[x.s]:null};
  const borda=(lado,s)=>{const b=s&&s.border&&s.border[lado];if(!b)return `<w:${lado} w:val="nil"/>`;const [sz,v]=W_BORDA[b[0]]||W_BORDA.thin;return `<w:${lado} w:val="${v}" w:sz="${sz}" w:space="0" w:color="${(b[1]||'000000').slice(-6)}"/>`};
  const nome={l:'left',r:'right',t:'top',b:'bottom'};
  const run=(t,ft,sz)=>{const parts=String(t).split('\n');return parts.map((p,i)=>`<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>${ft.b?'<w:b/>':''}${ft.i?'<w:i/>':''}${ft.u?'<w:u w:val="single"/>':''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>${i?'<w:br/>':''}<w:t xml:space="preserve">${_wx(p)}</w:t></w:r>`).join('')};
  const halfPt=pt=>Math.max(8,Math.round(pt*f*2));
  let temLogo=false;const linhas=[];
  for(let r=r0;r<=r1;r++){
    const row=sheet.rows[r-1]||{cells:[]};const alt=Math.round((row.ht||15)*20*f);
    /* posições da linha: cada mescla é uma posição; texto sem quebra "invade" as células vazias vizinhas, como no Excel */
    const vazia=c=>{if(dono.get(r+':'+c))return false;const x=cel.get(r+':'+c);if(!x)return true;const v=x.val;return (v==null||v==='')&&!(v&&v.logo)};
    const temTexto=x=>x&&x.val!=null&&x.val!==''&&!(x.val&&x.val.logo);
    const pos=[];for(let c=c0;c<=c1;c++){const m=dono.get(r+':'+c);if(m){if(c!==Math.max(m[0],c0))continue;pos.push({c,span:Math.min(m[2],c1)-Math.max(m[0],c0)+1,m})}else pos.push({c,span:1,m:null})}
    const largPos=q=>grade.slice(q.c-c0,q.c-c0+q.span).reduce((a,b)=>a+b,0)/20-4;
    const largTexto=(t,st)=>String(t).length*((String(t)===String(t).toUpperCase()?0.6:0.5)+(st.font.b?0.04:0))*st.font.sz*f;
    for(let k=0;k<pos.length;k++){const q=pos[k];if(q.m||q.morta)continue;const x=cel.get(r+':'+q.c);if(!temTexto(x))continue;const st=styles[x.s];if(st.wrap)continue;
      const isNum=typeof x.val==='number'||(x.val&&x.val.f!==undefined);if(isNum)continue;   /* número não invade a vizinha (no Excel vira ###) */
      const txt=x.val&&x.val.runs?x.val.runs.map(z=>z.t).join(''):fmtVal(x.val,st);if(/\n/.test(txt)||largTexto(txt,st)<=largPos(q))continue;  /* só quando não cabe */
      const h=st.h||'left';
      if(h==='left'||h==='general'&&!isNum){while(k+1<pos.length&&!pos[k+1].m&&vazia(pos[k+1].c)){q.span+=pos[k+1].span;pos[k+1].morta=true;pos.splice(k+1,1)}}
      else if(h==='center'||h==='centerContinuous'){let lado=0;for(let g=0;g<6;g++){if(lado===0&&k+1<pos.length&&!pos[k+1].m&&vazia(pos[k+1].c)){q.span+=pos[k+1].span;pos.splice(k+1,1)}else if(lado===1&&k-1>=0&&!pos[k-1].m&&!pos[k-1].morta&&vazia(pos[k-1].c)&&pos[k-1].span===1){q.c=pos[k-1].c;q.span+=1;pos.splice(k-1,1);k--}lado=1-lado}}
      else if(h==='right'||h==='general'){while(k-1>=0&&!pos[k-1].m&&!pos[k-1].morta&&vazia(pos[k-1].c)&&pos[k-1].span===1){q.c=pos[k-1].c;q.span+=1;pos.splice(k-1,1);k--}}}
    const tcs=[];
    for(const q of pos){const c=q.c,m=q.m;let span=q.span,vm='';
      if(m&&m[3]>m[1])vm=r===Math.max(m[1],r0)?'<w:vMerge w:val="restart"/>':'<w:vMerge/>';
      const x=m?cel.get(m[1]+':'+m[0]):(cel.get(r+':'+c)&&temTexto(cel.get(r+':'+c))?cel.get(r+':'+c):(cel.get(r+':'+(c+span-1))||cel.get(r+':'+c)));
      const st=x?styles[x.s]:styles[0];
      /* bordas: de cada lado, a célula que está naquele lado da área */
      const sL=est(r,c),sR=est(r,c+span-1),sT=m?est(m[1],c):est(r,c),sB=m?est(m[3],c):est(r,c);
      const bds=`<w:tcBorders>${borda('l',sL).replace('<w:l ','<w:left ')}${borda('t',sT).replace('<w:t ','<w:top ')}${borda('r',sR).replace('<w:r ','<w:right ')}${borda('b',sB).replace('<w:b ','<w:bottom ')}</w:tcBorders>`;
      const w=grade.slice(c-c0,c-c0+span).reduce((a,b)=>a+b,0);
      const fill=st&&st.fill&&/^[0-9A-F]{6,8}$/i.test(st.fill)?`<w:shd w:val="clear" w:color="auto" w:fill="${st.fill.slice(-6)}"/>`:'';
      const va=st&&st.v==='center'?'center':st&&st.v==='top'?'top':'bottom';
      let corpo='';const vazio=vm==='<w:vMerge/>';
      if(!vazio&&x){const val=x.val;
        if(val&&val.logo){temLogo=true;const hEmu=Math.round((m?(m[3]-m[1]+1):1)*(row.ht||15)*f*12700*0.95),wEmu=Math.round(hEmu*0.79);
          corpo=`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${wEmu}" cy="${hEmu}"/><wp:docPr id="1" name="Brasao"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="brasao.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${wEmu}" cy="${hEmu}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`}
        else if(val&&val.runs){corpo=val.runs.filter(q=>q.t).map(q=>run(q.t,{b:q.f.b??st.font.b,i:q.f.i??st.font.i,u:st.font.u},halfPt(q.f.sz??st.font.sz))).join('')}
        else{const t=fmtVal(val,st);if(t!==''){let hp=halfPt(st.font.sz);
            /* texto sem quebra que não cabe na célula: letra menor até caber (Calibri: ~0,5 da altura por letra) */
            if(!st.wrap&&!t.includes('\n')){const larg=w/20-4,prop=(t===t.toUpperCase()?0.6:0.5)+(st.font.b?0.04:0),precisa=t.length*prop*hp/2;if(precisa>larg)hp=Math.max(10,Math.floor(hp*larg/precisa))}
            corpo=run(t,st.font,hp)}}}
      const isNum=x&&(typeof x.val==='number'||(x.val&&x.val.f!==undefined));
      const jc=(st&&st.h)||(isNum?'right':'left');const jw={center:'center',right:'right',left:'left',centerContinuous:'center',justify:'both',general:isNum?'right':'left'}[jc]||'left';
      const tam=x&&!(x.val&&x.val.logo)?halfPt(st.font.sz):16;
      tcs.push(`<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span>1?`<w:gridSpan w:val="${span}"/>`:''}${vm}${bds}${fill}<w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="40" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tcMar>${st&&!st.wrap?'<w:noWrap/>':''}<w:vAlign w:val="${va}"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="${jw}"/><w:rPr><w:sz w:val="${tam}"/></w:rPr></w:pPr>${corpo}</w:p></w:tc>`)}
    linhas.push(`<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${alt}" w:hRule="exact"/></w:trPr>${tcs.join('')}</w:tr>`)}
  const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body><w:tbl><w:tblPr><w:tblW w:w="${grade.reduce((a,b)=>a+b,0)}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="40" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grade.map(g=>`<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid>${linhas.join('')}</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p><w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return {doc,temLogo}}

async function makeDocx(sheet){
  const {doc,temLogo}=docxDoHistorico(sheet);const z=new JSZip();
  z.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
  z.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
  z.file('docProps/core.xml',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Histórico escolar</dc:title><dc:creator>Gerador de Histórico</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0,19)}Z</dcterms:created></cp:coreProperties>`);
  z.file('word/document.xml',doc);
  z.file('word/_rels/document.xml.rels',`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${temLogo?'<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/brasao.png"/>':''}</Relationships>`);
  if(temLogo&&LOGO_URL)z.file('word/media/brasao.png',LOGO_URL.split(',')[1],{base64:true});
  return z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})}

const nomeArquivoAluno=()=>(state.aluno.nome||'aluno').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9]+/g,'_').replace(/^_|_$/g,'');
const nomePasta=()=>String(state.aluno.nome||'ALUNO').replace(/[\\/:*?"<>|]+/g,'-').trim()+(state.aluno.matricula?' - '+String(state.aluno.matricula).replace(/\D/g,''):'');

async function baixarWord(){if(!READY)return;const btn=$('#dl-word');btn.disabled=true;
  try{const blob=await makeDocx(buildSheet(state));const fn=`Historico_${state.mode==='eja'?'EJA':'Regular'}_${nomeArquivoAluno()}.docx`;await saveBlob(fn,blob);logEmissao('Histórico (Word)');setStatus('Word salvo: '+fn+'. Ele pode ser editado; confira antes de assinar.')}
  catch(e){console.error(e);setStatus('Não foi possível gerar o Word: '+(e.message||e),true)}finally{btn.disabled=false}}

/* uma pasta com o nome do aluno: o histórico em PDF, Word e Excel, e a subpasta com os documentos usados */
async function exportarTudo(){if(!READY)return;const btn=$('#dl-tudo');btn.disabled=true;setStatus('Montando a pasta do aluno…');
  try{const sheet=buildSheet(state);const base=`Historico_${state.mode==='eja'?'EJA':'Regular'}_${nomeArquivoAluno()}`;const pasta=nomePasta();const z=new JSZip();
    z.file(`${pasta}/${base}.pdf`,await makePdf(sheet).arrayBuffer());z.file(`${pasta}/${base}.xlsx`,await (await makeXlsx(sheet)).arrayBuffer());z.file(`${pasta}/${base}.docx`,await (await makeDocx(sheet)).arrayBuffer());
    const usados=new Set();let n=0;
    for(const f of files){if(!f||f.example||!f.src||!f.src.buf)continue;let nm=String(f.name||'documento').replace(/[\\/:*?"<>|]+/g,'-');while(usados.has(nm))nm=nm.replace(/(\.[^.]+)?$/,' (2)$1');usados.add(nm);z.file(`${pasta}/Documentos do aluno/${nm}`,f.src.buf.slice(0));n++}
    /* Chrome e Edge: grava a pasta direto, descompactada; senão (ou se a pessoa cancelar), baixa em ZIP */
    if(window.showDirectoryPicker&&window.top===window.self&&!window.__SEM_PASTA){let raiz=null;try{raiz=await window.showDirectoryPicker({id:'historicos',mode:'readwrite',startIn:'downloads'})}catch(e){}
      if(raiz){let n2=0;for(const [cam,ent] of Object.entries(z.files)){if(ent.dir)continue;const partes=cam.split('/');let d=raiz;for(const p of partes.slice(0,-1))d=await d.getDirectoryHandle(p,{create:true});
          const w=await (await d.getFileHandle(partes.at(-1),{create:true})).createWritable();await w.write(await ent.async('blob'));await w.close();n2++}
        logEmissao('Pasta do aluno (PDF, Word, Excel e documentos)');setStatus(`Pasta "${pasta}" salva em "${raiz.name}": histórico em PDF, Word e Excel e ${n} documento(s) em "Documentos do aluno". Tem dados pessoais: guarde em pasta restrita.`);return}}
    const blob=await z.generateAsync({type:'blob',compression:'DEFLATE'});await saveBlob(`${pasta}.zip`,blob);logEmissao('Pasta do aluno (PDF, Word, Excel e documentos)');
    setStatus(`Pasta do aluno salva: ${pasta}.zip, com o histórico em PDF, Word e Excel e ${n} documento(s) na subpasta "Documentos do aluno". Tem dados pessoais: guarde em pasta restrita.`)}
  catch(e){console.error(e);setStatus('Não foi possível montar a pasta: '+(e.message||e),true)}finally{btn.disabled=false}}

document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button');if(!b)return;
  if(b.id==='dl-word')guard('xlsx',()=>baixarWord());else if(b.id==='dl-tudo')guard('xlsx',()=>exportarTudo())});

/* botão "Baixar do Conexão": abre o Conexão numa aba nova e lembra o passo a passo.
   O navegador não deixa um site abrir o painel dentro de outro site: o painel abre pelo favorito. */
document.addEventListener('click',async e=>{const b=e.target&&e.target.closest&&e.target.closest('#btn-coletor');if(!b)return;
  const PAG='https://rfarias321.github.io/gerador-historico-beto/coletor.html';
  const r=await askModal(`<h3>Baixar os documentos do Conexão</h3><ol style="margin:0 0 8px;padding-left:20px;line-height:1.6"><li>Clique em <b>Abrir o Conexão</b>: ele abre numa aba nova.</li><li>Entre com o seu usuário, senha e o código da imagem.</li><li>Clique no favorito <b>Coletor do Conexão</b> na barra de favoritos.</li><li>No painel, procure o aluno <b>por nome</b>, <b>por matrícula</b> ou <b>vários de uma vez</b> e clique em Baixar.</li><li>Clique em <b>Salvar as pastas no computador</b> e arraste a pasta do aluno aqui no passo 1.</li></ol><p class="hint">Ainda não tem o favorito, ou ele mostra uma versão antiga? Clique em <b>Instalar o favorito</b>.</p>`,
    [{label:'Instalar o favorito',value:'inst'},{label:'Fechar',value:null},{label:'Abrir o Conexão',value:'abrir',primary:true}],{wide:true});
  if(r==='abrir')window.open('https://conexao.educacao.rj.gov.br/','_blank','noopener');else if(r==='inst')window.open(PAG,'_blank','noopener')});

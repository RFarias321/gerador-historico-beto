/* página do Coletor do Conexão: monta o favorito (bookmarklet) a partir do código do repositório */
{
let codigo='';
const fav=document.getElementById('fav'),info=document.getElementById('fav-info');
fetch('coletor/coletor-conexao.js').then(r=>{if(!r.ok)throw new Error(r.status);return r.text()}).then(t=>{codigo=t;
  fav.href='javascript:'+encodeURIComponent(t);const v=(t.match(/const VERSAO='([^']+)'/)||[])[1];info.textContent='versão '+(v||'?')+' · arraste para a barra de favoritos'})
  .catch(()=>{info.textContent='não consegui carregar o código. Recarregue a página.'});
fav.addEventListener('click',e=>{e.preventDefault();info.textContent='Não clique aqui: arraste o botão para a barra de favoritos e clique nele dentro do Conexão.'});
document.getElementById('copiar').addEventListener('click',async()=>{const i=document.getElementById('copiar-info');try{await navigator.clipboard.writeText(codigo);i.textContent='Código copiado.'}catch(e){i.textContent='Não consegui copiar. Abra coletor/coletor-conexao.js e copie à mão.'}});
}

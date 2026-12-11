'use strict';
const get = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
let docs = [], tab = '', limit = 30, loaded = false;
const groups = [['주담대','주택담보대출','담보대출'],['전월세','임대차','전세','월세'],['주간보고','위클리','주간','weekly'],['먼슬리','월간','monthly'],['집값','매매가격','주택가격','아파트값'],['사업계획','사업기획','중장기계획'],['타운홀','타운홀미팅','townhall'],['워크숍','워크샵','워크쇼프'],['우리사주','사주조합'],['이사회','거버넌스','지배구조'],['실사','바이릿지','볼트온'],['권리조사','권원조사'],['실적','손익','영업수익','매출'],['갱신','재계약']];
const norm = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const words = s => s.normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
function variants(t) { const term=t.replace(/(관련된|관련|자료를|보고서를|파일을|에대한)$/u,'')||t; return [...new Set([term,...groups.filter(g=>g.includes(term)).flat()])]; }
function rank(d, query) {
 const tokens=words(query).filter(w=>!['자료','자료를','대해','관련','대한','찾아줘','파일','내용','검색'].includes(w));
 let score=0;
 for(const word of tokens){ let best=0; for(const t of variants(word)){ if(d.nt.includes(t))best=Math.max(best,t===word?12:8);else if(d.nb.includes(t))best=Math.max(best,t===word?5:3); } if(!best)return -1;score+=best; }
 return score;
}
function paint(){
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
 get('brief').hidden=!!tab&&tab!=='Weekly'; get('heading').textContent=tab==='사업기획'?'사업기획':tab?'주주사 '+tab:'전체 자료';
 get('gate').hidden=loaded; get('lock').hidden=!loaded;
 const query=get('q').value.trim(), fmt=get('format').value;
 const rows=docs.filter(d=>(!tab||d.category===tab)&&(!fmt||fmt===d.ext)).map(d=>[d,rank(d,query)]).filter(r=>r[1]>=0).sort((a,b)=>b[1]-a[1]||b[0].date.localeCompare(a[0].date)||a[0].title.localeCompare(b[0].title,'ko'));
 get('count').textContent=loaded?(rows.length?'검색 가능한 자료 '+rows.length+'건':'일치하는 자료가 없습니다. 다른 검색어나 분류를 선택해 주세요.'):'';
 get('list').replaceChildren();get('more').hidden=rows.length<=limit;
 for(const [d] of rows.slice(0,limit)){const row=el('article','','row'),info=el('div','','info');row.append(el('span',d.ext,'type'),info);info.append(el('div',d.title,'name'),el('div',[d.category,d.date,d.location].filter(Boolean).join(' · '),'meta'));
 let shown=d.desc;
 if(query){const terms=words(query).flatMap(variants);let snippet=(d.sections||[]).find(x=>terms.some(t=>norm(x).includes(t)));if(snippet){let pos=Math.max(0,...terms.map(t=>snippet.toLowerCase().indexOf(t)));shown=(pos>65?'…':'')+snippet.slice(Math.max(0,pos-60),pos+92);}}
 if(shown)info.append(el('p',shown,'match'));
 const a=el('a',d.packed?'원본 ZIP':d.id?'다운로드':'기사 보기','link');a.href=d.id?'https://chatgpt.com/api/library/files/'+encodeURIComponent(d.id)+'/download':d.url;a.target='_blank';a.rel='noopener noreferrer';row.append(a);get('list').append(row);}
}
async function unlock(raw){
 const key=raw.trim();if(!/^[0-9a-f]{64}$/i.test(key))throw Error('올바른 열람키 파일을 선택해 주세요.');
 const bytes=Uint8Array.from(key.match(/../g),x=>parseInt(x,16)), cryptoKey=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt']);
 async function part(name){const response=await fetch('/reports/'+name,{cache:'no-store'});if(!response.ok)throw Error('자료 목록을 불러올 수 없습니다.');
 const buffer=new Uint8Array(await response.arrayBuffer());let plain;
 try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:buffer.slice(0,12)},cryptoKey,buffer.slice(12));}catch{throw Error('열람키가 이 자료실과 일치하지 않습니다.');}
 const stream=new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'));return await new Response(stream).json();}
 const manifest=await fetch("/reports/catalog.json",{cache:"no-store"});if(!manifest.ok)throw Error("자료 목록을 읽을 수 없습니다.");const chunks=await manifest.json();
 const [blocks,links]=await Promise.all([Promise.all(chunks.map(part)),part("files.bin")]);const catalog=blocks.flat().map(d=>d.asset===undefined?d:{...d,id:typeof links[d.asset]==='string'?links[d.asset]:links[d.asset]?.id,packed:links[d.asset]?.packed});if(catalog.some(d=>!d.id&&!d.url))throw Error("자료 링크를 불러올 수 없습니다.");
 docs=catalog.map(d=>({...d,nt:norm([d.title,d.category,d.desc,d.location].join(' ')),nb:norm(d.sections.join(' '))}));
 loaded=true;try{sessionStorage.setItem('report-key',key);if(get('remember').checked)localStorage.setItem('report-key',key);}catch{}get('error').textContent='';paint();
}
function section(value){tab=value;limit=30;paint();}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>section(b.dataset.tab));
get('reset').onclick=()=>{get('q').value='';get('format').value='';section('');};
get('lock').onclick=()=>{sessionStorage.removeItem('report-key');localStorage.removeItem('report-key');docs=[];loaded=false;get('key').value='';paint();};
get('q').oninput=get('format').onchange=()=>{limit=30;paint();};
get('more').onclick=()=>{limit+=30;paint();};
get('key').onchange=async e=>{try{await unlock(await e.target.files[0].text());}catch(err){get('error').textContent=err.message;}};
async function briefs(){
 try{const r=await fetch('/reports/weekly.json',{cache:'no-store'});if(!r.ok)throw Error();const {reports}=await r.json();
 for(const [i,b] of reports.slice().sort((a,b)=>b.date.localeCompare(a.date)).entries()){const details=el('details','');details.open=i===0;details.append(el('summary',b.title),el('p',b.period));
 for(const item of b.items){details.append(el('strong',item.category),el('p',item.text));if(/^https?:\/\//.test(item.url)){const a=el('a',item.source);a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}}get('issues').append(details);}
 }catch{get('issues').textContent='주간 브리핑을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';}
}
paint();briefs();try{const k=sessionStorage.getItem('report-key')||localStorage.getItem('report-key');if(k)unlock(k).catch(e=>get('error').textContent=e.message);}catch{}

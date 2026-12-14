'use strict';
const get = id => document.getElementById(id);
const el = (tag, text, cls) => { const n = document.createElement(tag); n.textContent = text; if (cls) n.className = cls; return n; };
let docs = [], tab = '', loaded = false;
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
const topics = {
 임원회의: ['안건요약','회의자료','참고자료'],
 Weekly: ['주간보고', '작성 양식', '동향 기사'],
 Monthly: ['실적', '실적 외', '통합·구분 미표기', '양식·근거자료', '원본 ZIP'],
 사업기획: ['타운홀미팅', '내부 워크숍', '스톤 워크숍', 'C-Level 워크숍', '사업계획', 'IR', '시장지표·전망']
};
topics['조직문화']=['대상자','운영결과','인력현황'];
const fileLabels = {DOCX:'워드',WEBP:'이미지',PPTX:'PPT', PPT:'PPT', PDF:'PDF', XLSX:'엑셀', XLS:'엑셀', ZIP:'ZIP', 기사:'기사'};
const categoryName = k => ['임원회의','사업기획','조직문화'].includes(k) ? k : '주주사 '+k;
let subtype='', format='', month='';
function classify(d){
 if(d.category==='조직문화')return d.sub;
 const n=norm(d.title);
 if(d.category==='임원회의')return /안건|요약/.test(n)?'안건요약':/참고|별첨/.test(n)?'참고자료':'회의자료';
 if(d.category==='Weekly')return d.ext==='기사'?'동향 기사':/양식/.test(n)?'작성 양식':'주간보고';
 if(d.category==='Monthly'){
  if(d.ext==='ZIP')return '원본 ZIP';
  if(/실적외|실적제외|비재무/.test(n))return '실적 외';
  if(/실적|손익/.test(n))return '실적';
  if(/양식/.test(d.title+d.location)||/재적현황/.test(n))return '양식·근거자료';
  return '통합·구분 미표기';
 }
 if(/스톤|스톤데이|stoneday|stonepe/.test(n))return '스톤 워크숍';
 if(/타운홀|townhall/.test(n))return '타운홀미팅';
 if(/clevel/.test(n)&&/워크샵|워크숍|workshop/.test(n))return 'C-Level 워크숍';
 if(/워크샵|워크숍|workshop/.test(n))return '내부 워크숍';
 if(/시장지표|경제산업전망/.test(n))return '시장지표·전망';
 if(/refineir|투자자설명/.test(n))return 'IR';
 return '사업계획';
}
function coverDate(d){
 if(!['주간보고','실적','실적 외','통합·구분 미표기'].includes(d.kind))return '';
 const cover=(d.sections[0]||'').split(/일\s*자\s*[:：]|작성자/)[0].replace(/\s/g,'');
 const m=cover.match(/(20\d\d)[.년/-](\d{1,2})[.월/-](\d{1,2})(?!\d)/);
 if(!m)return '';
 const s=m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0');
 return Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)?s:'';
}
function describe(d){
 d.kind=classify(d);d.fileType=fileLabels[d.ext]||d.ext;
 const cover=coverDate(d);
 d.period=cover||d.date||'';
 d.basis=d.category==='임원회의'?'회의일':d.category==='조직문화'&&d.period.length===4?'자료 연도':cover?'표지 보고일':d.period.length===10?'자료 기준일':d.period?'자료 월':'';
 d.nt=norm([d.title,d.category,d.desc,d.location,d.kind,d.fileType,d.date,d.period].join(' '));
 d.nb=norm(d.sections.join(' '));
 return d;
}
function prepareCatalog(catalog){
 const records=catalog.map(describe);
 const confirmed=new Map();
 const key=d=>[d.category,d.date].join('|');
 for(const d of records){
  if(d.basis!=='표지 보고일'||d.date.length!==10)continue;
  if(!confirmed.has(key(d)))confirmed.set(key(d),new Set());
  confirmed.get(key(d)).add(d.period);
 }
 for(const d of records){
  const related=confirmed.get(key(d));
  if(d.kind==='주간보고'&&d.basis==='자료 기준일'&&related?.size===1){
   d.period=[...related][0];d.basis='같은 파일 기준일의 보고 회차';d.nt+=norm(d.period);
  }
 }
 return records;
}
function button(text, action, selected){
 const b=el('button',text);b.type='button';b.addEventListener('click',action);
 if(selected!==undefined)b.setAttribute('aria-pressed',String(selected));
 return b;
}
function closeMenus(){
 document.querySelectorAll('.pop').forEach(p=>p.hidden=true);
 document.querySelectorAll('.navTrigger').forEach(b=>b.setAttribute('aria-expanded','false'));
}
function deepCulture(){
 const m=location.hash.match(/^#culture(?:\/(people|results|hr|draw|annual))?(?:\/(0?[1-9]|1[0-2]))?$/);
 if(!m)return false;
 tab='조직문화';subtype=({people:'대상자',results:'운영결과',hr:'인력현황',draw:'대상자',annual:'운영결과'})[m[1]]||'';format='';month='';get('q').value='';Culture.route(['draw','annual'].includes(m[1])?m[1]:'compare',subtype,Number(m[2])||0);return true;
}
function deepMeeting(){
 if(location.hash!=='#executive')return false;
 tab='임원회의';subtype='';format='';month='';get('q').value='';return true;
}
function choose(category, kind=''){
 if(category==='임원회의') history.replaceState(null,'',location.pathname+location.search+'#executive');
 else if(location.hash==='#executive')history.replaceState(null,'',location.pathname+location.search);
 if(category==='조직문화')Culture.route('compare',kind,0);
 if(location.hash==='#disclosure'||location.hash.startsWith('#culture')||location.hash==='#office-game')history.replaceState(null,'',location.pathname+location.search);
 tab=category;subtype=kind;month='';format='';get('q').value='';closeMenus();paint();
}
function initNav(){
 get('nav-game').addEventListener('click',closeMenus);
 for(const [cat,kinds] of Object.entries(topics)){
  const wrap=el('div','','navgroup'),pop=el('div','','pop'),trigger=el('button',categoryName(cat),'navTrigger');
  trigger.dataset.tab=cat;trigger.setAttribute('aria-expanded','false');pop.hidden=true;
  function open(){closeMenus();pop.hidden=false;trigger.setAttribute('aria-expanded','true');}
  trigger.onclick=()=>{choose(cat);open();};
  wrap.onpointerenter=e=>{if(e.pointerType==='mouse')open();};
  wrap.onpointerleave=e=>{if(e.pointerType==='mouse'&&!wrap.contains(document.activeElement))closeMenus();};
  wrap.onfocusout=e=>{if(!wrap.contains(e.relatedTarget))closeMenus();};
  pop.append(button(categoryName(cat)+' 전체',()=>choose(cat)),...kinds.map(k=>button(cat==='조직문화'&&k!=='인력현황'?'오픈토크런치 · '+k:k,()=>{choose(cat,k);get('heading').scrollIntoView({block:'start'});})));
  wrap.append(trigger,pop);get('nav').insertBefore(wrap,get('nav-game'));
  if(cat==='사업기획'){const b=el('button','공시','navTrigger');b.type='button';b.dataset.tab='공시';b.onclick=()=>{closeMenus();if(location.hash!=='#disclosure')location.hash='disclosure';else paint()};get('nav').insertBefore(b,get('nav-game'));}
 }
 document.addEventListener('click',e=>{if(!get('nav').contains(e.target))closeMenus();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){const b=document.querySelector('.navTrigger[aria-expanded="true"]');closeMenus();if(b)b.focus();}});
}
function fileRow(d,query){
 const row=el('article','','row'),info=el('div','','info');
 row.append(el('span',d.fileType,'type'),info);info.append(el('div',d.title,'name'));
 const meta=[d.period&&d.basis+' '+d.period,d.date!==d.period&&d.date&&'자료 기준 '+d.date,d.location].filter(Boolean).join(' · ');if(meta)info.append(el('div',meta,'meta'));
 if(query){const terms=words(query).flatMap(variants);const snippet=d.sections.find(s=>terms.some(t=>norm(s).includes(t)));if(snippet){const at=Math.max(0,...terms.map(t=>snippet.toLowerCase().indexOf(t)));info.append(el('p',(at>64?'…':'')+snippet.slice(Math.max(0,at-60),at+90),'match'));}}
 const a=el('a',d.packed?'원본 ZIP':d.id?'다운로드':'기사 보기','link');
 a.href=d.id?'https://chatgpt.com/api/library/files/'+encodeURIComponent(d.id)+'/download':d.url;
 a.target='_blank';a.rel='noopener noreferrer';const titleLink=a.cloneNode(false);titleLink.className='file-title';titleLink.textContent=d.title;if(d.category==='임원회의'&&d.id){const owner=el('a','원본 열기','clink');owner.href='https://chatgpt.com/library?file_id='+encodeURIComponent(d.id)+'&account_id=personal';owner.target='_blank';owner.rel='noopener noreferrer';info.append(owner);titleLink.href=owner.href}
 if(d.category==='조직문화'){Culture.attach(a,d);Culture.attach(titleLink,d);if(!d.parts){const owner=el('a','보관함에서 열기','clink');owner.href='https://chatgpt.com/library?file_id='+encodeURIComponent(d.id)+'&account_id=personal';owner.target='_blank';owner.rel='noopener noreferrer';info.append(owner)}}info.firstChild.replaceChildren(titleLink);row.append(a);return row;
}
function drawGroup(parent,title,rows,query,expanded){
 const box=el('details','','folder');box.open=expanded;
 const summary=el('summary','');summary.append(el('strong',title),el('span',rows.length+'개','meta'));box.append(summary);
 const types=[...new Set(rows.map(d=>d.fileType))];
 for(const t of types.sort((a,b)=>Object.values(fileLabels).indexOf(a)-Object.values(fileLabels).indexOf(b))){
  const area=el('section','','filegroup');area.append(el('h4',t==='기사'?'기사':t+' 파일'));
  for(const d of rows.filter(d=>d.fileType===t))area.append(fileRow(d,query));box.append(area);
 }
 parent.append(box);
}
function paint(){
 const disclosure=location.hash==='#disclosure';get('disclosure').hidden=!disclosure;document.body.classList.toggle('disclosure-open',disclosure);
 if(disclosure){Disclosure.show();document.querySelectorAll('.navTrigger').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab==='공시')));return;}
 document.querySelectorAll('.navTrigger').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===tab)));
 get('brief').hidden=!!tab&&tab!=='Weekly';get('heading').textContent=tab?categoryName(tab):'전체 자료';
 get('gate').hidden=loaded;get('lock').hidden=!loaded;get('facets').hidden=!loaded;
 document.querySelector('.hero p').textContent=tab==='임원회의'?'회의일이나 안건명으로 임원회의 자료를 검색하세요.':'임원회의, 주주사 보고, 사업기획, 조직문화 자료를 한곳에서 찾아보세요.';
 get('monthLabel').firstChild.textContent=tab==='임원회의'?'회의 월 ':'보고 월 ';
 document.querySelector('.hero h1').textContent=tab==='임원회의'?'임원회의 자료실':tab==='조직문화'?'조직문화 자료실':'주주사 보고 자료실';
 const q=get('q').value.trim();
 const home=!tab&&!q;
 document.body.classList.toggle('work-home',home);get('diary').hidden=!home;get('doc-area').hidden=home;get('home-lock').hidden=!loaded;get('home-access').hidden=!home||loaded;
 const gateParent=home?get('home-access'):get('doc-area');
 if(get('gate').parentElement!==gateParent)gateParent.insertBefore(get('gate'),home?null:get('culture'));
 if(home){get('count').textContent='';get('list').replaceChildren();Culture.render(get('culture'),false,'','','','');return}
 const candidates=docs.filter(d=>(!tab||d.category===tab)&&(!subtype||d.kind===subtype));
 get('subtypes').replaceChildren();
 if(tab)for(const k of ['',...topics[tab]])get('subtypes').append(button(k||'전체 분류',()=>{subtype=k;month='';if(tab==='조직문화')Culture.route('compare',k,0);paint();},k===subtype));
 get('formats').replaceChildren();
 for(const t of ['',...new Set(Object.values(fileLabels))])get('formats').append(button(t||'모든 형식',()=>{format=t;paint();},t===format));
 const months=[...new Set(candidates.map(d=>d.period.slice(0,7)).filter(Boolean))].sort().reverse();
 get('monthLabel').hidden=!loaded||!['임원회의','Weekly','Monthly','조직문화'].includes(tab);
 get('month').replaceChildren(new Option('전체 기간',''),...months.filter(m=>m.length===7).map(m=>new Option(m,m)));get('month').value=month;
 const rows=candidates.filter(d=>(!format||d.fileType===format)&&(!month||d.period.startsWith(month))).map(d=>[d,rank(d,q)]).filter(x=>x[1]>=0)
 .sort((a,b)=>b[1]-a[1]||b[0].period.localeCompare(a[0].period)||a[0].title.localeCompare(b[0].title,'ko')).map(x=>x[0]);
 get('count').textContent=loaded?(rows.length?'자료 '+rows.length+'건':'일치하는 자료가 없습니다.'):'';
 Culture.render(get('culture'),loaded&&tab==='조직문화',subtype,month,q,format);
 const list=get('list');list.replaceChildren();
 for(const cat of tab?[tab]:Object.keys(topics)){
  const catRows=rows.filter(d=>d.category===cat);if(!catRows.length)continue;
  if(!tab)list.append(el('h3',categoryName(cat),'cat-title'));
  for(const k of topics[cat]){
   const files=catRows.filter(d=>d.kind===k);if(!files.length)continue;
   if(cat==='임원회의'||['주간보고','실적','실적 외','통합·구분 미표기'].includes(k)){
    list.append(el('h3',k,'sub-title'));
    const dates=[...new Set(files.map(d=>d.period))].sort().reverse();
    for(const [i,date] of dates.entries()){
     const batch=files.filter(d=>d.period===date);
     const label=[cat,k==='주간보고'?'':k,date?date.replaceAll('-','.'):'날짜 미표기'].filter(Boolean).join(' · ');
     drawGroup(list,label,batch,q,!!q||!!month||!!format||i===0);
    }
   }else drawGroup(list,k,files,q,!!tab||!!q||!!format);
  }
 }
}
async function unlock(raw){
 const key=raw.trim();if(!/^[0-9a-f]{64}$/i.test(key))throw Error('올바른 열람키 파일을 선택해 주세요.');
 const bytes=Uint8Array.from(key.match(/../g),x=>parseInt(x,16)), cryptoKey=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['decrypt','encrypt']);
 async function part(name){const response=await fetch('/reports/'+name,{cache:'no-store'});if(!response.ok)throw Error('자료 목록을 불러올 수 없습니다.');
 const buffer=new Uint8Array(await response.arrayBuffer());let plain;
 try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:buffer.slice(0,12)},cryptoKey,buffer.slice(12));}catch{throw Error('열람키가 이 자료실과 일치하지 않습니다.');}
 const stream=new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'));return await new Response(stream).json();}
 const manifest=await fetch("/reports/catalog.json",{cache:"no-store"});if(!manifest.ok)throw Error("자료 목록을 읽을 수 없습니다.");const chunks=await manifest.json();
 const [blocks,links]=await Promise.all([Promise.all(chunks.map(part)),part("files.bin")]);const catalog=blocks.flat().map(d=>d.asset===undefined?d:{...d,id:typeof links[d.asset]==='string'?links[d.asset]:links[d.asset]?.id,packed:links[d.asset]?.packed});if(catalog.some(d=>!d.id&&!d.url))throw Error("자료 링크를 불러올 수 없습니다.");
 const [cultureData,work]=await Promise.all([part('culture.bin'),part('work/diary.bin')]);WeeklyPpt.open(cryptoKey,work);await Culture.open(cultureData,cryptoKey);docs=prepareCatalog([...catalog,...cultureData.docs]);
 loaded=true;deepCulture();try{sessionStorage.setItem('report-key',key);if(get('remember').checked)localStorage.setItem('report-key',key);}catch{}get('error').textContent='';paint();
}
initNav();Diary.init();
get('monthly-forms').onclick=()=>choose('Monthly','양식·근거자료');get('template-dl').onclick=()=>WeeklyPpt.action(null);get('home-lock').onclick=()=>get('lock').click();
get('reset').onclick=()=>choose('');
get('month').onchange=()=>{month=get('month').value;paint();};
get('q').oninput=paint;
get('lock').onclick=()=>{sessionStorage.removeItem('report-key');localStorage.removeItem('report-key');Culture.lock();WeeklyPpt.lock();docs=[];loaded=false;get('key').value='';paint();};
get('key').onchange=async e=>{try{await unlock(await e.target.files[0].text());}catch(err){get('error').textContent=err.message;}};
function jeonseBox(b){
 const box=el('section','','jeonse-box');box.setAttribute('aria-label','전세시장 동향');box.append(el('h3','전세시장 동향'),el('small',b.title+' · '+b.period));
 const fields=['전세가격','전세 거래량','전세자금대출'];
 for(const label of fields){const x=(Array.isArray(b.jeonse)?b.jeonse:[]).find(i=>i.label===label);
 const row=el('div','','jeonse-line');row.append(el('strong',label),el('p',x?.text||'이번 회차에 확인된 신규 자료 없음'));
 if(x?.source&&/^https:\/\//.test(x.url||'')){const a=el('a',x.source);a.href=x.url;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}box.append(row);}return box;}
async function briefs(){
 try{const r=await fetch('/reports/weekly.json',{cache:'no-store'});if(!r.ok)throw Error();const {reports}=await r.json();
 const finalDates=new Set(reports.filter(x=>x.stage!=='preview').map(x=>x.reportDate||x.date));
 const visible=reports.filter(x=>x.stage!=='preview'||!finalDates.has(x.reportDate)).sort((a,b)=>(b.reportDate||b.date).localeCompare(a.reportDate||a.date)||b.date.localeCompare(a.date));get('issues').replaceChildren();
 for(const [i,b] of visible.entries()){const details=el('details','');details.open=i===0;details.append(el('summary',b.title),el('p',b.period));if(i===0)get('issues').append(jeonseBox(b));else if(b.jeonse)details.append(jeonseBox(b));if(b.items&&['정부정책','대출시장','임대차시장','매매시장'].every(c=>b.items.some(x=>x.category.replace(/\s/g,'')===c&&Array.isArray(x.slideLines)))){const dl=button((b.stage==='preview'?'사전본':'이번 회차')+' Weekly PPT 다운로드',()=>WeeklyPpt.action(b));dl.className='weekly-dl';details.append(dl)}
 for(const item of b.items){details.append(el('strong',item.category));if(item.headingRows&&item.slideLines){const section=el('div','');section.style.margin='6px 0 16px';item.slideLines.forEach((line,i)=>{const head=item.headingRows.includes(i),node=el('div',line);node.style.cssText='line-height:1.6;color:'+(head?'#0000ff;font-weight:700;margin-top:8px':'#000;font-weight:400');section.append(node)});for(const src of item.sources||[{label:item.source,url:item.url}]){if(!/^https:\/\//.test(src.url))continue;const link=el('a',src.label);link.href=src.url;link.target='_blank';link.rel='noopener noreferrer';link.style.cssText='display:inline-block;margin-right:12px;font-size:12px;color:#000';section.append(link)}details.append(section);continue}details.append(el('p',item.text));if(/^https?:\/\//.test(item.url)){const a=el('a',item.source);a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';details.append(a);}}get('issues').append(details);}
 }catch{get('issues').textContent='주간 브리핑을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';}
}
window.addEventListener('hashchange',()=>{deepMeeting()||deepCulture();paint()});deepMeeting()||deepCulture();paint();briefs();try{const k=sessionStorage.getItem('report-key')||localStorage.getItem('report-key');if(k)unlock(k).catch(e=>get('error').textContent=e.message);}catch{}

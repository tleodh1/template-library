'use strict';
const Culture=(()=>{
 const node=(tag,txt='',cls='')=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
 const btn=(txt,fn,cls='')=>{const b=node('button',txt,cls);b.type='button';b.onclick=fn;return b};
 const box=(root,name)=>{const s=node('div','','cultbox');s.append(node('h3',name));root.append(s);return s};
 const table=(headers,rows)=>{const wrap=node('div','','scroller'),t=node('table','','ctable'),h=t.createTHead().insertRow();for(const v of headers){const c=node('th',v);c.scope='col';h.append(c)}const b=t.createTBody();for(const row of rows){const tr=b.insertRow();for(const v of row){const c=tr.insertCell();if(v?.nodeType)c.append(v);else c.textContent=v??'—'}}wrap.append(t);return wrap};
 const label=(t,input)=>{const l=node('label',t);l.append(input);return l};
 const csv=(file,rows)=>{const esc=v=>{let x=String(v??'');if(/^\s*[=+@-]/.test(x))x="'"+x;return '"'+x.replaceAll('"','""')+'"'};save(file,new Blob(['\uFEFF'+rows.map(r=>r.map(esc).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))};
 function save(file,blob){const u=URL.createObjectURL(blob),a=node('a');a.href=u;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 let data,key,saved={},selected=0,viewYear=0,screen='compare',lastKind=null,pick='',preview=[],draftFilter='',excluded='',size=4,message='',storageError='',gen=0,epoch=0;
 const storage='refine-lunch-draws-v1';const b64=b=>btoa(Array.from(new Uint8Array(b),n=>String.fromCharCode(n)).join(''));const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 async function seal(x){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(x)));return {v:1,iv:b64(iv),ct:b64(ct)}}
 async function unseal(s){if(!s||s.v!==1)throw Error();const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(s.iv)},key,un64(s.ct));const o=JSON.parse(new TextDecoder().decode(raw));if(!o||Array.isArray(o)||typeof o!=='object')throw Error();for(const [m,a] of Object.entries(o)){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||!Array.isArray(a)||a.some(p=>!p||typeof p.name!=='string'||typeof p.team!=='string'))throw Error()}return o}
 function lock(){gen++;epoch++;data=null;key=null;saved={};lastKind=null;selected=0;viewYear=0;screen='compare';pick='';draftFilter='';excluded='';preview=[];message='';storageError=''}
 async function open(x,k){lock();let generation=gen;key=k;data=x;viewYear=x.year;try{const s=localStorage.getItem(storage);if(s){const value=await unseal(JSON.parse(s));if(generation===gen)saved=value}}catch{storageError='저장 명단을 열 수 없습니다. 백업을 불러오거나 이 기기의 저장 공간을 확인해 주세요.'}}
 function attach(a,d){if(!d.parts)return a;const handle=async e=>{e.preventDefault();if(a.dataset.busy==='1'||!key)return;const original=a.textContent;a.dataset.busy='1';const g=gen,k=key;try{const parts=await Promise.all(d.parts.map(async n=>{const r=await fetch('/reports/lunch/'+encodeURIComponent(n));if(!r.ok)throw Error();return new Uint8Array(await r.arrayBuffer())}));const bytes=new Uint8Array(parts.reduce((n,b)=>n+b.length,0));let pos=0;for(const b of parts){bytes.set(b,pos);pos+=b.length}const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},k,bytes.slice(12));if(g!==gen)return;const mime=d.ext==='XLSX'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/vnd.openxmlformats-officedocument.wordprocessingml.document';save(d.title,new Blob([raw],{type:mime}))}catch{if(g===gen){a.removeEventListener('click',handle);a.textContent='원본 보관함에서 열기';a.href='https://chatgpt.com/library?file_id='+encodeURIComponent(d.id)+'&account_id=personal'}}finally{delete a.dataset.busy}};a.addEventListener('click',handle);return a}
 const link=(d,t)=>{const a=node('a',t||d.title,'clink');a.href='https://chatgpt.com/api/library/files/'+encodeURIComponent(d.id)+'/download';a.target='_blank';a.rel='noopener noreferrer';return attach(a,d)};
 function reshow(){paint()}
 function annual(root){const s=box(root,'연간 결과보고 자료');const all=Object.entries(data.issues).flatMap(([m,x])=>x.map(i=>({...i,m:+m})));const counts=Object.entries(data.people).reduce((n,[,a])=>n+a.length,0);s.append(node('p','운영자료 '+Object.keys(data.issues).length+'개월 · 직원 참여 기록 '+counts+'명 · 안건 '+all.length+'건. 4~9월은 통합 후속조치, 이후는 각 월 보고서의 처리 결과입니다.','cultnote'));
 const annualDoc=data.docs.find(d=>d.title.includes('연간 결과보고'));if(annualDoc)s.append(link(annualDoc,'연간 결과보고 기초자료 ↓ 엑셀'));
 s.append(btn('안건 전체 CSV',()=>csv('오픈토크런치 '+data.year+'년 안건별 처리현황.csv',[['월','분류','주제','안건','직원 요청','보고서 처리 상태','결과·후속 조치','근거'],...all.map(x=>[x.m+'월',x.family,x.topic,x.title,x.request,x.state,x.result,x.basis])])));
 const topics=new Map();for(const x of all){const k=x.topic;if(!topics.has(k))topics.set(k,[]);topics.get(k).push(x)}const repeats=[...topics.entries()].filter(([,items])=>new Set(items.map(x=>x.m)).size>1).sort((a,b)=>b[1].length-a[1].length);if(repeats.length){const det=node('details','','cult-detail');det.append(node('summary','여러 달에 나온 같은 주제'),table(['주제','제안 월','보고서상 처리 상태'],repeats.map(([t,a])=>[t,a.map(i=>i.m+'월').join(' · '),[...new Set(a.map(i=>i.state))].join(' · ')])));s.append(det)}
 }
 function rosterTable(people,planned=false){
  const t=node('table','','lunch-roster'),caption=t.createCaption();caption.textContent=planned?'선정 확정자 명단':'실제 참가자 명단';caption.className='roster-sr';
  const head=t.createTHead().insertRow();for(const title of ['부서','직급','이름']){const th=node('th',title);th.scope='col';head.append(th)}
  const body=t.createTBody();for(const p of people){const r=body.insertRow(),d=r.insertCell();d.append(node('span',p.team||p.registeredTeam||'미기재'));
   if(!planned&&p.team&&p.registeredTeam&&p.team!==p.registeredTeam)d.append(node('span','참여 현황표 · '+p.registeredTeam,'roster-source'));
   if(planned&&p.secondary)d.append(node('span','겸직 · '+p.secondary,'roster-source'));
   r.insertCell().textContent=p.grade||'미기재';r.insertCell().textContent=p.name||'미기재'}
  return t
 }
 function rosterOverview(root,filter,query){
  const s=box(root,viewYear+'년 월별 참가자');s.classList.add('lunch-roster-panel');
  const years=[...new Set([data.year,...Object.keys(saved).map(k=>Number(k.slice(0,4)))])].sort((a,b)=>b-a);
  if(years.length>1&&!filter){const sel=node('select');for(const y of years)sel.append(new Option(y+'년',y));sel.value=viewYear;sel.onchange=()=>{viewYear=Number(sel.value);selected=0;reshow()};s.append(label('비교 연도',sel))}
  const tokens=query.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  const matches=p=>{const text=[p.team,p.registeredTeam,p.grade,p.name,p.secondary].filter(Boolean).join(' ').normalize('NFKC').toLowerCase().replace(/\s/g,'');return tokens.every(t=>text.includes(t))};
  const grid=node('div','','lunch-months'),empty=[];let total=0,months=0;
  const info=node('p','','cultnote');info.setAttribute('role','status');s.append(info,node('p','부서는 해당 월 자료, 직급은 참여 현황표 기준입니다. 두 자료의 부서 표기가 다르면 현황표 소속을 함께 표시합니다.','cultnote'),grid);
  for(let m=12;m>=1;m--){if(filter&&m!==Number(filter.slice(-2)))continue;
   const ps=viewYear===data.year?data.people[m]:null, chosen=saved[viewYear+'-'+String(m).padStart(2,'0')],participants=(ps||[]).filter(matches),planned=(chosen||[]).filter(matches);
   if(!ps&&!chosen){empty.unshift(m);continue}if(tokens.length&&!participants.length&&!planned.length)continue;
   const card=node('section','','lunch-month');card.setAttribute('aria-label',m+'월 참가 현황');
   const header=node('div','','roster-heading'),heading=node('h4',m+'월');header.append(heading,node('span',ps?(participants.length+'명 참여'):'참석 미확인','cult-pill'));card.append(header);
   if(participants.length){card.append(rosterTable(participants));months++;total+=participants.length}
   if(planned.length){card.append(node('p','선정 확정 · 실제 참석 미확인','roster-source'),rosterTable(planned,true))}
   const details=btn(m+'월 상세 보기',()=>{selected=m;reshow();document.getElementById('lunch-month-detail')?.scrollIntoView({block:'start'})});details.className='roster-more';card.append(details);grid.append(card)
  }
  info.textContent=(tokens.length?'검색 결과 · ':'')+months+'개월 · 직원 참가 기록 '+total+'명';
  if(!grid.children.length)s.append(node('p',tokens.length?'일치하는 참가자가 없습니다.':'이 기간에는 등록된 참가 명단이 없습니다.','cultnote'));
  if(empty.length&&!tokens.length)s.append(node('p','참가 기록 미등록 · '+empty.map(m=>m+'월').join(', '),'cultnote'));
  if(selected&&!tokens.length)monthDetail(root,selected,'대상자')
 }
 function monthDetail(root,m,kind){const s=box(root,m+'월 '+(kind==='대상자'?'대상자':'운영결과'));s.id='lunch-month-detail';
 const rows=viewYear===data.year?data.people[m]||[]:[],items=viewYear===data.year?data.issues[m]||[]:[],chosen=saved[viewYear+'-'+String(m).padStart(2,'0')];
 if(kind==='대상자'&&chosen){s.append(node('small','선정 확정 · 실제 참여 미확인'),table(['성명','선정 시 소속','기록 직급'],chosen.map(p=>[p.name,p.team,p.grade])),btn('확정 명단 CSV',()=>csv('오픈토크런치 '+String(viewYear).slice(-2)+'년 '+m+'월 대상자.csv',[['성명','부서','직급','상태'],...chosen.map(p=>[p.name,p.team,p.grade,'선정 확정'])])))}
 if(kind==='운영결과'&&rows.length)s.append(node('h4','참가자 '+rows.length+'명'),rosterTable(rows));
 if(kind==='대상자'){if(rows.length){s.append(rosterTable(rows),node('p','월별 원문에서 소속을 확인할 수 없는 경우 참여 현황표의 기재 내용을 표시합니다. 참석 임원은 직원 집계에서 제외했습니다.','cultnote'));if(m===9)s.append(node('p','9월은 참여 현황표 기준입니다. 9월 명단이라는 파일은 본문 일정이 10월이어서 제외했습니다.','cultnote'));}else if(!chosen)s.append(node('p','해당 월의 대상자 자료가 아직 등록되지 않았습니다.'))}
 else if(items.length)for(const x of items){const det=node('details','','cult-detail');det.append(node('summary',x.title+' · '+x.state),node('small','직원 의견·요청'),node('p',x.request),node('small','조치 내용·검토 결과'),node('p',x.result),node('p',x.basis,'cultnote'));s.append(det)}else s.append(node('p','해당 월의 운영결과가 아직 등록되지 않았습니다.'));
 const monthPrefix='오픈토크런치 '+String(viewYear).slice(-2)+'년 '+m+'월 ';for(const d of data.docs.filter(d=>d.title.startsWith(monthPrefix)&&d.sub===kind))s.append(link(d))
 }
 function comparison(root,kind,filter){const s=box(root,viewYear+'년 월별 비교');const years=[...new Set([data.year,...Object.keys(saved).map(k=>Number(k.slice(0,4)))])].sort((a,b)=>b-a);if(years.length>1&&!filter){const sel=node('select');for(const y of years)sel.append(new Option(y+'년',y));sel.value=viewYear;sel.onchange=()=>{viewYear=Number(sel.value);selected=0;reshow()};s.append(label('비교 연도',sel))}const rows=[];for(let m=1;m<=12;m++){if(filter&&m!==Number(filter.slice(-2)))continue;const ps=viewYear===data.year&&data.people[m],is=viewYear===data.year&&data.issues[m],chosen=saved[viewYear+'-'+String(m).padStart(2,'0')];const b=btn(m+'월',()=>{selected=m;reshow();document.getElementById('lunch-month-detail')?.scrollIntoView({block:'nearest'})});b.setAttribute('aria-pressed',String(selected===m));
 rows.push([b,chosen?chosen.length+'명 확정':ps?'참여표 참조':'—',ps?ps.length+'명':'자료 미등록',is?is.length+'건':'자료 미등록',is?[...new Set(is.map(x=>x.title))].slice(0,3).join(' · ')+(is.length>3?' 외':''):'—'])}
 s.append(table(['월 선택','대상자 선정','실제 참여 기록','보고 안건','주요 안건'],rows));if(selected)monthDetail(root,selected,kind);else s.append(node('p','월을 선택하면 상세 기록과 해당 월 파일을 볼 수 있습니다.','cultnote'))
 }
 function pool(){const names=new Set([...Object.values(data.people).flat().map(p=>p.name),...Object.entries(saved).filter(([m])=>m!==pick).flatMap(([,a])=>a.map(p=>p.name)),...excluded.split(/[,\s]+/).filter(Boolean)]);return data.pool.filter(p=>!names.has(p.name)&&(!draftFilter||p.team===draftFilter||p.secondary===draftFilter))}
 function random(n){const max=0x100000000-(0x100000000%n);let r;do{r=crypto.getRandomValues(new Uint32Array(1))[0]}while(r>=max);return r%n}
 async function persist(next){const mine=gen,blob=await seal(next);if(mine!==gen)return false;localStorage.setItem(storage,JSON.stringify(blob));saved=next;return true}
 function draw(root){const s=box(root,'월별 대상자 추출');s.append(node('p','인력현황에서 휴직·휴가 표기자와 임원을 빼고, 참여 현황표에 있는 직원과 다른 달 확정자를 중복 제외합니다. 이번 달 제외할 직원도 지정할 수 있습니다.','cultnote'));
 const ctl=node('div','','culture-actions');const m=node('input');m.type='month';m.value=pick;m.onchange=()=>{pick=m.value;preview=[];message='';reshow()};const num=node('input');num.type='number';num.min=1;num.max=100;num.value=size;num.onchange=()=>{size=Number(num.value);preview=[];message='';reshow()};const tm=node('select');tm.append(new Option('모든 부서',''));for(const v of [...new Set(data.pool.flatMap(p=>[p.team,p.secondary]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko')))tm.append(new Option(v,v));tm.value=draftFilter;tm.onchange=()=>{draftFilter=tm.value;preview=[];message='';reshow()};const exc=node('input');exc.placeholder='이름을 쉼표로 구분';exc.value=excluded;exc.onchange=()=>{excluded=exc.value;preview=[];message='';reshow()};ctl.append(label('대상 월',m),label('인원',num),label('부서',tm),label('이번 추첨 제외',exc));s.append(ctl);
 const isPast=pick.startsWith(data.year+'-')&&data.people[Number(pick.slice(-2))],done=saved[pick],avail=pool();s.append(node('p','기준 명단에서 추첨 가능 '+avail.length+'명 · 재직·휴직 정보는 인력현황과 추가로 제공된 인사자료 기준','cultnote'));
 const a=node('div','','culture-actions');const generate=btn('무작위 추출',()=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(pick))message='대상 월을 선택해 주세요.';else if(!Number.isInteger(size)||size<1||size>Math.min(100,avail.length))message='추첨 가능 인원 안에서 1~100명의 정수를 입력해 주세요.';else{let arr=avail.slice();for(let i=0;i<size;i++){const j=i+random(arr.length-i);[arr[i],arr[j]]=[arr[j],arr[i]]}preview=arr.slice(0,size);message='후보입니다. 확정하기 전에는 저장되지 않습니다.'}reshow()},'primary');generate.disabled=Boolean(done||isPast||storageError);a.append(generate);
 if(preview.length&&!done&&!isPast){a.append(btn('이 명단 확정',async e=>{e.currentTarget.disabled=true;const when=pick,items=preview.slice();try{if(await persist({...saved,[when]:items})){preview=[];message='이 기기에 확정 명단을 저장했습니다.'}}catch{message='저장하지 못했습니다. 브라우저 저장 공간을 확인해 주세요.'}reshow()}))}
 const list=done||preview;if(list.length){a.append(btn('대상자 CSV 내려받기',()=>csv('오픈토크런치 '+pick.slice(2,4)+'년 '+Number(pick.slice(-2))+'월 대상자'+(done?'':' 후보')+'.csv',[['대상 월','구분','성명','부서','직급'],...list.map(p=>[pick,done?'선정 확정':'후보',p.name,p.team,p.grade])])))}s.append(a);
 const info=node('p',storageError||message||(isPast?'참여 기록이 있는 달입니다. 기존 명단은 월별 비교에서 확인할 수 있습니다.':done?'이 달의 확정 명단입니다. 실제 참석 여부와 별도로 관리합니다.':''));info.setAttribute('role','status');s.append(info);
 if(list.length)s.append(table(['성명','부서','직급'],list.map(p=>[p.name,p.team+(p.pending?' (소속 확인 필요)':'')+(p.secondary?' · '+p.secondary+' 겸직':''),p.grade])));
 const bak=node('details','','cult-detail'),restore=node('input');restore.type='file';restore.accept='.json';restore.onchange=async()=>{try{const file=restore.files[0];if(!file||file.size>4000000)throw Error();const v=await unseal(JSON.parse(await file.text()));for(const k of Object.keys(v)){if(saved[k]&&JSON.stringify(saved[k])!==JSON.stringify(v[k]))throw Error()}if(await persist({...saved,...v})){storageError='';preview=[];message='확정 명단을 복원했습니다.'}}catch{message='백업을 합칠 수 없습니다. 열람키 또는 기존 월의 명단과 일치하는지 확인해 주세요.'}reshow()};bak.append(node('summary','확정 명단 백업·복원'),node('p','확정 결과는 이 브라우저에 암호화해 보관합니다. 다른 기기에서는 같은 열람키와 백업 파일을 사용하세요.','cultnote'),btn('암호화 백업 저장',async()=>save('오픈토크런치_선정기록.json',new Blob([JSON.stringify(await seal(saved))],{type:'application/json'}))),label('백업 파일 불러오기',restore));s.append(bak)
 }
 function render(root,on,kind,month,q,format){root.replaceChildren();root.hidden=!on;if(!on||!data)return;const was=lastKind;lastKind=kind;if(was!==kind){screen='compare';selected=0}if(month){selected=Number(month.slice(-2));viewYear=Number(month.slice(0,4))}
 if(kind==='인력현황'){const b=box(root,'인력현황과 인사발령');b.append(node('p','수정본에서 부서와 직급을, 변경대조표에서 직원별 수정 근거와 확인 사항을 확인하세요.','cultnote'));return}
 if(q||format){if(q&&!format&&(!kind||kind==='대상자'))rosterOverview(root,month,q);return}const h=node('div','','culture-head');h.append(node('small','조직문화'),node('h2','오픈토크런치'),node('p','참여한 직원과 제안의 처리 경과를 월별로 확인하세요.'));root.append(h);
 const actions=node('div','','culture-actions');for(const [v,t] of [['compare','월별 비교'],['annual','연간 결과보고'],['draw','대상자 추출']]){const b=btn(t,()=>{screen=v;reshow()});b.dataset.view=v;b.setAttribute('aria-pressed',String(screen===v));actions.append(b)}root.append(actions);
 if(screen==='annual'){annual(root);return}if(screen==='draw'){if(!pick){const k=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Seoul'}).formatToParts(new Date());pick=k.find(x=>x.type==='year').value+'-'+k.find(x=>x.type==='month').value}draw(root);return}
 const side=node('div','','culture-sidebar');for(const type of ['대상자','운영결과']){const b=btn(type,()=>{const sm=selected;subtype=type;lastKind=type;selected=sm;reshow()});b.setAttribute('aria-pressed',String((kind||'대상자')===type));side.append(b)}root.append(side);if(!kind||kind==='대상자')rosterOverview(root,month,'');else comparison(root,kind,month)
 }
 function route(view,kind,m){if(!['compare','annual','draw'].includes(view))return;lastKind=kind;screen=view;selected=m||0}
 return {lock,open,render,attach,route};
})();

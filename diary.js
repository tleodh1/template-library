'use strict';
const Diary=(()=>{
 const root=document.getElementById('diary'),pad=n=>String(n).padStart(2,'0'),year=2027;let plan=null,selection='',timer=null,locked=true;
 const dayKey=(m,d)=>year+'-'+pad(m)+'-'+pad(d);
 const tag=(t,s='',c='')=>{const e=document.createElement(t);e.textContent=s;if(c)e.className=c;return e};
 const local=()=>{const a=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return {date:a.year+'-'+a.month+'-'+a.day,hour:+a.hour}};
 const isWed=d=>new Date(d+'T12:00:00Z').getUTCDay()===3;
 const kind=d=>plan.monthly.includes(d)?'Monthly':'Weekly';
 const title=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일';
 function record(d,done){try{if(done)localStorage.setItem('refine-work:sent:'+d,'1');else localStorage.removeItem('refine-work:sent:'+d)}catch{return false}return true}
 function sent(d){try{return localStorage.getItem('refine-work:sent:'+d)==='1'}catch{return false}}
 function select(d,manual){selection=d;const slot=document.getElementById('day-info');slot.replaceChildren();for(const b of root.querySelectorAll('button[data-date]'))b.setAttribute('aria-pressed',String(b.dataset.date===d));
  if(!d){slot.append(tag('strong','2027년 배포 일정이 끝났습니다.'));return}const note=plan.markedRed.includes(d)?' · 원본 달력의 휴일 표시일':'';
  slot.append(tag('strong',(manual?'선택한 일정':'다음 양식 배포')+' · '+title(d)+'(수)'),tag('span','당일 '+kind(d)+' 보고 · 18:00 양식 배포'+note));
  const nd=new Date(d+'T12:00:00Z');nd.setUTCDate(nd.getUTCDate()+7);const nextDate=nd.toISOString().slice(0,10);if(nextDate.startsWith(year+'-')){const nextKind=kind(nextDate);const dl=tag('button',title(nextDate)+' '+nextKind+' 양식'+(nextKind==='Weekly'?' ↓':' 모음'));dl.type='button';dl.onclick=()=>nextKind==='Weekly'?WeeklyPpt.action(null):choose('Monthly','양식·근거자료');slot.append(dl)}
  const b=tag('button',sent(d)?'✓ 배포 완료 · 취소':'배포 완료 표시');b.type='button';b.onclick=()=>{if(!record(d,!sent(d))){slot.append(tag('span','이 브라우저에 저장하지 못했습니다.'));return}draw(d,true)};slot.append(b)
 }
 function draw(savedDate='',manual=false){if(!plan)return;const host=document.getElementById('year-grid');host.replaceChildren();const now=local();let next='',todayPending='';for(let m=1;m<=12;m++){const section=tag('section','','diary-month');section.append(tag('h3',pad(m)+'월'));const t=tag('table');t.setAttribute('aria-label',year+'년 '+m+'월');const ths=t.createTHead().insertRow();for(const w of '일월화수목금토'){const th=tag('th',w);th.scope='col';ths.append(th)}const first=new Date(Date.UTC(year,m-1,1)).getUTCDay(),days=new Date(Date.UTC(year,m,0)).getUTCDate();const body=t.createTBody();
   for(let week=0;week<6;week++){const row=body.insertRow();for(let dow=0;dow<7;dow++){let d=1+week*7+dow-first;const td=row.insertCell();if(d<1||d>days)continue;const key=dayKey(m,d);const today=now.date===key;if(plan.markedRed.includes(key)||dow===0)td.className='red-date';else if(dow===6)td.className='sat-date';if(dow===3){const b=tag('button',String(d),kind(key)==='Monthly'?'monthly-date':'weekly-date');b.type='button';b.dataset.date=key;b.title=b.ariaLabel=key+' '+kind(key)+' 보고 · 18시 양식 배포'+(sent(key)?' · 배포 완료':'');if(today)b.setAttribute('aria-current','date');if(sent(key))b.classList.add('sent');b.onclick=()=>select(key,true);td.append(b);if(today&&!sent(key))todayPending=key;if(!next&&key>=now.date&&!sent(key))next=key}else{const dt=tag('span',String(d));if(today)dt.setAttribute('aria-current','date');td.append(dt)}}}
   section.append(t);host.append(section)}
  select(savedDate||todayPending||next,manual);
 }
 async function init(){try{const r=await fetch('/reports/diary-2027.json',{cache:'no-store'});if(!r.ok)throw Error();plan=await r.json();if(plan.monthly.length!==12||!plan.monthly.every(isWed))throw Error();draw();document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!root.hidden)draw(selection,!!selection)})}catch{document.getElementById('day-info').textContent='일정표를 불러오지 못했습니다. 새로고침해 주세요.'}}
 return {init};
})();

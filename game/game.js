(() => {
'use strict';
const root=document.getElementById('office-arcade-app').shadowRoot;
const $=id=>root.getElementById(id), canvas=$('scene'), ctx=canvas.getContext('2d'), stage=$('stage');
const names=['꿀밤','뿅망치','권투 글러브','노크식 볼펜','소리 나는 닭','종이 부채','얼음 던지기','삼선 슬리퍼','서류 뭉치','결재판'];
const sfx=['콩!','뿅!','퐁!','딸깍!','꼬악!','착!','챙!','짝!','퍼석!','탁!'], poses=['surprised','dizzy','angry','surprised','surprised','angry','cry','surprised','dizzy','surprised'];
const colors=['#ffd091','#ff805b','#ff7563','#74aec7','#f8d047','#ee9468','#c6f4ff','#9dcef1','#fff4c7','#e1b781'];
const actor=window.OfficeActor,props=window.OfficeProps;
const buffer=document.createElement('canvas');buffer.width=400;buffer.height=360;const pen=buffer.getContext('2d');
const swollen=document.createElement('canvas');swollen.width=500;swollen.height=360;const swellPen=swollen.getContext('2d');
let W=640,H=350,D=1,ready=false,selected=1,mode='free',score=0,hits=0,combo=0,peak=0,lastHit=-50000,updated=-100,lastAction=-50000,endAt=0,finished=false,mute=true,audio=null,pausedAt=0,duration=30000,runStart=performance.now(),frame=0,missAt=-50000,missX=0,missY=0,impactId=1,mouseInside=false;
let strike=null,fx=[],marks=[],puffs=[],buttons=[],lastPose='normal',oldTime='',cachedPose='',lastRender=-1000;
let lastGeom=null,clock=0,focusHint=false,af=0,docHidden=document.hidden;
let motion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),r01=()=>Math.random(),T=Math.PI*2;
let best=0;try{best=Math.max(0,Number(localStorage.getItem('ow-arcade-best-v1'))||0);}catch{}
names.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.className='tool';b.setAttribute('aria-label',name+' 선택, 단축키 '+((i+1)%10));const n=document.createElement('span');n.className='num';n.textContent=String((i+1)%10);const c=document.createElement('canvas');c.width=144;c.height=144;c.setAttribute('aria-hidden','true');const title=document.createElement('span');title.className='name';title.textContent=name;b.append(n,c,title);b.onclick=()=>{select(i);if(!finished)canvas.focus({preventScroll:true});};$('tools').append(b);buttons.push(b);});
function select(i){selected=i;buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));$('activeName').textContent=names[i];}
function resize(){const r=stage.getBoundingClientRect();W=r.width;H=r.height;D=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);lastGeom=null; }
new ResizeObserver(resize).observe(stage);resize();
function updateScore(){const str=String(score);$('score').textContent=str.padStart(4,'0');$('combo').textContent='×'+combo;}
function timer(t){let v=mode==='free'?'자유 모드':finished?'00:00':!endAt?'준비 · 30초':'00:'+String(Math.ceil(Math.max(0,endAt-t)/1000)).padStart(2,'0');if(v!==oldTime){$('timer').textContent=v;$('timer').classList.toggle('hot',!!endAt&&endAt-t<7000&&!finished);oldTime=v;}}
function reset(m){injury=fresh();reply="";stopVoice();mode=m;score=0;hits=0;combo=0;peak=0;endAt=0;lastHit=-50000;lastAction=-50000;missAt=-50000;strike=null;marks=[];fx=[];puffs=[];finished=false;runStart=performance.now();pausedAt=0;lastGeom=null;$('end').hidden=true;$('tip').classList.remove('off');$('tip').lastElementChild.textContent=m==='free'?'상사를 눌러 시작하세요':'첫 한 방부터 30초가 시작됩니다';$('freeMode').setAttribute('aria-pressed',String(m==='free'));$('timeMode').setAttribute('aria-pressed',String(m==='time'));$('modeHelp').textContent=m==='free'?'자유롭게 눌러 보세요. 연속으로 맞히면 콤보가 쌓입니다.':'첫 한 방부터 30초 동안 도전합니다. 남은 시간은 상단에서 확인하세요.';updateScore();timer(runStart);$('announce').textContent=m==='free'?'자유 모드 준비':'30초 도전 준비';}
function finish(){finished=true;strike=null;combo=0;updateScore();if(score>best){best=score;try{localStorage.setItem('ow-arcade-best-v1',String(best));}catch{}}$('result').textContent=score+'점 · '+hits+'회 적중 · 최고 '+peak+'콤보';$('record').textContent='이 기기의 최고 기록 '+best+'점';$('end').hidden=false;$('announce').textContent='시간 종료. '+$('result').textContent;$('again').focus({preventScroll:true});}
$('freeMode').onclick=()=>{if(mode!=='free'||finished)reset('free');};$('timeMode').onclick=()=>{if(mode!=='time'||finished)reset('time');};$('again').onclick=()=>{reset('time');canvas.focus({preventScroll:true});};$('endFree').onclick=()=>{reset('free');canvas.focus({preventScroll:true});};$('reset').onclick=()=>{reset(mode);canvas.focus({preventScroll:true});};
function makeAudio(){try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
function tone(type,f,end,t,len,vol){if(!audio)return;const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(Math.max(f,10),t);o.frequency.exponentialRampToValueAtTime(Math.max(end,10),t+len);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.001,vol),t+.007);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+len+.01);}
const tones=[['sine',470,140,.12],['sine',840,230,.18],['triangle',175,47,.12],['square',820,330,.032],['sawtooth',780,350,.12],['triangle',580,90,.07],['sine',1420,810,.16],['triangle',300,62,.09],['triangle',280,72,.085],['triangle',420,66,.075]];
function sound(i){if(mute||!audio)return;const t=audio.currentTime,[typ,a,b,len]=tones[i];tone(typ,a,b,t,len,i===4?.055:.14);if(i===9)tone('triangle',168,74,t+.035,.066,.052);if([1,3,4,8].includes(i))tone('sine',b*1.6,a*.8,t+.055,len*.8,.065);}
$('sound').onclick=()=>{mute=!mute;if(!mute){makeAudio();window.speechSynthesis?.getVoices();}else stopVoice();$('soundText').textContent=mute?'소리 꺼짐':'소리 켜짐';$('sound').setAttribute('aria-label',mute?'효과음 켜기':'효과음 끄기');$('sound').setAttribute('aria-pressed',String(!mute));$('soundPath').setAttribute('d',mute?'m16 9 5 6m0-6-5 6':'M15 9q4 3 0 6m3-9q7 6 0 12');if(!mute)sound(1);};
function geometry(t){const narrow=W/H<1.6;const h=Math.min(H*.94,W*(narrow?.95:.8)),w=h/0.90,dt=t-lastHit;
const k=(dt>=0&&dt<600&&!motion)?Math.exp(-dt/120)*Math.sin(dt/48):0;
return{cx:W*(narrow?.49:.495),base:H+1+(motion?0:Math.sin((t-runStart)/730)*1.4),w,h,dx:k*(strike?.side||1)*w*.032,dy:k*h*.015,ang:k*(strike?.side||1)*.074};}
function transform(g,u,v){const x=(u-.5)*g.w,y=(v-1)*g.h,c=Math.cos(g.ang),s=Math.sin(g.ang);return{x:g.cx+g.dx+x*c-y*s,y:g.base+g.dy+x*s+y*c};}
function uv(g,x,y){x-=g.cx+g.dx;y-=g.base+g.dy;const c=Math.cos(g.ang),s=Math.sin(g.ang);return{u:.5+(x*c+y*s)/g.w,v:1+(-x*s+y*c)/g.h};}
function pose(t){const dt=t-lastHit;if(dt<820&&dt>=0){if(dt<390)return poses[impactId];return hits%7===0?'dizzy':hits%4===0?'cry':'surprised';}return t-runStart>3600&&(t-runStart)%11200<1350?'laugh':'normal';}
function ellipse(c,x,y,rx,ry,color,a=0){c.fillStyle=color;c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),a,0,T);c.fill();}
function line(c,x1,y1,x2,y2,w,color){c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();}
function star(c,x,y,s,fill){c.fillStyle=fill;c.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4-Math.PI/2,l=j%2?s*.34:s;const X=x+Math.cos(a)*l,Y=y+Math.sin(a)*l;j?c.lineTo(X,Y):c.moveTo(X,Y);}c.closePath();c.fill();}
function stamp(c,m,t){const age=t-m.t;if(age<0)return;c.save();c.translate(m.u*400,m.v*360);c.rotate(m.angle);const s=(m.scale||1)*(1+Math.max(0,1-age/180)*.21);c.scale(s,s);c.globalAlpha*=clamp((16000-age)/2300,0,1)*.94;
const id=m.id;
if(id!==6){const r=c.createRadialGradient(0,0,1,0,0,19);r.addColorStop(0,'rgba(243,114,99,.4)');r.addColorStop(1,'rgba(236,118,94,0)');ellipse(c,0,0,19,16,r);}
if(id===0){ellipse(c,0,1,12,9,'#af645a');const g=c.createRadialGradient(-4,-5,1,0,1,13);g.addColorStop(0,'#ffe3b8');g.addColorStop(.48,'#f6b496');g.addColorStop(1,'#d58278');ellipse(c,0,-1,11,8,g);line(c,-5,-5,-1,-6,2,'#fff2c6');}
if(id===1){for(let j=-1;j<=1;j++){c.strokeStyle='#c96860';c.lineWidth=2.1;c.beginPath();c.ellipse(j*4,0,5,11,-.17,-1.4,1.37);c.stroke();}}
if(id===2){ellipse(c,-2,0,12,10,'#d6877b');ellipse(c,9,4,5,4,'#c87367');for(let j=0;j<3;j++)line(c,-7+j*5,-5,-6+j*5,-8,1.8,'#f7b7a4');}
if(id===3){line(c,-3,3,3,-2,1.8,'#447692');ellipse(c,4,-3,1.2,1,'#346082');}
if(id===4){line(c,0,7,-1,-6,2.7,'#c08754');for(const [x,y] of [[-6,-10],[0,-12],[5,-9]])line(c,0,-2,x,y,2.6,'#ca8553');}
if(id===5){for(let j=-2;j<=2;j++)line(c,j*2,7,j*5,-9+Math.abs(j),2,'#c67668');}
if(id===6){for(const [x,y] of [[-6,3],[4,-5],[8,4]]){ellipse(c,x,y,2.7,4,'#93d6e4',.2);line(c,x-.7,y-.8,x+.2,y-2,.9,'#efffff');}}
if(id===7){c.rotate(-.32);ellipse(c,0,0,10.2,15,'#af817f');for(let j=-1;j<=1;j++)line(c,-6,j*5,6,j*5,2.5,'#ffcfb5');}
if(id===9){c.rotate(-.24);c.strokeStyle='#975f59';c.lineWidth=3;c.lineJoin='round';c.lineCap='round';c.beginPath();c.moveTo(-5,8);c.lineTo(-7,-6);c.lineTo(7,-7);c.stroke();c.strokeStyle='#efad90';c.lineWidth=1.5;c.beginPath();c.moveTo(-2,7);c.lineTo(-3,-3);c.lineTo(7,-4);c.stroke();}if(id===8){for(let j=-1;j<=1;j++)line(c,-6,j*3,6,j*3-3,1.3,'#c59881');}c.restore();}
function rounded(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
// Landmarks are registered to each 400 x 360 expression cel, including its head tilt.
const landmarks={normal:[173,134,225,134,200,165],laugh:[172,134,224,134,200,163],angry:[175,135,223,133,192,162],surprised:[173,134,225,134,201,163],cry:[174,135,225,135,200,164],dizzy:[173,152,222,141,203,172]};
function fresh(){return {left:0,right:0,nose:0,face:0};}
let injury=fresh(),reply='',speech=null;
function stopVoice(){if(speech){window.speechSynthesis?.cancel();speech=null;}}
function speak(txt){if(mute||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
const synth=window.speechSynthesis;if(synth.speaking)return;const voice=synth.getVoices().find(v=>/^ko/i.test(v.lang)&&v.localService);if(!voice)return;
const u=new SpeechSynthesisUtterance(txt);u.voice=voice;u.lang='ko-KR';u.rate=1.13;u.pitch=1.06;u.volume=.62;speech=u;u.onend=()=>{if(speech===u)speech=null;};synth.speak(u);}
const lines=['아야야!','아포, 아포!','그만 때려~','잠깐, 타임!','아야! 나도 칼퇴할래…','수정은 내가 할게!','아야, 회의 취소!','메일은 내일 보자…'];
const extra={3:['아야! 사인은 할게!','그 펜 내 건데!'],6:['앗 차가워!','그 얼음은 내 커피에!'],8:['아야! 서류는 책상에~','결재할게, 결재할게!'],9:['승인! 바로 승인!']};
function reaction(id){const pool=lines.concat(extra[id]||[]).filter(x=>x!==reply);reply=pool[Math.floor(r01()*pool.length)];speak(reply);}
function faceZone(face,u,v){const [lx,ly,rx,ry,nx,ny]=landmarks[face]||landmarks.normal,x=u*400,y=v*360;
 const within=(cx,cy,w,h)=>((x-cx)/w)**2+((y-cy)/h)**2<=1;
 if(within(nx,ny-2,17,19))return 'nose';if(within(lx,ly+1,22,16))return 'left';if(within(rx,ry+1,22,16))return 'right';
 if(within((lx+rx)/2,ny-15,55,63))return 'face';return '';}
function spread(y,face){const ny=(landmarks[face]||landmarks.normal)[5];return 1+.24*clamp((injury.face-2)/9,0,1)*Math.exp(-(((y-ny-8)/29)**2));}
function record(zone){if(!zone)return;injury.face=Math.min(16,injury.face+1);if(zone!=='face')injury[zone]=Math.min(12,injury[zone]+1);}
function shade(c,x,y,w,h,shade1,shade2,angle=0){c.save();c.translate(x,y);c.rotate(angle);c.scale(w,h);const gr=c.createRadialGradient(0,0,0,0,0,1);gr.addColorStop(0,shade1);gr.addColorStop(.55,shade2);gr.addColorStop(1,'rgba(106,64,102,0)');ellipse(c,0,0,1,1,gr);c.restore();}
function facePaint(c,state,t){const [lx,ly,rx,ry,nx,ny]=landmarks[state]||landmarks.normal;
 for(const [name,x,y,tilt] of [['left',lx,ly,.10],['right',rx,ry,-.10]]){
 const k=clamp((injury[name]-1)/7,0,1);if(!k)continue;
 shade(c,x,y+7,15+8*k,6+7*k,'rgba(65,43,92,'+(.12+.66*k)+')','rgba(127,75,127,'+(.1+.57*k)+')',tilt);
 shade(c,x,y-6,12+5*k,4+3*k,'rgba(92,59,105,'+(.48*k)+')','rgba(156,100,118,'+(.25*k)+')',tilt);
 }const swell=clamp((injury.face-2)/9,0,1);if(swell){for(const x of [lx-5,rx+5])shade(c,x,ny+9,13+7*swell,9+4*swell,'rgba(246,171,150,'+(.47*swell)+')','rgba(227,142,132,'+(.23*swell)+')');}
 if(injury.nose>=3){const len=4+Math.min(injury.nose-3,4)*1.5;const x=nx+4,y=ny+1;c.save();c.strokeStyle='#b7474e';c.lineWidth=2.5;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+2,y+len*.55,x+1,y+len);c.stroke();ellipse(c,x+1,y+len,1.9,2.4,'#c35459');c.restore();}}
function paintActor(t,g,face){pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,400,360);actor.draw(pen,face,0,0,400,360);pen.globalCompositeOperation='source-atop';for(const m of marks){if(!m.zone||t-m.t<420){pen.save();if(m.zone)pen.globalAlpha=.36;stamp(pen,m,t);pen.restore();}}facePaint(pen,face,t);pen.globalCompositeOperation='source-over';ctx.save();ctx.translate(g.cx+g.dx,g.base+g.dy);ctx.rotate(g.ang);if(injury.face<=2)ctx.drawImage(buffer,-g.w*.5,-g.h,g.w,g.h);else{const ny=landmarks[face][5],top=ny-52,bot=ny+70;
swellPen.clearRect(0,0,500,360);swellPen.drawImage(buffer,0,0,400,top,50,0,400,top);for(let y=top;y<bot;y+=2){const w=Math.round(400*spread(y+1,face));swellPen.drawImage(buffer,0,y,400,2,Math.round((500-w)/2),y,w,2);}swellPen.drawImage(buffer,0,bot,400,360-bot,50,bot,400,360-bot);ctx.drawImage(swollen,-g.w*.625,-g.h,g.w*1.25,g.h);}ctx.restore();}
function say(t,g){const elapsed=t-runStart;const react=hits>0&&t-lastHit<1600;const quote=['이것만 보고 퇴근합시다.','아, 마지막으로 하나만.','메일 확인하셨죠?'];const k=Math.floor(elapsed/7800)%quote.length;
if(!react&&elapsed%7800>5200)return;const mobile=W/H<1.6,sz=clamp(W*.023,13,19);ctx.save();ctx.font='700 '+sz+'px "Malgun Gothic",system-ui,sans-serif';const txt=react?reply:quote[k],bw=ctx.measureText(txt).width+24,bh=sz+17;const a=transform(g,.42,.35);const x=mobile?clamp(a.x-bw*.91,8,W-bw-8):clamp(a.x-bw-32,15,W-bw-8),y=mobile?10:clamp(a.y-bh*.9,15,H*.46);ctx.fillStyle='#302c29';rounded(ctx,x+2,y+3,bw,bh,8);ctx.fill();ctx.fillStyle='#fff6da';ctx.strokeStyle='#302c29';ctx.lineWidth=1.6;rounded(ctx,x,y,bw,bh,8);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(x+bw*.72,y+bh-1);ctx.lineTo(x+bw*.83,y+bh+8);ctx.lineTo(x+bw*.83,y+bh-1);ctx.fill();ctx.fillStyle='#302c29';ctx.textBaseline='middle';ctx.fillText(txt,x+12,y+bh/2+1);ctx.restore();}
function hit(t){if(!strike||strike.impacted)return;strike.impacted=true;const {id,u,v}=strike;if(!endAt&&mode==='time')endAt=t+duration;
combo=(t-lastHit<1000)?combo+1:1;hits++;peak=Math.max(peak,combo);const gain=10+2*Math.min(combo-1,10);score+=gain;lastHit=t;impactId=id;updateScore();sound(id);$('tip').classList.add('off');
record(strike.zone);reaction(id);marks.push({u,v,id,t,zone:strike.zone,angle:(r01()-.5)*.38,scale:1+(r01()-.5)*.16});if(marks.length>25)marks.shift();
const g=geometry(t),p=transform(g,u,v);const side=p.x<g.cx?1:-1;
fx.push({x:p.x,y:p.y,t,id,side,combo,gain});if(fx.length>6)fx.shift();
for(let i=0;i<(motion?2:12);i++){const a=T*(i+r01())/12,sp=clamp(H*.33,55,190)*(.52+r01()*.72);puffs.push({x:p.x,y:p.y,a,t,dx:Math.cos(a)*sp,dy:Math.sin(a)*sp,rad:2+r01()*4,col:i%3===0?'#fff6c2':colors[id],type:i%3});}if(puffs.length>85)puffs.splice(0,puffs.length-85);
$('announce').textContent=reply+' · '+names[id]+' 적중, '+score+'점. '+combo+'콤보';}
function requestHit(x,y,keyboard=false){if(!ready||finished||docHidden)return;const t=performance.now();if(mode==='time'&&endAt&&t>=endAt){finish();return;}if(t-lastAction<85)return;
const g=lastGeom||geometry(t),face=lastGeom?lastPose:pose(t);const p=keyboard?{u:.5+(Math.random()-.5)*.11,v:.31+(Math.random()-.5)*.12}:uv(g,x,y);
p.u=.5+(p.u-.5)/spread(p.v*360,face);if(!keyboard&&!actor.contains(face,p.u,p.v)){missAt=t;missX=x;missY=y;return;}
if(strike&&!strike.impacted){if(strike.id===6&&!motion)return;hit(t);}lastAction=t;const pos=transform(g,p.u,p.v);strike={id:selected,zone:faceZone(face,p.u,p.v),u:p.u,v:p.v,x:pos.x,y:pos.y,t,impacted:false,side:p.u>.5?-1:1};if(!mute)makeAudio();if(motion)hit(t);}
canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;const r=canvas.getBoundingClientRect();requestHit(e.clientX-r.left,e.clientY-r.top);canvas.focus({preventScroll:true});});
root.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;if(e.code==='Space'&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='A'){e.preventDefault();if(!e.repeat)requestHit(0,0,true);}else if(/^[0-9]$/.test(e.key)&&!e.repeat){select((Number(e.key)+9)%10);if(!finished)canvas.focus({preventScroll:true});}else if((e.key==='Enter')&&e.target===canvas&&!e.repeat){e.preventDefault();requestHit(0,0,true);}});
function effects(t){for(const f of puffs){const z=(t-f.t)/1000;if(z<0||z>.54)continue;const q=1-z/.54;ctx.save();ctx.globalAlpha=q;const x=f.x+f.dx*z,y=f.y+f.dy*z+z*z*85;if(f.type===0)star(ctx,x,y,f.rad*q+1,f.col);else if(f.type===1)line(ctx,x,y,x+Math.cos(f.a)*8*q,y+Math.sin(f.a)*8*q,2.5*q+.2,f.col);else ellipse(ctx,x,y,f.rad*q/2+.3,f.rad*q/2+.3,f.col);ctx.restore();}
for(const f of fx){const ms=t-f.t;if(ms<0||ms>610)continue;const q=ms/610,ss=clamp(H*.11,27,55),bb=clamp(H*.095,27,60);const x=clamp(f.x+f.side*(bb+q*bb*.35),ss*1.25,W-ss*1.25),y=clamp(f.y-bb-q*bb*.5,ss,H-25);ctx.save();ctx.translate(x,y);ctx.rotate(f.side*-.10);ctx.globalAlpha=clamp((1-q)*2.2,0,1);ctx.scale(1+Math.max(0,.20-ms/1200),1+Math.max(0,.20-ms/1200));ctx.font='1000 '+ss+'px "Malgun Gothic",system-ui,sans-serif';ctx.textAlign='center';ctx.lineJoin='round';ctx.lineWidth=Math.max(3,ss*.17);ctx.strokeStyle='#3a2e2c';ctx.strokeText(sfx[f.id],0,0);ctx.fillStyle='#fff6cf';ctx.fillText(sfx[f.id],0,0);ctx.font='bold '+ss*.43+'px ui-monospace,monospace';ctx.lineWidth=3;ctx.strokeText('+'+f.gain,0,ss*.51);ctx.fillStyle=colors[f.id];ctx.fillText('+'+f.gain,0,ss*.51);ctx.restore();}
if(t-missAt<320){const q=(t-missAt)/320;ctx.save();ctx.globalAlpha=1-q;ctx.strokeStyle='#fffbdc';ctx.lineWidth=2;ctx.beginPath();ctx.arc(missX,missY,4+12*q,0,T);ctx.stroke();ctx.restore();}}
// Strike tip, backswing, sweep height, angle on contact and elasticity for each miniature.
const moves=[
 [.33,.20,-.09,.09,-.12,.09], [.17,.33,-.92,.51,-.37,.24], [.37,.19,-.05,.07,-.08,.06],
 [.36,.26,-.38,.25,-.19,.21], [.28,.18,-.71,.46,-.39,.32], [.17,.45,-1.02,.43,-.58,.15],
 [.29,.20,-.85,.46,-.36,.28], [.32,.19,-.61,.24,-.48,.13], [.17,.37,-.74,.44,-.32,.30], [.168,.247,-.72,.28,-.30,.08]
];
function prop(t,g){const mobile=W/H<1.6,size=clamp(Math.min(g.h*.46,W*.34),84,210),ax=mobile?W*.85:g.cx+g.w*.77,ay=H*.79,rest=-.1;
if(!strike||t-strike.t>(strike.id===6?465:375)){props.draw(ctx,selected,ax,ay,size*(selected===6?.45:1),rest+(!motion?Math.sin(t/750)*.024:0),.18);return;}
if(strike.id===6){const elapsed=t-strike.t,p=clamp(elapsed/190,0,1);if(elapsed<190){const x=ax+(strike.x-ax)*p,y=ay+(strike.y-ay)*p-Math.sin(Math.PI*p)*size*.48;props.draw(ctx,6,x,y,size*(.45-.20*p),p*2.3,2*p-1);}else if(elapsed<370){const a=(elapsed-190)/180;ctx.save();ctx.globalAlpha=1-a;props.draw(ctx,6,strike.x+size*.16*a,strike.y+size*.22*a*a,size*.25,2.3+a*1.7,.8);ctx.restore();}return;}
const id=strike.id,m=moves[id],f=clamp((t-strike.t)/375,0,1),contact=74/375;
let q=f<contact?1-Math.pow(1-f/contact,2):Math.pow(1-(f-contact)/(1-contact),2);if(motion)q=0;
const arc=Math.sin(q*Math.PI),post=f>contact?(f-contact)/(1-contact):0,echo=Math.sin(post*Math.PI*3)*Math.exp(-post*5);
const theta=rest+(m[4]-rest)*q+m[2]*arc+m[5]*echo,sc=size*(1+q*(id===2?.24:.06));
const tx=(m[0]-.5)*sc,ty=(m[1]-.5)*sc,endX=strike.x-(tx*Math.cos(theta)-ty*Math.sin(theta)),endY=strike.y-(tx*Math.sin(theta)+ty*Math.cos(theta));
const x=ax+(endX-ax)*q,y=ay+(endY-ay)*q-arc*size*m[3];props.draw(ctx,id,x,y,sc,theta,.18-(id===9?1.18:id===5?1.12:.91)*q);
}
function paint(t){if(docHidden)return;af=requestAnimationFrame(paint);if(!ready||!W||!H||t-lastRender< (motion?32:14))return;lastRender=t;if(mode==='time'&&endAt&&t>=endAt&&!finished)finish();if(!finished&&strike&&!strike.impacted&&t-strike.t>=(strike.id===6?190:74))hit(t);
if(combo&&t-lastHit>=1000){combo=0;updateScore();}timer(t);marks=marks.filter(x=>t-x.t<16000);puffs=puffs.filter(x=>t-x.t<560);fx=fx.filter(x=>t-x.t<620);
ctx.setTransform(D,0,0,D,0,0);ctx.clearRect(0,0,W,H);const g=geometry(t),face=pose(t);lastGeom=g;lastPose=face;paintActor(t,g,face);if(!finished){say(t,g);prop(t,g);effects(t);}}
let onScreen=true;
function visibility(){const next=document.hidden||!onScreen;if(docHidden===next)return;docHidden=next;
if(next){stopVoice();pausedAt=performance.now();cancelAnimationFrame(af);}else{const delta=pausedAt?performance.now()-pausedAt:0;if(endAt&&!finished)endAt+=delta;pausedAt=0;if(ready)af=requestAnimationFrame(paint);}}
document.addEventListener('visibilitychange',visibility);
if('IntersectionObserver' in window){new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;visibility();}).observe(root.host);}
select(9);reset('free');
Promise.all([actor.ready,props.ready]).then(()=>{for(const [i,b] of buttons.entries()){const c=b.querySelector('canvas');props.draw(c.getContext('2d'),i,72,72,137,0,0);}ready=true;$('loading').hidden=true;resize();if(!docHidden)af=requestAnimationFrame(paint);}).catch(err=>{$('loading').textContent='게임 그림을 불러오지 못했습니다. 페이지를 새로고침해 주세요.';console.error(err);});
})();

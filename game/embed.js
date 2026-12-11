(() => {
'use strict';
const host=document.getElementById('office-arcade-app'),template=document.getElementById('office-arcade-template');
let started=false;
function load(name){return new Promise((ok,bad)=>{const s=document.createElement('script');s.src='/game/'+name;s.onload=ok;s.onerror=bad;document.head.append(s);});}
async function mount(){if(started)return;started=true;const root=host.attachShadow({mode:'open'});root.append(template.content.cloneNode(true));try{await Promise.all([load('actor.js'),load('props.js')]);await load('game.js');}catch{root.getElementById('loading').textContent='게임을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';}}
document.getElementById('nav-game').addEventListener('click',mount);
if(location.hash==='#office-game'||!('IntersectionObserver' in window))mount();
else{const obs=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){obs.disconnect();mount();}},{rootMargin:'360px'});obs.observe(host);}
})();

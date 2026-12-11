(() => {
'use strict';
const host=document.getElementById('office-arcade-app'),template=document.getElementById('office-arcade-template');
let started=false;
function load(name){return new Promise((ok,bad)=>{const s=document.createElement('script');s.src='/game/'+name;s.onload=ok;s.onerror=bad;document.head.append(s);});}
async function mount(){if(started)return;started=true;const root=host.attachShadow({mode:'open'});root.append(template.content.cloneNode(true));try{await Promise.all([load('actor.js'),load('props.js')]);await load('game.js');}catch{root.getElementById('loading').textContent='게임을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';}}

const dialog=document.getElementById('office-game'),trigger=document.getElementById('nav-game'),close=document.getElementById('close-game');
trigger.addEventListener('click',()=>{if(dialog.open)return;dialog.showModal();document.body.classList.add('arcade-open');mount();});
close.addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{document.body.classList.remove('arcade-open');trigger.focus({preventScroll:true});});
dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
})();

/* Transparent, eye-registered animation cels drawn from the supplied six-pose illustration. */
(() => {
  'use strict';
  const base = new URL('.',document.currentScript.src);
  const W=400,H=360,frames=Object.create(null),masks=Object.create(null);
  // Original artwork coordinates. sx,sy,sw,sh, eye x/y, collar y, drawn scale, normalized eye level.
  const spec={
    normal:    [26,30,340,336,198,142,221,1.00,134],
    laugh:     [402,30,347,336,575,142,222,1.00,134],
    angry:     [785,39,342,327,936,155,238,1.00,134],
    surprised: [26,452,343,342,197,579,668,.99,134],
    cry:       [400,453,351,341,575,581,666,.99,134],
    dizzy:     [805,449,320,345,930,606,682,.95,148]
  };
  function canvas(w,h) {const c=document.createElement('canvas'); c.width=w;c.height=h;return c;}
  function transparent(src,rect) {
    const [sx,sy,w,h]=rect;
    const cel=canvas(w,h), ctx=cel.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(src,sx,sy,w,h,0,0,w,h);
    const p=ctx.getImageData(0,0,w,h),d=p.data,total=w*h;
    const cleared=new Uint8Array(total),queue=new Int32Array(total);
    let head=0,tail=0;
    function visit(i){
      if(cleared[i])return;
      const j=i*4,r=d[j],g=d[j+1],b=d[j+2];
      // The page is neutral grey. Reach it from outside so shirt whites, eye whites and skin remain intact.
      if(Math.min(r,g,b)<210 || Math.max(r,g,b)-Math.min(r,g,b)>21)return;
      cleared[i]=1;queue[tail++]=i;
    }
    for(let x=0;x<w;x++)visit(x);
    if(rect===spec.angry){visit((h-1)*w+878-sx);visit((h-1)*w+1090-sx);}
    for(let y=1;y<h;y++){visit(y*w);visit(y*w+w-1);}
    while(head<tail){const i=queue[head++],x=i%w;
      if(x)visit(i-1);if(x<w-1)visit(i+1);if(i>=w)visit(i-w);if(i<total-w)visit(i+w);
    }
    // Dematte the single antialiased edge, keeping the ink crisp against colorful office scenery.
    const raw=new Uint8ClampedArray(d);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,j=i*4;
      if(cleared[i]){d[j+3]=0;continue;}
      const neighbors=[x>0?i-1:i,x<w-1?i+1:i,y>0?i-w:i,y<h-1?i+w:i];
      if(!neighbors.some(k=>cleared[k]))continue;
      const L=(raw[j]*.25+raw[j+1]*.5+raw[j+2]*.25);
      if(L<45)continue;
      let low=L;
      for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)
        for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++){
          const k=(yy*w+xx)*4;low=Math.min(low,raw[k]*.25+raw[k+1]*.5+raw[k+2]*.25);
        }
      const a=Math.max(.13,Math.min(1,(238-L)/Math.max(1,238-low)));
      for(let k=0;k<3;k++) d[j+k]=Math.max(0,Math.min(255,238+(raw[j+k]-238)/a));
      d[j+3]=Math.round(a*255);
    }
    ctx.putImageData(p,0,0);
    return cel;
  }
  function register(src) {
    for(const [name,r] of Object.entries(spec)){
      const [sx,sy,w,h,ex,ey,collar,scale,eyOut]=r;
      const cut=transparent(src,r),dest=canvas(W,H),g=dest.getContext('2d',{willReadFrequently:true});
      g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
      const dx=W*.5-(ex-sx)*scale,dy=eyOut-(ey-sy)*scale,waist=collar-sy;
      const split=Math.round(dy+waist*scale),top=Math.round(dy);
      g.drawImage(cut,0,0,w,waist,dx,top,w*scale,split-top);
      g.drawImage(cut,0,waist,w,h-waist,dx,split,w*scale,H-split);
      frames[name]=dest;
      const rgba=g.getImageData(0,0,W,H).data;
      const alpha=new Uint8Array(W*H);
      for(let i=0;i<alpha.length;i++) alpha[i]=rgba[i*4+3];
      masks[name]=alpha;
    }
  }
  function draw(ctx,state,x,y,w,h=w*H/W){
    const frame=frames[state]||frames.normal;if(!frame)return false;
    ctx.drawImage(frame,x,y,w,h); return true;
  }
  function contains(state,u,v){
    if(!Number.isFinite(u+v)||u<0||v<0||u>=1||v>=1)return false;
    const m=masks[state]||masks.normal;
    return !!(m&&m[Math.floor(v*H)*W+Math.floor(u*W)]>80);
  }
  const img=new Image();
  const ready=new Promise((ok,bad)=>{img.onload=()=>{try{register(img);ok();}catch(e){bad(e);}};img.onerror=()=>bad(new Error('캐릭터 그림을 불러오지 못했습니다.'));});
  window.OfficeActor=Object.freeze({width:W,height:H,draw,frames,contains,ready});
  img.src=new URL('actor-sheet.webp',base).href;
})();

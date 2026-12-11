/* Five orthographic views of each individually modeled studio-lit prop.
   Draw uses the center of a square in the host 2D canvas coordinate system.
   rotation is in radians, view is in [-1,+1]. No WebGL or network library needed. */
(() => {
  "use strict";
  const base = new URL(".", document.currentScript?.src || document.baseURI);
  const names = ['꿀밤','뿅망치','권투 글러브','고양이 솜방망이','소리 나는 닭','종이 부채','대파 인형','삼선 슬리퍼','스펀지 해머','결재판'];
  const fallback = ['👊🏻','🔨','🥊','🐾','🐔','🪭','🌱','🩴','🔨','📕'];
  const atlas = names.map(() => new Image());
  const ready = Promise.all(atlas.map((img, i) => new Promise(resolve => {
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.decoding = 'async';
    img.src = new URL('prop-' + i + '.webp', base).href;
  })));
  function draw(ctx,id,x,y,size,rotation=0,view=0){
    id = Math.min(names.length-1,Math.max(0,Number(id)|0));
    if(!ctx || !Number.isFinite(size) || size<=0) return;
    const im=atlas[id];
    ctx.save(); ctx.translate(x,y);
    if(rotation) ctx.rotate(rotation);
    if(im.complete && im.naturalHeight){
      const dim=im.naturalHeight;
      const angle=Math.round((Math.max(-1,Math.min(1,Number(view)||0))+1)*2);
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(im,angle*dim,0,dim,dim,-size/2,-size/2,size,size);
    }else {
      ctx.font=(size*.68)+'px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle='#edbd8a';ctx.fillText(fallback[id],0,0);
    }
    ctx.restore();
  }
  window.OfficeProps=Object.freeze({ready,draw,names:Object.freeze(names),views:5});
})();

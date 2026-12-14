'use strict';
const WeeklyPpt=(()=>{
 const A='http://schemas.openxmlformats.org/drawingml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',PKG='http://schemas.openxmlformats.org/package/2006/relationships',MIME='application/vnd.openxmlformats-officedocument.presentationml.presentation';
 const groups=['정부정책','대출시장','임대차시장','매매시장'];let key=null,parts=[],original=null,waiting=null,epoch=0;
 const kids=(e,local)=>Array.from(e.children).filter(x=>x.namespaceURI===A&&x.localName===local);
 const descendants=(e,local)=>Array.from(e.getElementsByTagNameNS(A,local));
 const trim=s=>String(s||'').replace(/\s+/g,'');
 function rowsOf(report){return groups.map(group=>{const x=report.items.find(i=>trim(i.category)===group);if(!x||!Array.isArray(x.slideLines)||x.slideLines.length<1||x.slideLines.length>4||x.slideLines.some(line=>typeof line!=='string'||!line.trim()||line.length>58))throw Error('이 회차의 PPT용 문안을 확인하고 있습니다.');return {group,heads:x.headingRows||[0],lines:x.slideLines,urls:Array.isArray(x.slideUrls)?x.slideUrls:[],url:/^https:\/\//.test(x.url||'')?x.url:null}})}
 function parse(xml){const d=new DOMParser().parseFromString(xml,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('양식 XML을 열지 못했습니다.');return d}
 async function build(input,report){
  const rows=rowsOf(report),zip=await JSZip.loadAsync(input),path='ppt/slides/slide2.xml',relPath='ppt/slides/_rels/slide2.xml.rels';
  const doc=parse(await zip.file(path).async('string')),rels=parse(await zip.file(relPath).async('string'));
  const t=descendants(doc,'tbl').find(t=>trim(kids(kids(t,'tr')[0],'tc')[0].textContent)==='부동산시장및정책동향');if(!t)throw Error('양식에서 시장동향 표를 찾을 수 없습니다.');
  for(const {group,heads,lines,url,urls} of rows){
   const tr=kids(t,'tr').find(r=>trim(kids(r,'tc')[0].textContent)===group);if(!tr)throw Error('양식의 분류가 다릅니다.');
   const body=kids(kids(tr,'tc')[1],'txBody')[0],paragraphs=kids(body,'p');const samples=paragraphs.map(p=>p.cloneNode(true));for(const p of paragraphs)p.remove();
   const ids=new Map();
   tr.setAttribute('h',String(lines.length===4?470000:350000));
   lines.forEach((line,i)=>{const title=heads.includes(i),target=title?(urls[i]||url):null;let id=null;
    if(/^https:\/\//.test(target||'')){id=ids.get(target);if(!id){id='MarketSource'+groups.indexOf(group)+'_'+i;while(Array.from(rels.documentElement.children).some(r=>r.getAttribute('Id')===id))id+='x';const n=rels.createElementNS(PKG,'Relationship');n.setAttribute('Id',id);n.setAttribute('Type',R+'/hyperlink');n.setAttribute('Target',target);n.setAttribute('TargetMode','External');rels.documentElement.append(n);ids.set(target,id);}}
    const p=samples[title?0:Math.min(1,samples.length-1)].cloneNode(true),sample=kids(p,'r')[0],run=sample?sample.cloneNode(true):doc.createElementNS(A,'a:r');for(const child of Array.from(p.children))if(child.localName!=='pPr'&&child.localName!=='endParaRPr')child.remove();
    for(const h of descendants(run,'hlinkClick'))h.remove();let text=kids(run,'t')[0];if(!text){text=doc.createElementNS(A,'a:t');run.append(text)}text.textContent=line;
    const color=title?'0000FF':'000000',pp=kids(p,'pPr')[0];
    const add=(name,attrs={})=>{const el=doc.createElementNS(A,'a:'+name);for(const [key,v] of Object.entries(attrs))el.setAttribute(key,v);return el};
    pp.replaceChildren();pp.setAttribute('marL',title?'177800':'266700');pp.setAttribute('indent','-87313');
    for(const name of ['lnSpc','spcBef','spcAft']){const e=add(name);e.append(add('spcPts',{val:name==='lnSpc'?'912':'0'}));pp.append(e)}
    const bc=add('buClr');bc.append(add('srgbClr',{val:color}));pp.append(bc,add('buFont',{typeface:'Arial'}),add('buChar',{char:title?'•':'-'}));
    for(const pr of [...kids(run,'rPr'),...kids(p,'endParaRPr')]){pr.replaceChildren();pr.setAttribute('sz',title?'900':'800');pr.setAttribute('spc','-50');pr.setAttribute('u','none');const f=add('solidFill');f.append(add('srgbClr',{val:color}));pr.append(f);for(const tag of ['latin','ea','cs'])pr.append(add(tag,{typeface:title?'나눔스퀘어 Bold':'나눔스퀘어'}))}
    if(id){let prop=kids(run,'rPr')[0];if(!prop){prop=doc.createElementNS(A,'a:rPr');run.insertBefore(prop,text)}const h=doc.createElementNS(A,'a:hlinkClick');h.setAttributeNS(R,'r:id',id);prop.append(h)}
    p.insertBefore(run,kids(p,'endParaRPr')[0]||null);body.append(p)});
  }
  const sp=Array.from(doc.getElementsByTagNameNS('http://schemas.openxmlformats.org/presentationml/2006/main','sp')).find(e=>/^출처\s*[:：]/.test(e.textContent.trim()));
  if(!sp)throw Error('시장동향 출처란을 찾을 수 없습니다.');const texts=descendants(sp,'t'),end=report.date,begin=new Date((report.reportDate||end)+'T12:00:00Z');begin.setUTCDate(begin.getUTCDate()-5);
  const fmt=d=>Number(d.slice(5,7))+'/'+Number(d.slice(8,10));const sources=[...new Set(report.items.map(x=>(x.source||'').split('·')[0].trim()).filter(Boolean))].join('·');
  texts[0].textContent=report.sourceLine||'출처: '+(sources.length&&sources.length<=22?sources:'각 항목에 연결된 원문')+' ('+fmt(begin.toISOString().slice(0,10))+'~'+fmt(end)+(report.stage==='preview'?', 사전 집계':'')+')';for(const segment of texts.slice(1))segment.textContent='';
  const ser=new XMLSerializer();
  for(const tr of kids(t,'tr').slice(0,2))tr.setAttribute('h','184000');
  const frame=t.parentNode.parentNode.parentNode;
  const size=Array.from(frame.children).find(n=>n.localName==='xfrm')?.getElementsByTagNameNS(A,'ext')[0];
  if(size)size.setAttribute('cy',String(kids(t,'tr').reduce((sum,r)=>sum+Number(r.getAttribute('h')),0)));
  const notesPath='ppt/notesSlides/notesSlide2.xml';
  if(zip.file(notesPath)){
   const notes=parse(await zip.file(notesPath).async('string')),P='http://schemas.openxmlformats.org/presentationml/2006/main';
   const body=Array.from(notes.getElementsByTagNameNS(P,'sp')).find(x=>x.getElementsByTagNameNS(P,'ph')[0]?.getAttribute('type')==='body')?.getElementsByTagNameNS(P,'txBody')[0];
   if(body&&(!body.textContent.trim()||/^보고기간\s*[:：]|^시장동향 근거/.test(body.textContent.trim()))){
    for(const par of kids(body,'p'))par.remove();
    for(const line of ['시장동향 근거 '+report.period,...report.items.flatMap(x=>['['+x.category+'] '+x.text,...(x.sources||[{label:x.source,url:x.url}]).map(s=>s.label+' '+s.url)])]){
     const p=notes.createElementNS(A,'a:p'),r=notes.createElementNS(A,'a:r'),txt=notes.createElementNS(A,'a:t');txt.textContent=line;r.append(txt);p.append(r);body.append(p)}
    zip.file(notesPath,ser.serializeToString(notes),{createFolders:false})}}
  zip.file(path,ser.serializeToString(doc),{createFolders:false});zip.file(relPath,ser.serializeToString(rels),{createFolders:false});return zip.generateAsync({type:'uint8array',compression:'DEFLATE',compressionOptions:{level:4}})
 }
 const status=t=>{const e=document.getElementById('ppt-status');if(e)e.textContent=t};
 function name(r){return 'REFINE_Weekly_'+(r.reportDate||r.date).replace(/-/g,'')+'_시장동향'+(r.stage==='preview'?'_사전본':'')+'.pptx'}
 async function action(report){if(!key){waiting={report};status('자료실 열람키를 선택하면 다운로드가 시작됩니다.');const k=document.getElementById('key');k.value='';k.click();return}
  const snap=epoch;try{status('PowerPoint 파일을 준비하고 있습니다.');if(!original){const chunks=await Promise.all(parts.map(async p=>{const resp=await fetch('/reports/'+p);if(!resp.ok)throw Error('양식을 불러오지 못했습니다.');return new Uint8Array(await resp.arrayBuffer())}));if(snap!==epoch)return;const b=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));let i=0;for(const c of chunks){b.set(c,i);i+=c.length}const dec=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12));if(snap!==epoch)return;original=new Uint8Array(dec)}
   const bytes=report?await build(original,report):original;if(snap!==epoch)return;const filename=report?name(report):'REFINE_Weekly_배포양식.pptx';const url=URL.createObjectURL(new Blob([bytes],{type:MIME}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status(filename+' 다운로드를 시작했습니다.')
  }catch(e){if(snap===epoch)status(e.message||'다운로드를 준비하지 못했습니다. 다시 시도해 주세요.')}}
 function open(k,meta){key=k;parts=meta.templateParts;const w=waiting;waiting=null;if(w)setTimeout(()=>{if(key===k)action(w.report)},0)}
 function lock(){epoch++;key=null;original=null;parts=[];waiting=null;status('')}
 return {action,open,lock,build,name}
})();

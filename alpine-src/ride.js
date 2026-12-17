(() => {
 'use strict';
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const {level,labels,project,backdrop,progress,clock,pad,clamp,ease}=window.Ride;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const el=(name,text)=>{ const node=document.createElement(name); if(text) node.textContent=text; return node; };
 const layers=$$('.layer'), rail=$('#railLab'), num=$('#cNum'), link=$('.explore');
 let width,height,current=0,target=0,prev=0,scheduled=false,at=null,spanish=false;
 const tr=(en,es)=>spanish?es:en;
 const nodes=labels.map(([k,u,v,from,to,en,es])=>{
   const tag=el('div'), title=el('span',en);
   title.dataset.es=es;
   tag.className='tag'; Object.assign(tag.dataset,{k,u,v,in:from,out:to});
   tag.append(title,el('i'),el('b')); $('#ui').insertBefore(tag,$('#finale'));
   return tag;
 });
 $$('[data-es]').forEach(a=>a.dataset.en=a.textContent);
 $$('.tk').forEach((a,i)=>a.style.left=i*100/3+'%');
 const videos=__videos__;
 const paint=window.createFlight($('#flight'),videos,invalidate);
 const show=(selector,on)=>$(selector).classList.toggle('show',on);
 function roll(slot,label,dir,small=false) {
   if(slot.dataset.value===label) return;
   let old=slot.lastElementChild;
   const fresh=el('span',label);
   fresh.classList.toggle('small',small);
   slot.dataset.value=label;
   if (!old || reduced.matches) {slot.replaceChildren(fresh);return;}
   old.setAttribute('aria-hidden','true');
   fresh.style.transform='translateY('+dir*100+'%)'; fresh.style.opacity='0';
   slot.append(fresh);
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
     if(fresh===slot.lastElementChild){
       fresh.style.transform='none';fresh.style.opacity='1';
     }
     old.style.transform='translateY('+dir*(-100)+'%)';old.style.opacity='0';
     setTimeout(()=>old.remove(),320);
   }));
 }
 function counter(t) {
   const going=t<prev ? -1 : 1;
   const floor=level(t),old=Number(num.dataset.value||0);
   roll($('#cSm'),t<8.1?tr('VALLEY LEVEL','VALLE'):tr('SUMMIT LEVEL','CIMA'),going);
   $('#counter').classList.toggle('big-on',t>=1.7);
   $('#cWord').textContent=floor?tr('LEVEL','PISO'):tr('GROUND FLOOR','PLANTA BAJA');
   num.hidden=!floor;
   roll(num,pad(floor),floor<old?-1:1);
   const stop=[1.7,3.4,4.35,5.6,6.9,8.3,9.25].findIndex(x=>t<x);
   const names=spanish?['01','ACCESO','SALÓN','FACHADA','RESIDENCIA','PANORÁMICA','TERRAZA']:['01','ARRIVAL','LOUNGE','FACADE','RESIDENCE','PANORAMIC','ROOFTOP'];
   roll(rail,names[stop]||'01',going,stop>0);
   show('#info',t>=1.7&&t<9.25);
   $('#infoT').textContent=t<5.5?tr('24/7 SKI VALET','GUARDAESQUÍS 24/7'):tr('245 m² · 3 BEDROOMS','245 m² · 3 DORMITORIOS');
   show('#stat',t>=4.75&&t<5.6);
   show('#dashes',t>=1.7&&t<5.55);
   $$('#dashes i').forEach((bar,i)=>bar.classList.toggle('on',i===[3.3,4.35,6.6,8.1,11].findIndex(x=>t<x)));
   show('#resi',t>=5.6&&t<8.1);show('#tl',t>=5.6&&t<9.25);
   const frac=clamp((t-5.6)/3.65), now=$('#now');
   $('#scrub').style.left=frac*100+'%';
   now.textContent=clock(t)+' · '+(t<7?tr('GOLDEN HOUR','HORA DORADA'):t<8.2?tr('SUNSET','OCASO'):tr('DINING','CENA'));
   const margin=now.offsetWidth/2;
   now.style.left=clamp(frac*$('#tl').offsetWidth,margin,$('#tl').offsetWidth-margin)+'px';
 }
 function frame(t,ts) {
   $('#stage').dataset.time=t.toFixed(4);
   const states=backdrop(t,width,height);
   const bright=paint(t,width,height,reduced.matches);
   states.forEach(({alpha,scale,dx,dy},k)=>{
     const s=layers[k].style;
     s.visibility=alpha>.001?'visible':'hidden';
     s.opacity=alpha;
     s.transform='translate('+dx+'px,'+dy+'px) scale('+scale+')';
   });
   const hk=clamp((t-1.2)/.45);
   const ie=reduced.matches?1:at===null?0:1-(1-clamp((ts-at-450)/900))**3;
   for(const node of [$('.hero'),$('.dots'),link]) {
     const entrance=node===link||node.classList.contains('dots')?ie:1;
     node.style.opacity=(1-hk)*entrance;
     node.style.filter='blur('+(8*hk)+'px)';
     node.style.transform='translateY('+(-30*hk+16*(1-entrance))+'px)';
   }
   link.inert=hk>.5;$('.hero').inert=hk>.5;
   counter(t);
   nodes.forEach((node,i)=>{
     const [k,u,v,start,end]=labels[i];
     const visible=t>=start && t<end && states[k].alpha>.4;
     node.classList.toggle('show',visible);
     node.setAttribute('aria-hidden',String(!visible));
     if(!visible)return;
     let [x,y]=project(states[k],u,v,width,height,bright);
     if(width<650 && k===2 && i===3)y-=86;
     if(width<650 && [1,4,8].includes(i)) y-= i===4 ? -54 : 30;
     if(width<580 && k===5 && i===7)y-=54;
     const margin=node.offsetWidth/2+8;
     node.style.left=clamp(x,margin,width-margin-(width<650?38:0))+'px';
     node.style.top=clamp(y,80,height-70)+'px';
   });
   const end=t>=9.25, finale=$('#finale');
   finale.classList.toggle('fin-on',end);finale.inert=!end;
   const trc=$('#trace').style;
   const [x,y]=project(states[6],.7715,.17,width,height,false);
   const bottom=project(states[6],.7715,.875,width,height,false)[1];
   const tk=clamp((t-9.5)/.5);
   Object.assign(trc,{left:x+'px',top:y+'px',height:bottom-y+'px',opacity:Math.min(1,tk*3),transform:'scaleY('+ease(tk)+')'});
   prev=t;
 }
 let lastTick;
 function tick(ts){
   scheduled=false;
   const dt=lastTick ? clamp((ts-lastTick)*.06,.5,4) : 1;
   lastTick=ts;
   current+=(1-Math.pow(.915,dt))*(target-current);
   if(Math.abs(target-current)<.0005||reduced.matches)current=target;
   frame(current,ts);
   if(current!==target || (at!==null && ts<at+1350 && !reduced.matches))invalidate();
 }
 function invalidate(){if(!scheduled){scheduled=true;requestAnimationFrame(tick)}}
 function measure(){
   width=innerWidth;height=innerHeight;
   const {iw,ih}=window.Ride.scene(0,0,width,height);
   $('#stage').style.setProperty('--iw',iw+'px');$('#stage').style.setProperty('--ih',ih+'px');
   onScroll();
 }
 const range=()=>document.documentElement.scrollHeight-innerHeight;
 function onScroll(){target=progress(scrollY,range());invalidate()}
 function start(){
   if(at!==null)return;
   at=performance.now();document.body.classList.add('ready');
   if(!reduced.matches){
     [['.util',0,-14],['nav.main',50,-14],['#heroIn',180,28],['#rail',350,0],['#counter',550,16],['.round',600,16]].forEach(([s,delay,y])=>{
       $(s).animate([{opacity:0,transform:'translateY('+y+'px)',filter:y>20?'blur(10px)':'none'},{opacity:1,transform:'none',filter:'none'}],
         {duration:1000,delay,easing:'cubic-bezier(.2,.8,.2,1)',fill:'backwards'});
     });
   }
   invalidate();
 }
 measure();
 addEventListener('scroll',onScroll,{passive:true});
 addEventListener('resize',measure);
 reduced.addEventListener('change',measure);
 document.fonts.ready.then(measure);
 $('.layer img').decode().then(start,start);setTimeout(start,2500);setTimeout(start,4000);
 const stops=[0,2.38,4.12,6.1,7.8,8.9,10];
 const titles=['Upper Valley','Private arrival','Fireside lounge','Residence 32','Penthouse 48','Infinity pool','Summit at night'];
 const titulos=['Valle Alto','Acceso privado','Salón de la chimenea','Residencia 32','Ático 48','Piscina','Cima de noche'];
 const dialog=$('dialog'),content=$('#contents');
 const go=t=>{
   if(dialog.open)dialog.close();
   scrollTo({top:t===10?range():Math.round(t*range()*.096),behavior:'instant'});
 };
 function action(title,fn,image) {
   const b=el('button');b.type='button';
   if(image!==undefined){
     const img=el('img');img.src=layers[image].firstElementChild.src;img.alt='';b.append(img);
   }
   b.append(title);b.onclick=fn;content.append(b);
 }
 function localize(){
   spanish=!spanish;
   document.documentElement.lang=tr('en','es');
   $$('[data-es]').forEach(node=>node.textContent=spanish?node.dataset.es:node.dataset.en);
   if(dialog.open)dialog.close();invalidate();
 }
 function panel(type) {
   const names=spanish?titulos:titles;
   const titlesByType={
     menu:tr('Explore Halden Peaks','Explora Halden Peaks'),gallery:tr('Gallery','Galería'),
     visit:tr('Private viewing','Visita privada'),search:tr('Find a scene','Busca una escena'),
     plans:tr('Level 32 · 245 m²','Piso 32 · 245 m²')
   };
   $('#panelTitle').textContent=titlesByType[type];
   content.replaceChildren();
   if(type==='plans'){
     content.append(el('p',tr('Concept plan for a three-bedroom residence. The living room opens onto the mountain terrace.','Plano conceptual de tres dormitorios y salón con acceso a la terraza.')));
     const map=document.createElementNS('http://www.w3.org/2000/svg','svg');
     map.setAttribute('viewBox','0 0 350 194');
     map.setAttribute('aria-label',tr('Illustrative floor plan','Plano ilustrativo'));map.setAttribute('role','img');
     const lines=document.createElementNS(map.namespaceURI,'path');
     lines.setAttribute('d','M1 1H349V193H1Z M1 36H349 M201 36V121 M201 139V193 M274 36V193 M1 119H131V193 M1 161H131 M274 111H349');
     lines.setAttribute('stroke','#ded2ff');lines.setAttribute('fill','none');map.append(lines);
     for(const [x,y,name] of [[175,23,tr('Terrace','Terraza')],[99,80,tr('Living & dining','Salón')],[64,143,tr('Kitchen','Cocina')],[64,181,tr('Entrance','Entrada')],[235,83,'01'],[311,79,'02'],[311,154,'03'],[164,161,tr('Bath','Baño')]]){
       const tag=document.createElementNS(map.namespaceURI,'text');
       tag.setAttribute('x',x);tag.setAttribute('y',y);tag.setAttribute('fill','white');tag.setAttribute('text-anchor','middle');tag.setAttribute('font-size','12');tag.textContent=name;map.append(tag);
     }
     content.append(map);
     action(names[3],()=>go(stops[3]));
   } else if(type==='visit'){
     content.append(el('p',tr('Halden Peaks is a fictional property. Choose a private virtual tour. No booking or personal details are required.','Halden Peaks es una propiedad ficticia. Elige una visita virtual privada sin reserva ni datos personales.')));
     for(const k of [3,4,5])action(names[k],()=>go(stops[k]),k);
   } else {
     const search=type==='search'?el('input'):null;
     if(search){
       search.type='search';search.placeholder=tr('Try “pool” or “32”','Prueba con “piscina” o “32”');search.setAttribute('aria-label',$('#panelTitle').textContent);content.append(search);
     }
     names.forEach((name,k)=>action(name,()=>go(stops[k]),type==='gallery'?k:undefined));
     if(type==='menu'){
       action(tr('Floor plans','Planos'),()=>panel('plans'));
       action(tr('Español','English'),localize);
       if(location.protocol!=='file:')action(tr('Motion gallery','Galería de proyectos'),()=>location.assign('../'));
     }
     if(search){
       const none=el('p',tr('No match. Try another scene.','No hay resultados. Prueba otra escena.'));
       none.hidden=true; content.append(none);
       search.oninput=()=>{
         let count=0;
         for(const b of content.querySelectorAll('button')){
           b.hidden=!b.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
           if(!b.hidden)count++;
         }
         none.hidden=count!==0;
       };
     }
   }
   if(!dialog.open)dialog.showModal();
   (content.querySelector('input')||content.querySelector('button')).focus();
 }
 $('.lang').onclick=localize;
 for(const node of $$('[data-at],[data-panel]'))node.onclick=e=>{
   e.preventDefault();
   if(node.dataset.panel)panel(node.dataset.panel);else go(Number(node.dataset.at));
 };
 dialog.onclick=e=>{
   if(e.target!==dialog)return;
   const rect=dialog.getBoundingClientRect();
   if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom) dialog.close();
 };
 addEventListener('keydown',e=>{
   if(dialog.open||e.ctrlKey||e.metaKey||e.altKey)return;
   if(['ArrowRight','ArrowLeft'].includes(e.key)){
     e.preventDefault();
     go(e.key==='ArrowRight'?(stops.find(t=>t>target+.05)??10):([...stops].reverse().find(t=>t<target-.05)??0));
   }
 });
})();

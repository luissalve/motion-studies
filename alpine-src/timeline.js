(() => {
  'use strict';
  const keys = [
    [[0,1,1,0,0],[1.2,1,1,0,0],[1.8,1,1.38,0,-.19],[2.05,0,1.5,0,-.25]],
    [[1.7,0,1.22,0,.1],[2.05,1,1.1,0,-.02],[2.6,1,1.3,0,-.066],[3.2,1,1.8,0,-.40],[3.45,0,2.1,0,-.46]],
    [[3.15,0,1,0,0],[3.45,1,1.03,0,0],[4.3,1,1.12,0,0],[4.68,0,1.45,0,.22]],
    [[4.45,0,1.4,0,-.2],[4.78,1,1.3,0,-.15],[5.9,1,1.04,0,0],[6.6,1,1.08,0,0],[7,0,1.12,0,0]],
    [[6.45,0,1.06,0,0],[7,1,1.08,0,0],[8,1,1.14,0,0],[8.5,0,1.45,0,.22]],
    [[8.2,0,1.45,0,-.22],[8.55,1,1.25,0,-.12],[9,1,1.05,0,0],[9.3,0,1.06,0,0]],
    [[9,0,1.1,0,0],[9.3,1,1.05,0,0],[10,1,1,0,0]]
  ];
  const labels = [
    [1,.305,.70,2.15,2.62,'PRIVATE ARRIVAL','ACCESO PRIVADO'],
    [1,.74,.66,2.25,2.62,'24/7 SKI VALET','GUARDAESQUÍS'],
    [2,.14,.62,3.72,4.32,'FIRESIDE BAR','BAR'],
    [2,.50,.62,3.86,4.32,'CONCIERGE','CONSERJERÍA'],
    [2,.85,.70,4,4.32,"RESIDENTS’ LOUNGE",'SALÓN PRIVADO'],
    [3,.55,.42,5.8,6.45,'32 · RESIDENCE','32 · RESIDENCIA'],
    [4,.55,.40,7.52,8,'PANORAMIC RESIDENCE','VISTA PANORÁMICA'],
    [5,.38,.80,8.72,9.02,'INFINITY POOL','PISCINA'],
    [5,.84,.62,8.8,9.02,'PRIVATE DINING','CENA PRIVADA']
  ];
  const steps = [[5.76,32],[5.66,36],[5.56,34],[5.46,33],[5.36,27],[5.24,21],[5.12,14],[5,8],[4.85,3],[4.6,2],[4.35,1]];
  const clamp = (x,a=0,b=1) => Math.max(a,Math.min(x,b));
  const ease = x => x<.5 ? 2*x*x : 1-2*(1-x)**2;
  const progress = (scroll,range) => range > 0 ? 10*clamp(scroll/(range*.96)) : 0;
  const pad = n => String(n).padStart(2,'0');
  function level(t) {
    if(t>=7.5) return 48;
    if(t>=6.45) return 32+Math.floor((t-6.45)*16/1.05);
    return steps.find(([at])=>t>=at)?.[1] ?? 0;
  }
  function clock(t) {
    const m=960+Math.round(270*clamp((t-5.6)/3.65));
    return pad(Math.floor(m/60))+':'+pad(m%60);
  }
  function scene(k,t,w,h) {
    const row=keys[k], aspect=2688/1520;
    const iw=Math.ceil(Math.max(w,h*aspect)), ih=Math.ceil(Math.max(h,w/aspect));
    const end=row[row.length-1];
    if(t<row[0][0] || t>end[0]) return {alpha:0,scale:1,iw,ih,dx:0,dy:0};
    const j=Math.max(1,row.findIndex(([at])=>t<=at));
    const a=row[j-1], b=row[j], u=ease(clamp((t-a[0])/(b[0]-a[0])));
    const mix=i=>a[i]+u*(b[i]-a[i]);
    const scale=mix(2);
    const sx=(iw*scale-w)/2, sy=(ih*scale-h)/2;
    const focus=k===6 && iw*scale>w*1.3 ? (.5-(w/h<.6?.7:.645))*iw*scale : 0;
    return {alpha:mix(1),scale,iw,ih,dx:clamp(mix(3)*w+focus,-sx,sx),dy:clamp(mix(4)*h,-sy,sy)};
  }
  // Keep the rear still opaque during a dissolve, including on devices without video decoding.
  function backdrop(t,w,h) {
    const layers=keys.map((_,k)=>scene(k,t,w,h));
    const back=layers.find(l=>l.alpha>.001);
    if(back) back.alpha=1;
    return layers;
  }
  function project(l,u,v,w,h,flight) {
    const scale=flight?1:l.scale;
    return [w/2+(u-.5)*l.iw*scale+(flight?0:l.dx),h/2+(v-.5)*l.ih*scale+(flight?0:l.dy)];
  }
  window.Ride={level,clock,progress,scene,backdrop,labels,project,clamp,ease,pad};
})();

'use strict'
/* All the light, water and organisms are drawn locally. Positions in the bell
   and arms are expressed in units of one hundredth of its resting radius. */
const Ocean = (() => {
  const { PI, sin, cos, pow, exp, sqrt, min, max } = Math
  const full = PI * 2
  const unit = n => min(1, max(0,n))
  const fract = n => n - Math.floor(n)
  const noise = n => fract(sin(127.13*n+17.3)*43567.37)
  const color = (h,s,l,a) => 'hsla('+h+','+s+'%,'+l+'%,'+a+')'
  const points = (count, point) => Array.from({length:count+1}, (_,i) => point(i/count,i))
  const glints = points(530, (_,i) => [noise(i),noise(i*3+8),noise(i*5+17)])
  const stars = points(1150, (_,i) => [noise(i*9)*full,noise(i*3+9),noise(i*5+18)])
  const lerp = (a,b,t) => a + (b-a)*t
  function ramp(values,t) {
    const start = min(2,Math.floor(t))
    return lerp(values[start],values[start+1],t-start)
  }

  function path(ctx,pts) {
    ctx.beginPath()
    for (const [x,y] of pts) ctx.lineTo(x,y)
  }
  function line(ctx,p,style,size) {
    path(ctx,p)
    ctx.strokeStyle=style
    ctx.lineWidth=size
    ctx.stroke()
  }
  function fill(ctx,p,style) {
    path(ctx,p)
    ctx.fillStyle=style
    ctx.fill()
  }
  function gradient(paint,stops) {
    for (const [stop,ink] of stops) paint.addColorStop(stop,ink)
    return paint
  }
  function halo(ctx,x,y,r,ink) {
    const light = ctx.createRadialGradient(x,y,0,x,y,r)
    light.addColorStop(0,ink)
    light.addColorStop(1,'transparent')
    ctx.fillStyle=light
    ctx.fillRect(x-r,y-r,r*2,r*2)
  }

  // A receding sheet of synthetic caustics, sampled once and reused on resize.
  function surface() {
    const layer = document.createElement('canvas')
    const width = layer.width=1250, height=layer.height=212
    const buffer=layer.getContext('2d')
    const data=buffer.createImageData(width,height)
    for(let y=0;y<height;y++) {
      const depth=1/(y/height+.24)
      for(let x=0;x<width;x++) {
        let a=(x/width-.64)*depth*21
        let b=depth*27
        const t=noise(y*width+x)
        for(let k=0;k<4;k++){
          a+=sin(a*.56+b*1.8+k)+.5*sin(b*4.21)
          b+=.55*sin(a*1.35+b*.65-k)+.3*sin(a*4.2)
        }
        const light=pow(.5+.5*sin(a+b+t*.25),5)
        const v=(.16+light*.84)*(.6+t*.4)*(1-y/height)**2*exp(-((x/width-.64)**2)*7)
        const i=(y*width+x)*4
        data.data[i]=95+light*117
        data.data[i+1]=220+light*35
        data.data[i+2]=250
        data.data[i+3]=Math.round(230*v)
      }
    }
    buffer.putImageData(data,0,0)
    return layer
  }

  function sea(ctx,layer,w,h,time,p,portrait) {
    const sunlight=unit(1-p/1.6)
    const source=(portrait?.66:.69)*w
    const glow=ctx.createRadialGradient(source,-h*.15,0,source,-h*.15,max(w,h)*1.04)
    gradient(glow,[[0,'#029bb5'],[.2,'#00678c'],[.44,'#003552'],[.77,'#02172c'],[1,'#000818']])
    ctx.fillStyle=glow
    ctx.fillRect(0,0,w,h)
    if (sunlight>0) {
      ctx.save()
      ctx.globalAlpha=sunlight
      ctx.globalCompositeOperation='lighter'
      for(let i=0;i<58;i++){
        const offset=(noise(i)-.5)*w*.53
        const x=source+offset
        const lean=offset*1.65-w*.34+w*.026*sin(time*.1+i)
        const size=(.002+noise(i+42)**3*.049)*w
        const length=h*(.32+.96*noise(i+123))
        const ray=ctx.createLinearGradient(0,0,0,length)
        ray.addColorStop(0,'rgba(53,166,190,'+(.03+noise(i+23)*.115)+')')
        ray.addColorStop(1,'rgba(13,80,99,0)')
        fill(ctx,[[x-size,0],[x+size,0],[x+lean+size*2,length],[x+lean-size*2,length]],ray)
      }
      ctx.drawImage(layer,-w*.05+sin(time*.12)*w*.015,-h*.035,w*1.10,h*.22)
      halo(ctx,source,0,w*.18,'rgba(144,246,255,.5)')
      ctx.restore()
    }
    ctx.fillStyle='rgba(0,6,23,'+ramp([.025,.60,.89,.975],p)+')'
    ctx.fillRect(0,0,w,h)
    if(p>1) halo(ctx,w*.66,h*.46,h*.85,color(252,90,37,unit(p-1)*.28))
    const shade=ctx.createLinearGradient(0,0,w,0)
    gradient(shade,[[0,'#000b1dcf'],[.34,'#00142b70'],[.60,'#00081000'],[1,'#00092055']])
    ctx.fillStyle=shade
    ctx.fillRect(0,0,w,h)
    const edge=ctx.createLinearGradient(0,0,0,h)
    gradient(edge,[[0,'#00112670'],[.15,portrait?'#00142c9a':'#00172800'],[.6,'#00091200'],[1,'#00081487']])
    ctx.fillStyle=edge
    ctx.fillRect(0,0,w,h)
    for(const [u,v,z] of glints){
      const y=fract(v-time*z*.005-p*(.22+z*.78))*h
      const x=u*w+cos(v+time*.18)*z*8
      const size=(.23+1.55*z**4)*min(1,w/550+.3)
      ctx.fillStyle=color(176+z*44,80,84,(.12+.63*pow(z,4))*(.74+.26*cos(u*245+time)))
      ctx.beginPath()
      ctx.arc(x,y,size,0,full)
      ctx.fill()
    }
  }

  // Each strand trails the contraction wave with a delay proportional to its length.
  function threads(ctx,time,bell,near,hue,detail) {
    const n=detail?36:12
    for(let i=0;i<n;i++){
      const a=(i+.27)/n*PI+(near?0:PI)
      const length=68+noise(i+4)**1.3*285
      const flow=noise(i+12)*full
      const [x,y]=bell(a,1)
      const curve=points(detail?62:18,t=>{
        const sway=sin(t*length*.031+flow-time*1.15)
        const wave=sin(t*length*.068+flow*2-time*1.8)
        const dx=(sway*12+wave*3+16*sin(t*4-time*.8))*t
        const lean=23*t*cos(a)+sin(t*1.7)*t*14
        return [x*(1-.39*t)+dx+lean,y+length*t]
      })
      const pigment=ctx.createLinearGradient(x,y,x,y+length)
      gradient(pigment,[[0,color(hue,92,77,near?.76:.52)],[.45,color(hue+8,96,68,near?.48:.31)],[1,color(hue+19,100,62,0)]])
      line(ctx,curve,pigment,.18+noise(i+137)*.47)
      if(detail && i%4===0){
        line(ctx,curve,color(hue,96,56,.045),1.8)
        for(let j=2;j<curve.length-4;j+=4){
          const [x1,y1]=curve[j]
          ctx.fillStyle=color(hue+7,100,82,.53*(1-j/curve.length))
          ctx.fillRect(x1,y1,.75,.8)
        }
      }
    }
  }

  function arms(ctx,time,hue,detail,pulse) {
    for(const i of [2,3,0,1]){
      const phase=i*PI*.5+sin(time*.32)*.38+.65
      const length=104+noise(i+2)*84
      const spine=points(detail?100:34,(v,j)=>{
        const lag=time-v*1.6
        const x=(14+v*42)*cos(phase+v*.63)+v*17*sin(v*7+phase-lag)+9*sin(v*10-lag+i)
        const y=-29+v*length-6*pulse*cos(phase)+7*sin(phase)
        const radius=(5+sin(v*PI)*11)*(1-.77*v)
        const twist=phase+v*9+lag*.52
        const curl=radius*(.58*sin(twist)+.29*sin(53*v+i+lag)+.1*cos(130*v))
        const r=radius*(.6+.24*sin(v*36+phase-time)+noise(j+5)*.3)
        return {x:x+curl,y,r,h:sin(twist)}
      })
      const sides=[-1,1].map(sign=>spine.map(({x,y,r,h},j)=>[x+sign*r*(.9+.34*h)+sin(j*1.85)*1.1,y+sign*h*4+cos(j*1.38)*.7]))
      const ink=ctx.createLinearGradient(0,-20,0,length)
      gradient(ink,[[0,color(hue,98,62,.55)],[.6,color(hue+15,96,65,.2)],[1,color(hue+15,80,68,0)]])
      fill(ctx,[...sides[0],...sides[1].slice().reverse()],ink)
      for(let k=0;k<(detail?9:3);k++){
        const edge=spine.map(({x,y,r,h},j)=>[x+r*sin(k*.75+h+sin(j*.73+k)*.52),y+cos(k+h)*2])
        line(ctx,edge,color(hue+10,100,78,.13),.55)
      }
      for (const side of sides) line(ctx,side,color(hue,100,82,.62),.66)
      if(detail) for(let j=1;j<spine.length-1;j++){
        const {x,y,r,h}=spine[j]
        const [left,right]=sides
        const bend=sin(j*.88+i+time*.8)*r*.78
        ctx.beginPath()
        ctx.moveTo(...left[j])
        ctx.bezierCurveTo(x-r,y+bend,x+r,y-bend,...right[j])
        ctx.strokeStyle=color(hue+6,92,73,.11+.095*h)
        ctx.lineWidth=.67
        ctx.stroke()
      }
    }
  }
  function jelly(ctx,x,y,scale,angle,t,hue,detail=true,alpha=1) {
    const pulse=pow(.5+.5*sin(t*1.9),2)
    const yaw=.19*sin(t*.35)
    const pitch=.205+.044*sin(t*.81)
    const radius=100-11*pulse
    const height=84+6*pulse
    function bell(a,u){
      const az=a+yaw
      const r=radius*sin(u*1.71)*(1+(.021*cos(16*a)+.015*sin(8*a))*u**3)
      const z=sin(az)*r
      const perspective=520/(520-z)
      const lip=(2.7*sin(16*a+t*.58)+1.7*cos(8*a-t*.7)-3*cos(4*a))*u**6
      return [cos(az)*r*perspective,(-height*cos(u*1.51)+lip+pitch*z)*perspective]
    }
    ctx.save()
    ctx.globalAlpha=alpha
    ctx.translate(x,y)
    ctx.rotate(angle)
    ctx.scale(scale,scale)
    ctx.lineCap='round'
    ctx.globalCompositeOperation='lighter'
    const accent=hue>245?22:332
    halo(ctx,0,-19,162,color(hue,100,46,.16))
    const rim=(a,b,u)=>points(detail?128:44,v=>bell(lerp(a,b,v),u))
    const seam=rim(PI,full,1)
    const lip=rim(0,PI,1)
    const arc=points(56,u=>bell(-yaw,u))
    const returning=points(56,u=>bell(PI-yaw,1-u))
    const outline=[...arc,...lip,...returning]
    const dye=ctx.createRadialGradient(0,-5,8,0,-18,113)
    gradient(dye,[[0,color(hue+12,75,40,.12)],[.52,color(hue-6,95,60,.12)],[.77,color(hue+9,100,53,.34)],[1,color(hue,98,72,.05)]])
    fill(ctx,outline,dye)
    line(ctx,seam,color(hue,98,67,.2),5)
    line(ctx,seam,color(hue,100,76,.96),.95)
    fill(ctx,[...lip,...seam],color(hue+7,90,53,.16))
    threads(ctx,t,bell,false,hue,detail)
    arms(ctx,t,hue,detail,pulse)
    halo(ctx,0,-24,65,color(accent,100,56,.33))
    // Four folded inner structures sit behind the translucent outer mantle.
    for(let i=0;i<4;i++){
      const a=i*PI*.5+yaw+.4
      const cx=cos(a)*34,cy=sin(a)*7-37
      const organ=points(48,u=>[cx+cos(u*full)*19+sin(u*full*2)*5,cy+sin(u*full)*10+7*cos(u*full)*sin(a)])
      halo(ctx,cx,cy,35,color(accent,100,65,.52))
      fill(ctx,organ,color(accent,97,64,.29))
      line(ctx,organ,color(accent,100,79,.65),1.3)
      line(ctx,organ,color(accent,100,60,.1),6)
    }
    if(detail){
      for(let j=0;j<88;j++){
        const a=full*j/88-yaw
        const density=.25+.75*max(0,sin(a+yaw))
        const rib=points(25,u=>bell(a+.017*sin(u*10+a*8+t),u))
        line(ctx,rib,color(hue,97,75,(j%11===0?.53:.095)*density),j%11===0?.82:.46)
      }
      for(const [a,v,s] of stars) {
        const u=sqrt(v)
        if(sin(a+yaw)<-.22) continue
        const [px,py]=bell(a,u)
        const star=s*s*.79+.08
        ctx.fillStyle=color(hue+12,98,83,.16+.52*s)
        ctx.fillRect(px,py,star,star)
      }
    }
    const topGlow=ctx.createLinearGradient(0,-height-3,0,0)
    gradient(topGlow,[[0,color(hue,100,88,.91)],[.09,color(hue,100,67,.35)],[.45,color(hue+6,100,56,.04)],[1,color(hue,100,55,.03)]])
    fill(ctx,outline,topGlow)
    for(const size of [9,3,.95]){
      line(ctx,outline,color(hue,98,70,size>3?.068:size>1?.21:.68),size)
    }
    threads(ctx,t,bell,true,hue,detail)
    for (let j=0;j<(detail?13:5);j++){
      const u=1-j*.013
      const curve=rim(-yaw,PI-yaw,u)
      line(ctx,curve,color(hue+6,98,78,.28*(1-j*.06)),.68)
    }
    line(ctx,lip,color(hue,100,88,.88),1.2)
    for(let i=0;i<96;i++){
      const [px,py]=bell(PI*i/96-yaw,1)
      ctx.fillStyle=color(hue,100,92,.88)
      ctx.beginPath()
      ctx.arc(px,py,i%3?.37:.84,0,full)
      ctx.fill()
    }
    ctx.restore()
  }

  function create(canvas) {
    const ctx=canvas.getContext('2d',{alpha:false})
    const layer=surface()
    let w,h
    function resize(width,height) {
      w=width; h=height
      const pixelRatio=min(devicePixelRatio||1,1.65,1900/max(width,height))
      canvas.width=Math.round(w*pixelRatio)
      canvas.height=Math.round(h*pixelRatio)
      ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0)
    }
    function draw(time,p,cursor) {
      const narrow=w<=h
      sea(ctx,layer,w,h,time,p,narrow)
      const unitSize=min(w*(narrow?.00253:.00176),h*(narrow?.00139:.00226))
      const x=w*ramp(narrow?[.5,.43,.57,.5]:[.692,.71,.665,.685],p)
      const y=h*ramp(narrow?[.55,.60,.53,.57]:[.418,.43,.40,.48],p)
      const driftX=unitSize*(sin(time*.41)*4+cursor.x*8)
      const driftY=unitSize*(sin(time*.76)*5+cursor.y*6+sin(time*1.9+.7)*2)
      const pulse=sin(p*PI)
      const size=unitSize*(ramp([1,1.19,.72,.95],p)-.16*pulse*pulse)
      const theta=ramp([.25,-.27,.17,-.12],p)+sin(time*.63)*.055+cursor.x*.075
      const hue=ramp([179,206,290,190],p)
      const bloom=unit(1-Math.abs(2-p)*1.36)
      if(bloom>0){
        for(let i=0;i<7;i++){
          const a=i/7*full
          const cx=x+sin(a+time*.072)*unitSize*137
          const cy=y+(cos(a+time*.072)*132+30-(p-2)*116)*unitSize
          jelly(ctx,cx,cy,unitSize*(.13+.19*noise(i+12)),.4*cos(i+time*.23),time+i,184+noise(i)*112,false,.52*bloom)
        }
      }
      jelly(ctx,x+driftX,y+driftY,size,theta,time,hue)
    }
    return {resize,draw}
  }
  return {create}
})()

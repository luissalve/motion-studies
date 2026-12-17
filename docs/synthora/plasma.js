// Two independently turning fields retain the fine turbulence between frames.
const plasma = (() => {
  const canvas = document.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let paused = motion.matches
  let seed = 1985
  const rand = () => (seed = 16807 * seed % 2147483647) / 2147483647
  const tau = Math.PI * 2
  const { sin, cos, pow } = Math
  function layer() {
    const source = document.createElement('canvas')
    source.width = source.height = 1400
    const g = source.getContext('2d')
    g.translate(700, 700)
    g.scale(1.4, 1.4)
    g.globalCompositeOperation = 'lighter'
    return g
  }
  function light(g, x, y, r, strength) {
    const gradient = g.createRadialGradient(x, y, 0, x, y, r)
    for (const [s, a] of [[0,1],[.04,.8],[.18,.43],[.5,.12],[1,0]]) {
      gradient.addColorStop(s, 'rgba(255,67,7,' + a * strength + ')')
    }
    g.fillStyle = gradient
    g.fillRect(x-r, y-r, r*2, r*2)
  }
  function edge(a, phase) {
    return 267 + 10 * sin(3*a+phase) + 6 * sin(7*a+phase) + 4 * cos(13*a) + 1.5 * sin(21*a)
  }
  function corona(phase) {
    const g = layer()
    for (let i = 0; i < 48; i++) {
      const a = tau*i/48
      const r = edge(a, phase)
      light(g, r*cos(a), r*sin(a), 120+rand()*100, .04+.08*rand())
    }
    // Bundles flare off the photosphere and converge again at their footpoints.
    for (let i = 0; i < 175; i++) {
      const start = tau * rand()
      const length = .18 + rand() * 1.85
      const lift = (rand() < .37 ? -1 : 1) * (10 + 105*pow(rand(), 3))
      const bend = rand() * .34 - .17
      const alpha = .035 + .2 * pow(rand(), 2)
      for (let j = 0; j < 7; j++) {
        const height = lift * (.55+.1*j) + 10*rand()-5
        const wave = 3 + rand()*10
        const tint = rand()
        g.strokeStyle = 'rgba(255,' + Math.floor(65+tint*95) + ',28,' + alpha + ')'
        g.lineWidth = .3+rand()*.65
        g.beginPath()
        for (let k = 0; k <= 84; k++) {
          const t = k / 84
          const s = sin(Math.PI*t)
          const a = start + t * length + bend * sin(tau*t) + .01*j
          const r = edge(a, phase) + height*s + wave*sin(18*a+start)*s + sin(52*a)*2 + rand()
          g.lineTo(cos(a)*r, sin(a)*r)
        }
        g.stroke()
      }
    }
    for (let i=0; i<14500; i++) {
      const a = rand()*tau
      const r = edge(a, phase) + (rand()-.38)*(30+330*pow(rand(),3))
      const x = r*cos(a), y = r*sin(a)
      const size = .25+pow(rand(),7)*1.35
      if (i%120===0) light(g,x,y,10+rand()*22,.4)
      g.fillStyle = 'rgba(255,148,55,' + (.15+rand()*.75) + ')'
      g.fillRect(x,y,size,size)
    }
    return g.canvas
  }
  if (!ctx) {
    document.querySelector('#pause').hidden = true
    return { stopped: () => true }
  }
  const fields = [corona(0), corona(1.7)]
  const motes = Array.from({ length: 240 }, () => [rand()*tau, rand(), rand()*75])
  let frame = 0, time = 0, last = 0
  function draw() {
    const side = canvas.width
    ctx.setTransform(side/1000,0,0,side/1000,side/2,side/2)
    ctx.clearRect(-500,-500,1000,1000)
    ctx.globalCompositeOperation = 'lighter'
    fields.forEach((field,i) => {
      ctx.save()
      ctx.rotate((i ? .095 : -.064)*time+.55*i)
      const r = 500 + 7*sin(time*.8+i*3)
      ctx.drawImage(field,-r,-r,2*r,2*r)
      ctx.restore()
    })
    for (const [angle,speed,d] of motes) {
      const a = angle + time*(.05+speed*.3)
      const r = edge(a, .5) + d * sin(time+angle*22)
      const x = r*cos(a), y = r*sin(a)
      if (speed > .8) light(ctx,x,y,11+speed*12,.65)
      ctx.fillStyle = '#ffbc5d'
      ctx.fillRect(x,y,1+speed,1+speed)
    }
    for (let i=0; i<6; i++) {
      const a = .42 + i*2.4 + time*.14
      const r = edge(a,0)
      light(ctx,r*cos(a),r*sin(a),48+32*sin(time+i),.82)
    }
  }
  function animate(now) {
    if (now-last >= 1000/30-1) {
      time += Math.min((now-last)/1000,.08)
      last = now
      draw()
    }
    frame = requestAnimationFrame(animate)
  }
  function sync() {
    cancelAnimationFrame(frame)
    if (!paused && !document.hidden) frame = requestAnimationFrame(animate)
  }
  const resize = new ResizeObserver(() => {
    const w = Math.min(1400, Math.round(canvas.clientWidth * devicePixelRatio))
    if (w) {
      canvas.width = canvas.height = w
      draw()
    }
  })
  resize.observe(canvas)
  motion.addEventListener('change', () => {
    paused = motion.matches
    sync()
  })
  document.addEventListener('visibilitychange', sync)
  sync()
  return {
    stopped: () => paused,
    toggle() { paused = !paused; sync() }
  }
})()

'use strict'
;(() => {
  const $ = selector => document.querySelector(selector)
  const ocean = Ocean.create($('#sea'))
  const chapters = [
    ['Pelagic', 'Follow a jellyfish from the sunlit surface into the dark of the open ocean.'],
    ['Drift', 'Sunlight thins to a blue thread. The bell folds inward and the long filaments follow.'],
    ['Bloom', 'A second pulse, then another. For a moment the water fills with lanterns.'],
    ['Abyss', 'The last trace of daylight is gone. A single glow hangs in the dark.']
  ]
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const stops = [...document.querySelectorAll('nav button')]
  const toggle = $('#toggle')
  const advance = $('#next')
  const pointer = {x:0, y:0}
  const cursor = {x:0, y:0}
  let current = -1
  let paused = motion.matches
  let time = 0
  let last = 0
  let request = 0
  let scene = 0
  let destination = 0
  let range = 0
  function navigate(index) {
    scrollTo({top:Math.round(range*index/3),behavior:paused?'instant':'smooth'})
  }
  function resize() {
    ocean.resize(innerWidth,innerHeight)
    range = document.documentElement.scrollHeight-innerHeight
    update()
  }
  function update() {
    destination = Descent.progress(scrollY,range)
    schedule()
  }
  function schedule() {
    if (!request && !document.hidden) request = requestAnimationFrame(render)
  }
  function render(now) {
    request = 0
    if (!paused && now-last<30) return schedule()
    if (!paused) time += Math.min(.06,(now-last)/1000)
    last = now
    scene = paused || Math.abs(destination-scene)<.001 ? destination : scene+(destination-scene)*.29
    cursor.x += (pointer.x-cursor.x)*.09
    cursor.y += (pointer.y-cursor.y)*.09
    const {p,depth,index,visibility} = Descent.frame(scene,paused)
    if (current!==index) {
      current=index
      $('#title').textContent=chapters[index][0]
      $('#copy').textContent=chapters[index][1]
      $('#next span').textContent=['Scroll to descend','Dive deeper','Dive deeper','Return to surface'][index]
      advance.toggleAttribute('data-up',index===3)
      stops.forEach((stop,i)=>{
        if(index===i) stop.setAttribute('aria-current','step')
        else stop.removeAttribute('aria-current')
      })
    }
    // Preserve legibility if someone stops between two panels.
    $('section').style.opacity=.64+.36*visibility
    $('#depth').textContent=String(depth)
    $('nav i').style.top=p*100/3+'%'
    ocean.draw(time,p,cursor)
    if(!paused) schedule()
  }
  function setPaused(value) {
    paused=value
    const action = paused?'Play':'Pause'
    toggle.setAttribute('aria-label', action+' motion')
    $('#toggle span').textContent=action
    toggle.toggleAttribute('data-paused', paused)
    schedule()
  }
  stops.forEach((stop,index)=>{
    stop.dataset.label=stop.getAttribute('aria-label')
    stop.addEventListener('click',()=>navigate(index))
  })
  toggle.addEventListener('click',()=>setPaused(!paused))
  advance.addEventListener('click',()=>navigate(Descent.next(current)))
  addEventListener('pointermove',event=>{
    if(paused || event.pointerType==='touch') return
    pointer.x=event.clientX/innerWidth*2-1
    pointer.y=event.clientY/innerHeight*2-1
  },{passive:true})
  addEventListener('keydown',event=>{
    if(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const index = Descent.target(event.key, current)
    if (index!==null) {
      event.preventDefault()
      navigate(index)
    }
  })
  motion.addEventListener('change',()=>setPaused(motion.matches))
  document.addEventListener('visibilitychange',schedule)
  addEventListener('resize',resize)
  addEventListener('scroll',update,{passive:true})
  setPaused(paused)
  resize()
})()

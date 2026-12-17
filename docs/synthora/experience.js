(() => {
  const byId = id => document.getElementById(id)
  const { start, change, details, slots } = Workflow
  let selected = start()
  let open = false
  let spanish = false
  const t = (en, es) => spanish ? es : en
  const dayName = day => day === 'thu' ? t('Thursday', 'Jueves') : t('Friday', 'Viernes')
  const equipment = () => selected.call ? t('Air conditioner', 'Aire acondicionado') : t('Printer', 'Impresora')
  const job = () => selected.call ? t('Check water leak', 'Revisar fuga de agua') : t('Clear paper jam', 'Eliminar atasco de papel')
  const samples = [
    ['Our printer P-204 keeps jamming. Could someone come on Thursday? Sorry, the office will be closed. Make that Friday.',
      'El papel se atasca en la impresora P-204. ¿Pueden venir el jueves? Perdón, la oficina estará cerrada. Mejor el viernes.'],
    ['The AC-12 unit is dripping water near the front desk. Could a technician check the leak on Thursday?',
      'El equipo AC-12 está goteando cerca de la recepción. ¿Podría un técnico revisar la fuga el jueves?']
  ]

  function make(tag, text = '') {
    const node = document.createElement(tag)
    node.textContent = text
    return node
  }

  function choices(type, options, value) {
    const bar = make('div')
    bar.className = 'choices'
    for (const [key, label, disabled = false] of options) {
      const button = make('button', label)
      button.type = 'button'
      button.disabled = disabled
      button.dataset.action = type + ':' + key
      button.setAttribute('aria-pressed', String(key === value))
      bar.append(button)
    }
    return bar
  }

  function summary() {
    const { call, day, slot, step } = selected
    const record = details(call)
    const list = make('dl')
    function row(label, value) {
      const pair = make('div')
      const data = make('dd')
      data.append(value)
      pair.append(make('dt', label), data)
      list.append(pair)
    }
    row(t('Equipment', 'Equipo'), equipment() + ' · ' + record.asset)
    row(t('Task', 'Trabajo'), job())
    if (step === 1) {
      const trail = make('span')
      if (record.days.length > 1) trail.append(make('s', dayName(record.days[0])))
      trail.append(make('strong', dayName(record.day)))
      row(t('Request', 'Solicitud'), trail)
    } else {
      row(t('Visit', 'Visita'), dayName(day) + ' · ' + slot + ':00')
    }
    return list
  }

  function renderStep() {
    const { call, step, day, slot, done } = selected
    const panel = byId('panel')
    const override = day !== details(call).day
    const titles = t(
      ['Choose a sample call.', 'Check the details.', 'Find a time on ' + dayName(day) + '.', 'Review the work order.'],
      ['Elige una llamada.', 'Verifica los datos.', 'Elige una hora para el ' + dayName(day).toLowerCase() + '.', 'Revisa la orden.']
    )
    const labels = t(
      ['Extract details', 'Check availability', 'Review order', 'Confirm demo order'],
      ['Extraer datos', 'Ver horarios', 'Revisar orden', 'Confirmar ejemplo']
    )
    byId('counter').textContent = done ? t('Demo complete', 'Demo completada') :
      t('Step ', 'Paso ') + '0' + (step+1) + ' / 04'
    byId('title').textContent = done ? t('Sample order confirmed.', 'Orden de ejemplo confirmada.') : titles[step]
    byId('back').hidden = done
    byId('back').textContent = step ? t('← Back', '← Atrás') : t('← Home', '← Inicio')
    byId('next').textContent = done ? t('Start over', 'Reiniciar') : labels[step]
    byId('next').disabled = step === 2 && !slot
    panel.replaceChildren()
    if (step === 0) {
      panel.append(choices('call', [[0, t('Printer', 'Impresora')], [1, t('Air conditioner', 'Aire acondicionado')]], call),
        make('blockquote', '“' + t(...samples[call]) + '”'))
    } else if (step === 1) {
      panel.append(summary(), make('p', t('Schedule for', 'Programar para')),
        choices('day', ['thu', 'fri'].map(d => [d, dayName(d)]), day))
    } else if (step === 2) {
      panel.append(choices('slot', ['09','10','13','14'].map(hour => [
        hour, hour + ':00', !slots[day].includes(hour)
      ]), slot), make('p', t('Times in Miami. Crossed-out slots are already booked.',
        'Hora de Miami. Los horarios tachados ya están reservados.')))
    } else {
      panel.append(summary(), make('p', done ?
        t('This simulation ends here. No technician was contacted.', 'Aquí termina la simulación. No se contactó a ningún técnico.') :
        t('Confirm this sample job locally. No booking will be sent.', 'Confirma el ejemplo en tu navegador. No se enviará ninguna reserva.')))
    }
    if (step > 0 && override && !done) {
      panel.append(make('strong', t('Manual change. The caller requested ', 'Cambio manual. El cliente pidió el ') +
        (spanish ? dayName(details(call).day).toLowerCase() : dayName(details(call).day)) + '.'))
    }
  }

  function showProgress() {
    const progress = byId('progress')
    progress.setAttribute('aria-label', t('Workflow', 'Proceso'))
    progress.replaceChildren()
    const names = t(['Call','Details','Schedule','Review'], ['Llamada','Datos','Horario','Revisión'])
    names.forEach((name, index) => {
      const item = make('li', name)
      item.dataset.index = '0' + (index + 1)
      if (open && index === selected.step) item.setAttribute('aria-current', 'step')
      if (open && index <= selected.step) item.className = 'reached'
      progress.append(item)
    })
  }

  function render() {
    document.body.classList.toggle('active', open)
    byId('workspace').hidden = !open
    byId('hero').hidden = open
    if (open) renderStep()
    showProgress()
  }

  function motionLabel() {
    const stopped = plasma.stopped()
    const pause = byId('pause')
    pause.setAttribute('aria-label', stopped ? t('Play motion', 'Activar animación') : t('Pause motion', 'Pausar animación'))
    pause.querySelector('path').setAttribute('d', stopped ? 'M5 3l9 6-9 6Z' : 'M6 4v10m6-10v10')
  }

  function translate() {
    document.documentElement.lang = spanish ? 'es' : 'en'
    byId('language').lang = spanish ? 'en' : 'es'
    byId('language').textContent = t('ES','EN')
    byId('language').setAttribute('aria-label', t('Español','English'))
    byId('gallery').textContent = t('← Gallery','← Galería')
    byId('kicker').textContent = t('Field service workflows','Servicio técnico')
    byId('lead').textContent = t('One call.','Una llamada.')
    byId('end').textContent = t('One work order.','Una orden.')
    byId('intro').textContent = t('Catch a last-minute correction, check the crew’s schedule and review the job before it goes out.',
      'Detecta un cambio de última hora, consulta la disponibilidad del equipo y revisa la orden antes de confirmarla.')
    byId('begin').textContent = t('Run the demo','Probar la demo')
    byId('notice').textContent = t('Sample calls · No live dispatch','Simulación · Sin envíos reales')
    motionLabel()
    render()
  }

  function navigate() {
    render()
    byId(open ? 'title' : 'lead').closest('h1,h2').focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }

  byId('begin').addEventListener('click', () => { open = true; navigate() })
  byId('back').addEventListener('click', () => {
    if (!selected.step) open = false
    selected = change(selected, 'back')
    navigate()
  })
  byId('next').addEventListener('click', () => {
    selected = change(selected, selected.done ? 'reset' : selected.step === 3 ? 'confirm' : 'next')
    navigate()
  })
  byId('panel').addEventListener('click', event => {
    const button = event.target.closest('button[data-action]')
    if (!button) return
    const action = button.dataset.action
    selected = change(selected, action)
    renderStep()
    byId('panel').querySelector('[aria-pressed="true"]').focus({ preventScroll: true })
  })
  byId('language').addEventListener('click', () => { spanish = !spanish; translate() })
  byId('pause').addEventListener('click', () => { plasma.toggle(); motionLabel() })
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', motionLabel)
  translate()
})()

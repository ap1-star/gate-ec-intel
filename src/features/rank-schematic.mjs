// Signal tracing is an illustration. The predictor supplies all reported marks and ranks.
const parts = {
  input: {label: 'Input resistor', detail: 'The input resistor carries current to the inverting junction.'},
  feedback: {label: 'Feedback resistor', detail: 'The feedback resistor connects the output to the inverting input.'},
  amplifier: {label: 'Op-amp output', detail: 'The non-inverting input is grounded. The ideal gain is −Rf/Rin.'}
};
const prompt = 'Select a component to trace its path.';

// Standard inverting amplifier, with the supply rails omitted for clarity.
// The feedback branch runs from the output node to the input summing junction.
const inputPath = 'M22 84 H64 l4 -7 7 14 7 -14 7 14 7 -14 7 14 4 -7 H180';
const feedbackPath = 'M328 105 V28 H248 l-4 -7 -7 14 -7 -14 -7 14 -7 -14 -7 14 -4 -7 H141 V84';
const outputPath = 'M274 105 H399';

const wire = path => `<path class="sch-wire-hit" d="${path}"/><path class="sch-wire" d="${path}"/><path class="sch-packet" pathLength="100" d="${path}"/>`;
const junction = (x,y) => `<circle class="sch-node" cx="${x}" cy="${y}" r="3.4"/>`;
const terminal = (x,y) => `<circle class="sch-terminal" cx="${x}" cy="${y}" r="3.8"/>`;
const label = (x,y,letter,sub) => `<text class="sch-type" x="${x}" y="${y}" text-anchor="middle">${letter}<tspan dy="3" font-size="11">${sub}</tspan></text>`;

export function rankSchematicHtml() {
  const buttons = Object.entries(parts).map(([key, part]) =>
    `<button type="button" class="sch-touch" data-schematic-part="${key}" aria-label="Trace ${part.label.toLowerCase()}" aria-pressed="false" aria-describedby="rankSchematicCaption"></button>`
  ).join('');
  return `<figure class="rank-schematic" data-rank-schematic data-active-path="" data-signal-motion="off" aria-label="Interactive inverting amplifier">
    <div class="rank-schematic-plate"><svg viewBox="0 0 420 173" role="img" aria-label="Inverting op-amp. The input resistor meets the feedback resistor at the negative input. The positive input is grounded.">
      <defs><pattern id="rankSchematicGrid" patternUnits="userSpaceOnUse" width="14" height="14"><circle class="sch-grid" cx="1" cy="1" r=".8"/></pattern></defs>
      <rect width="420" height="173" rx="4" fill="url(#rankSchematicGrid)"/>
      <path class="sch-guide" d="M1 14V1H14 M406 1h13v13 M419 159v13h-13 M14 172H1v-13"/>
      <g data-schematic-wire="input">${wire(inputPath)}${terminal(22,84)}${label(24,68,'V','in')}${label(86,65,'R','in')}</g>
      <g data-schematic-wire="feedback">${wire(feedbackPath)}${junction(141,84)}${junction(328,105)}${label(225,13,'R','f')}</g>
      <g data-schematic-wire="amplifier">
        <path class="sch-core" d="M180 59 L274 105 L180 151 Z"/>
        <path class="sch-sign" d="M187 84h9 M187 126h9 M191.5 121.5v9"/>
        <path class="sch-wire" d="M180 126H151V149 M139 149h24 M143 154h16 M147 159h8"/>
        ${wire(outputPath)}${terminal(399,105)}${label(392,89,'V','out')}
        <text class="sch-designator" x="216" y="109" text-anchor="middle">U1</text>
      </g></svg>${buttons}</div>
    <figcaption><strong>Inverting amplifier</strong><span id="rankSchematicCaption" data-schematic-caption>${prompt}</span></figcaption>
  </figure>`;
}

export function mountRankSchematic(element) {
  const figure = element?.matches?.('[data-rank-schematic]') ? element : element?.querySelector?.('[data-rank-schematic]');
  if (!figure) return {update(){}, destroy(){}};
  const doc = figure.ownerDocument, win = doc.defaultView;
  const media = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const caption = figure.querySelector('[data-schematic-caption]');
  const buttons = [...figure.querySelectorAll('[data-schematic-part]')];
  let hovered='', focused='', pinned='', enabled=true, visible=true, disposed=false, signature=null, timer=null;
  const cleanups = [];
  function on(target, type, callback) {
    target?.addEventListener?.(type, callback);
    cleanups.push(() => target?.removeEventListener?.(type, callback));
  }
  function partOf(target) {
    const part = target?.closest?.('[data-schematic-part],[data-schematic-wire]');
    return part?.dataset.schematicPart || part?.dataset.schematicWire || '';
  }
  function selectPath() {
    const current = hovered || focused || pinned;
    figure.dataset.activePath = current;
    caption.textContent = parts[current]?.detail ?? prompt;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.schematicPart === pinned));
  }
  function syncMotion() {
    figure.dataset.signalMotion = enabled && visible && !doc.hidden && !media?.matches ? 'on' : 'off';
  }
  on(figure,'pointerover',event => { hovered=partOf(event.target); selectPath(); });
  on(figure,'pointerout',event => { hovered=partOf(event.relatedTarget); selectPath(); });
  on(figure,'pointerdown',event => { hovered=partOf(event.target); selectPath(); });
  on(figure,'pointercancel',() => { hovered=''; selectPath(); });
  on(figure,'pointerup',event => { if(event.pointerType==='touch'){hovered='';selectPath();} });
  on(figure,'focusin',event => { hovered=''; focused=partOf(event.target); selectPath(); });
  on(figure,'focusout',event => { focused=partOf(event.relatedTarget); selectPath(); });
  on(figure,'click',event => {
    const part = partOf(event.target);
    if(!part)return;
    pinned = pinned===part ? '' : part;
    selectPath();
  });
  on(figure,'keydown',event => {
    if(event.key==='Escape'){hovered='';focused='';pinned='';selectPath();}
  });
  on(media,'change',syncMotion);
  on(doc,'visibilitychange',syncMotion);
  const observer = win.IntersectionObserver ? new win.IntersectionObserver(entries => {
    visible=entries.some(entry=>entry.isIntersecting);syncMotion();
  }) : null;
  observer?.observe(figure);
  syncMotion();
  return {
    update({marks=null,year=null,scenario='A',motion=true}={}) {
      if(disposed)return;
      enabled=motion;syncMotion();
      const next=[marks,year,scenario].join('|');
      if(signature===next)return;
      const previous=signature;
      signature=next;
      const level=Number.isFinite(marks)?Math.min(1,Math.max(0,(marks+20)/120)):.5;
      figure.style.setProperty('--signal-period',(1.85-level*.85).toFixed(2)+'s');
      if(previous===null || figure.dataset.signalMotion!=='on')return;
      figure.setAttribute('data-signal-preview','');
      win.clearTimeout(timer);
      timer=win.setTimeout(()=>figure.removeAttribute('data-signal-preview'),1800);
    },
    destroy(){
      disposed=true;observer?.disconnect();win.clearTimeout(timer);
      for(const remove of cleanups)remove();
      figure.dataset.signalMotion='off';
      figure.removeAttribute('data-signal-preview');
    }
  };
}

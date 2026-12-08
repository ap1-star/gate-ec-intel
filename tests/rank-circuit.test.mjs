import assert from 'node:assert/strict';
import test from 'node:test';
import {createRankCircuit} from '../src/features/rank-circuit.mjs';
import {rankSchematicHtml, mountRankSchematic} from '../src/features/rank-schematic.mjs';

// Step the browser clock explicitly, including frames where the pointer stays
// still. Capture the geometry drawn to the canvas without requiring a GPU.
function fieldFixture() {
  const document = new EventTarget();
  const window = new EventTarget();
  const media = new EventTarget();
  document.defaultView = window;
  document.hidden = false;
  media.matches = false;
  let now = 1000, nextId = 0, paintCount = 0;
  const frames = new Map();
  const geometry = [];
  const wires = [];
  let previous = null;
  let intersectionChanged = null;
  const context = {
    clearRect(x, y, width, height) {
      if (!x && !y && width >= rect.width && height >= rect.height) {
        paintCount++; geometry.length = 0; wires.length = 0;
      }
    },
    arc(...args) {geometry.push(args.slice(0, 3));},
    moveTo(x,y) {previous = [x,y];},
    lineTo(x,y) {
      if (previous) wires.push([...previous, x, y]);
      previous = [x,y];
    },
    beginPath() {previous = null;}, stroke() {}, fill() {}, setTransform() {}
  };
  const rect = {left:20, top:10, right:660, bottom:490, width:640, height:480};
  const canvas = {getContext:() => context, getBoundingClientRect:() => rect};
  const schematic = {getBoundingClientRect:() => ({left:350, top:30, width:210, height:120})};
  const container = Object.assign(new EventTarget(), {
    querySelector:selector => ({'[data-rank-circuit-field]':canvas,'[data-rank-schematic]':schematic})[selector],
    ownerDocument:document
  });
  Object.assign(window, {
    devicePixelRatio:1, innerWidth:700, innerHeight:520, matchMedia:() => media,
    IntersectionObserver:class {
      constructor(callback) {intersectionChanged = callback;}
      observe(target) {assert.equal(target, canvas);}
      disconnect() {intersectionChanged = null;}
    },
    requestAnimationFrame(callback) {frames.set(++nextId, callback); return nextId;},
    cancelAnimationFrame(id) {frames.delete(id);},
    getComputedStyle:() => ({getPropertyValue:() => ''}), performance:{now:() => now}
  });
  const field = createRankCircuit(container);
  function step(count = 1) {
    for (let index = 0; index < count; index++) {
      now += 1000 / 60;
      const pending = [...frames.values()];
      frames.clear();
      for (const callback of pending) callback(now);
    }
  }
  function input(type, properties = {}, focusedControl) {
    const event = Object.assign(new Event(type, {cancelable:true}), {
      clientX:320, clientY:240, pointerId:1, pointerType:'mouse', isPrimary:true, ...properties
    });
    if (focusedControl) Object.defineProperty(event, 'target', {value:focusedControl});
    assert(container.dispatchEvent(event), type + ' must preserve native controls and scrolling');
  }
  return {field, media, document, frames, step, input,
    positions:() => structuredClone(geometry), wires:() => structuredClone(wires), paints:() => paintCount,
    setInView:value => intersectionChanged?.([{isIntersecting:value}])};
}

test('a stationary pointer sends signals along printed conductors until it leaves', t => {
  const f = fieldFixture();
  t.after(() => f.field.destroy());
  f.step(300);
  assert.equal(f.frames.size, 0, 'the idle field releases its animation loop');
  const pads = new Set(f.positions().map(([x,y]) => JSON.stringify([x,y])));
  const conductors = f.wires();
  f.input('pointermove');
  f.step(12);
  const nearby = f.positions();
  const packets = nearby.filter(([x,y]) => !pads.has(JSON.stringify([x,y])));
  assert(packets.length > 0, 'at least one signal has moved beyond its stationary pad');
  for (const [x,y] of packets) {
    const onWire = conductors.some(([ax,ay,bx,by]) => {
      const dx = bx-ax, dy = by-ay;
      const t = Math.max(0, Math.min(1, ((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy || 1)));
      return Math.hypot(x-ax-t*dx, y-ay-t*dy) < 0.1;
    });
    assert(onWire, 'signal samples follow a segment of the schematic');
  }
  f.step(20);
  assert.notDeepEqual(f.positions(), nearby, 'hover motion continues between pointer events');
  assert.equal(f.frames.size, 1, 'only one frame is queued');
  f.input('pointerleave');
  f.step(300);
  assert.equal(f.frames.size, 0);
});

test('touch pulses finish after release and keyboard focus can animate the field', t => {
  const f = fieldFixture();
  t.after(() => f.field.destroy());
  f.step(300);
  const initial = f.positions();
  f.input('pointerdown', {pointerType:'touch'});
  f.step(12);
  assert.notDeepEqual(f.positions(), initial);
  f.input('pointerup', {pointerType:'touch'});
  f.step(300);
  assert.equal(f.frames.size, 0, 'a tap does not leave a floating cursor');
  const slider = {
    matches:selector => selector === ':focus-visible',
    getBoundingClientRect:() => ({left:40, top:80, width:70, height:44})
  };
  f.input('focusin', {}, slider);
  f.step(12);
  assert.equal(f.frames.size, 1);
  f.input('focusout');
  f.step(300);
  assert.equal(f.frames.size, 0);
});

test('marks, year and scenario update the circuit trace even when motion is paused', t => {
  const f = fieldFixture();
  t.after(() => f.field.destroy());
  f.field.update({motion:false, year:2025, marks:0, scenario:'A'});
  f.step();
  let previous = f.positions();
  for (const next of [{marks:-10}, {marks:55}, {year:2026}, {scenario:'B'}]) {
    f.field.update(next);
    f.step();
    const current = f.positions();
    assert.notDeepEqual(current, previous);
    assert(current.flat().every(Number.isFinite));
    assert.equal(f.frames.size, 0, 'data updates draw the selected trace once');
    previous = current;
  }
  f.input('pointermove');
  f.step(6);
  assert.deepEqual(f.positions(), previous);
});

test('reduced motion, an explicitly paused field, hidden tabs and unmount stop expressive frames', () => {
  const f = fieldFixture();
  try {
    f.input('pointermove');
    f.step(10);
    f.setInView(false);
    f.input('pointermove');
    f.field.pulse();
    assert.equal(f.frames.size, 0, 'an offscreen field cannot start a new loop');
    f.setInView(true);
    f.media.matches = true;
    f.media.dispatchEvent(new Event('change'));
    f.field.pulse();
    f.step(4);
    assert.equal(f.frames.size, 0);
    f.media.matches = false;
    f.media.dispatchEvent(new Event('change'));
    f.field.update({marks:55, year:2025, motion:false});
    f.input('pointermove');
    f.step(4);
    assert.equal(f.frames.size, 0);
    f.field.update({marks:65, year:2025, motion:true});
    f.input('pointermove');
    f.step(6);
    assert.equal(f.frames.size, 1);
    f.document.hidden = true;
    f.document.dispatchEvent(new Event('visibilitychange'));
    assert.equal(f.frames.size, 0);
    f.document.hidden = false;
    f.document.dispatchEvent(new Event('visibilitychange'));
    f.input('pointermove');
    f.step(6);
    assert.equal(f.frames.size, 1);
  } finally {
    f.field.destroy();
  }
  const finalPaints = f.paints();
  f.setInView(true);
  f.input('pointermove');
  f.media.dispatchEvent(new Event('change'));
  f.field.pulse();
  f.step(60);
  assert.equal(f.frames.size, 0);
  assert.equal(f.paints(), finalPaints);
});

test('the workspace can update and leave when the browser cannot draw a canvas', () => {
  const unavailable = {ownerDocument:{defaultView:{requestAnimationFrame() {assert.fail();}}},
    querySelector:() => ({getContext:() => null})};
  for (const root of [null, unavailable]) {
    const field = createRankCircuit(root);
    field.update({marks:55, year:2025, scenario:'A'});
    field.pulse();
    field.destroy();
  }
});

test('the static op-amp schematic includes its input, feedback and amplifier controls', () => {
  const html = rankSchematicHtml();
  assert.match(html, /<svg\b/);
  const controls = [...html.matchAll(/<button\b[^>]*data-schematic-part="([^"]+)"[^>]*>/g)];
  assert.deepEqual(controls.map(match => match[1]).sort(), ['amplifier','feedback','input']);
  for (const [button] of controls) {
    assert.match(button, /type="button"/);
    assert.match(button, /aria-pressed="false"/);
  }
  assert.match(html, /inverting/i);
});

test('a pinned op-amp branch can be explored by keyboard with animation paused', () => {
  const media=Object.assign(new EventTarget(),{matches:false});
  const win={matchMedia:()=>media,clearTimeout,setTimeout};
  const caption={textContent:''};
  const controls=['input','feedback','amplifier'].map(schematicPart=>({
    dataset:{schematicPart},closest(){return this;},
    setAttribute(name,value){this[name]=value;}
  }));
  const figure=Object.assign(new EventTarget(),{
    ownerDocument:Object.assign(new EventTarget(),{defaultView:win,hidden:false}),
    matches:()=>true,dataset:{},style:{setProperty(){}},
    querySelector:()=>caption,querySelectorAll:()=>controls,removeAttribute(){}
  });
  const activate=(type,control,extra={})=>{
    const event=Object.assign(new Event(type),extra);
    Object.defineProperty(event,'target',{value:control});
    figure.dispatchEvent(event);
  };
  const schematic=mountRankSchematic(figure);
  schematic.update({motion:false,marks:55,year:2025});
  assert.equal(figure.dataset.signalMotion,'off');
  activate('pointerover',controls[1]);
  activate('click',controls[1]);
  assert.equal(controls[1]['aria-pressed'],'true');
  activate('focusin',controls[0]);
  assert.equal(figure.dataset.activePath,'input');
  assert.match(caption.textContent,/input resistor/i);
  activate('focusout',controls[0]);
  assert.equal(figure.dataset.activePath,'feedback');
  activate('keydown',controls[0],{key:'Escape'});
  assert.equal(figure.dataset.activePath,'');
  assert.equal(controls[1]['aria-pressed'],'false');
  schematic.destroy();
  activate('pointerover',controls[2]);
  assert.equal(figure.dataset.activePath,'');
});

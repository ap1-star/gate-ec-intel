import assert from 'node:assert/strict';
import test from 'node:test';
import {createRankMolecules} from '../src/features/rank-molecules.mjs';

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
  let intersectionChanged = null;
  const gradient = () => ({addColorStop() {}});
  const context = {
    clearRect() {paintCount++; geometry.length = 0;},
    arc(...args) {geometry.push(args.slice(0, 3));},
    moveTo() {}, lineTo() {}, beginPath() {}, stroke() {}, fill() {},
    setTransform() {}, createRadialGradient:gradient
  };
  const rect = {left:20, top:10, right:660, bottom:490, width:640, height:480};
  const canvas = {getContext:() => context, getBoundingClientRect:() => rect};
  const specimen = {getBoundingClientRect:() => ({left:350, top:30, width:210, height:120})};
  const container = Object.assign(new EventTarget(), {
    querySelector:selector => ({'[data-rank-molecules]':canvas,'[data-rank-specimen]':specimen})[selector],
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
  const field = createRankMolecules(container);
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
    positions:() => structuredClone(geometry), paints:() => paintCount,
    setInView:value => intersectionChanged?.([{isIntersecting:value}])};
}

test('molecules continue to respond to a stationary cursor and settle after it leaves', t => {
  const f = fieldFixture();
  t.after(() => f.field.destroy());
  f.step(300);
  assert.equal(f.frames.size, 0, 'the idle field releases its animation loop');
  f.input('pointermove');
  f.step(12);
  const nearby = f.positions();
  assert(nearby.length > 0, 'molecule nodes were painted');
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

test('marks, year and scenario each change the static molecular structure while motion is paused', t => {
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
    assert.equal(f.frames.size, 0, 'data updates draw the paused pose once');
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
    const field = createRankMolecules(root);
    field.update({marks:55, year:2025, scenario:'A'});
    field.pulse();
    field.destroy();
  }
});

// Decorative molecular structures. Their pose follows the controls; rank values come from the predictor.
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
const tau = Math.PI * 2;
const fallbackColors = ['#63a9ad', '#ac94ca', '#d1a673'];
const noop = () => {};
const inert = {update:noop, pulse:noop, destroy:noop};

// The main specimen has a six-member ring, side groups and a tetrahedral centre.
// x, y, z, radius and colour index are expressed in molecular coordinates.
const atoms = [
  [-1.34,-.34,.08,.19,0],[-.84,-.93,-.02,.18,0],[-.10,-.77,.13,.17,0],
  [.18,-.04,.33,.23,1],[-.33,.54,.20,.17,0],[-1.08,.39,.07,.19,0],
  [.90,.15,.58,.26,0],[1.50,-.37,.30,.19,2],[.96,.94,.28,.17,1],
  [.96,.20,1.46,.14,2],[-1.59,.90,-.12,.17,1],[-1.98,-.53,.28,.15,2]
];
const bonds = [
  [0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],
  [3,6,1],[6,7,1],[6,8,1],[6,9,1],[5,10,1],[0,11,1]
];
const motifs = [
  {points:[[-1,0],[-.48,-.84],[.5,-.84],[1,0],[.48,.84],[-.5,.84],[1.88,.19]],edges:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[3,6]]},
  {points:[[-1,.40],[0,.05],[.66,-.72],[.72,.82]],edges:[[0,1],[1,2],[1,3]]},
  {points:[[-1.65,.45],[-.70,-.24],[.2,.35],[1.12,-.36],[1.77,.12]],edges:[[0,1],[1,2],[2,3],[3,4]]}
];

function makeLattice(width,height) {
  const columns=clamp(Math.round(width/150),2,14), rows=clamp(Math.round(height/133),2,10);
  let seed=9427;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const cells=[];
  for(let y=0;y<rows;y++) for(let x=0;x<columns;x++) {
    cells.push({x:(x+.2+.6*random())*width/columns, y:(y+.2+.6*random())*height/rows,
      motif:motifs[Math.floor(random()*motifs.length)], tilt:random()*tau,
      radius:6+random()*8, color:Math.floor(random()*3), opacity:.15+random()*.20});
  }
  return cells;
}

export function createRankMolecules(container) {
  const canvas=container?.querySelector?.('[data-rank-molecules]');
  const doc=container?.ownerDocument, win=doc?.defaultView;
  if(!canvas?.getContext||!win?.requestAnimationFrame)return inert;
  let ctx;
  try {ctx=canvas.getContext('2d');} catch {return inert;}
  if(!ctx)return inert;
  const guide=container.querySelector('[data-rank-specimen]');
  const preference=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const now=()=>win.performance.now();
  const removers=[];
  function listen(target,event,handler,options) {
    target?.addEventListener?.(event,handler,options);
    removers.push(()=>target?.removeEventListener?.(event,handler,options));
  }

  let width=0,height=0,dpr=0,left=0,top=0,lattice=[],specimen=null;
  let colors=fallbackColors,highlight='#f1f4ee',shade='#243643';
  let frame=null,visible=true,disposed=false,geometryDirty=true,themeDirty=true;
  let motion=true,marks=null,year=null,scenario='A',phase=0,until=0,lastTime=null;
  let pointer=null,focus=null,lastAim=null,waves=[],yaw=-.26,pitch=.27,turn=0,surfacePulse=null;
  const animated=()=>motion&&!preference?.matches;
  function cancel(){
    if(frame!==null)win.cancelAnimationFrame(frame);
    frame=null;lastTime=null;
  }
  function schedule(){
    if(!disposed&&!doc.hidden&&visible&&frame===null)frame=win.requestAnimationFrame(paint);
  }
  function geometry(){
    const rect=canvas.getBoundingClientRect();
    left=rect.left;top=rect.top;
    const w=Math.round(rect.width),h=Math.round(rect.height);
    const ratio=Math.min(win.devicePixelRatio||1,2,Math.sqrt(3400000/Math.max(1,w*h)));
    if(w!==width||h!==height||ratio!==dpr) {
      width=w;height=h;dpr=ratio;
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      lattice=makeLattice(width,height);
    }
    const g=guide?.getBoundingClientRect();
    specimen=g&&g.width>8&&g.height>8?{x:g.left-left+g.width/2,y:g.top-top+g.height/2,
      scale:Math.min(g.width/4.55,g.height/2.80),width:g.width,height:g.height}:null;
    geometryDirty=false;
  }
  function palette(){
    const style=win.getComputedStyle(container);
    const token=(name,fallback)=>style.getPropertyValue(name).trim()||fallback;
    colors=['--rank-a','--rank-b','--rank-c'].map((name,i)=>token(name,fallbackColors[i]));
    highlight=token('--text','#f1f4ee');shade=token('--surface','#243643');themeDirty=false;
  }
  function line(x1,y1,x2,y2,color,opacity,weight=1) {
    ctx.beginPath();ctx.strokeStyle=color;ctx.globalAlpha=opacity;ctx.lineWidth=weight;
    ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  }
  function dot(x,y,r,color,opacity) {
    ctx.beginPath();ctx.fillStyle=color;ctx.globalAlpha=opacity;ctx.arc(x,y,r,0,tau);ctx.fill();
  }
  function motifAt(motif,x,y,tilt,size,color,alpha) {
    const c=Math.cos(tilt)*size,s=Math.sin(tilt)*size;
    const points=motif.points.map(([a,b])=>[x+a*c-b*s,y+a*s+b*c]);
    for(const [i,j] of motif.edges)line(...points[i],...points[j],color,alpha,1);
    for(const [i,p] of points.entries())dot(...p,i===1?2.65:1.6,color,Math.min(1,alpha*1.6));
  }
  function drawSpecimen(probe,dt,active) {
    if(!specimen||specimen.y+specimen.height/2<0||specimen.y-specimen.height/2>height)return;
    const {x,y,scale}=specimen;
    const chosen=['A','B','C'].indexOf(scenario),slot=Math.max(0,chosen);
    const value=marks===null ? .34 : clamp((marks+20)/120,0,1);
    const yearBias=year===null?0:((year%7)-3)*.09;
    const dx=probe?clamp((probe.x-x)/Math.max(specimen.width,180),-1,1):0;
    const dy=probe?clamp((probe.y-y)/Math.max(specimen.height,100),-1,1):0;
    // Holding a pointer over the specimen keeps turning it, even between input events.
    if(pointer&&probe&&Math.abs(probe.x-x)<specimen.width/2&&Math.abs(probe.y-y)<specimen.height/2)turn+=dt*.00048;
    const targetYaw=turn-.62+value*.83+yearBias+slot*.17+dx*.80+(active?Math.sin(phase*1.2)*.12:0);
    const targetPitch=.21+dy*.56+slot*.05+(active?Math.cos(phase*.85)*.08:0);
    const smooth=animated()?1-Math.exp(-dt/85):1;
    yaw+=(targetYaw-yaw)*smooth;pitch+=(targetPitch-pitch)*smooth;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const nodes=atoms.map(([ax,ay,az,r,tint])=>{
      const rx=ax*cy+az*sy,rz=az*cy-ax*sy,z=ay*sp+rz*cp;
      const projection=scale*5/(5-z*.57);
      return {x:x+rx*projection,y:y+(ay*cp-rz*sp)*projection,z,r:r*projection,tint:(tint+slot)%3};
    });
    // Painter's order interleaves foreground atoms and bonds to preserve depth during rotation.
    const order=[...nodes.map((node,i)=>({z:node.z+.015,node:i})),
      ...bonds.map(([a,b,order])=>({z:(nodes[a].z+nodes[b].z)/2,bond:[a,b,order]}))].sort((a,b)=>a.z-b.z);
    ctx.lineCap='round';
    for(const item of order) {
      if(item.bond){
        const [a,b,multiplicity]=item.bond,p=nodes[a],q=nodes[b],dx=q.x-p.x,dy=q.y-p.y,len=Math.hypot(dx,dy)||1;
        const ux=dx/len,uy=dy/len,ink=colors[p.tint],gap=multiplicity===2?scale*.046:0;
        const startX=p.x+ux*p.r*.76,startY=p.y+uy*p.r*.76,endX=q.x-ux*q.r*.76,endY=q.y-uy*q.r*.76;
        for(const side of multiplicity===2?[-1,1]:[0]){
          const ox=-uy*gap*side,oy=ux*gap*side,weight=Math.max(1.1,scale*(multiplicity===2 ? .052 : .086));
          line(startX+ox,startY+oy,endX+ox,endY+oy,ink,.88,weight);
          line(startX+ox,startY+oy-weight*.18,endX+ox,endY+oy-weight*.18,highlight,.42,weight*.28);
        }
      }else{
        const p=nodes[item.node],color=colors[p.tint];
        const gradient=ctx.createRadialGradient(p.x-p.r*.35,p.y-p.r*.42,0,p.x,p.y,p.r);
        gradient.addColorStop(0,'#f9faf5');gradient.addColorStop(.23,color);gradient.addColorStop(.65,color);gradient.addColorStop(1,shade);
        dot(p.x,p.y,p.r,gradient,.96);
      }
    }
  }
  function paint(time){
    frame=null;
    if(disposed||doc.hidden||!visible)return;
    if(geometryDirty)geometry();if(themeDirty)palette();
    if(!width||!height)return;
    const expressive=animated(),dt=lastTime===null?32:clamp(time-lastTime,0,64);
    if(lastTime!==null&&time-lastTime<26&&expressive){schedule();return;}
    lastTime=time;
    if(expressive)phase+=dt/1000;
    ctx.clearRect(0,0,width,height);
    const aim=expressive?(pointer||focus):null;
    const probe=aim?{x:aim.x-left,y:aim.y-top}:null;
    const active=!!aim;
    const length=clamp(width*.18,100,175);
    const level=marks===null?0:clamp(marks/100,-.2,1);
    for(const cell of lattice) {
      if(specimen&&Math.abs(cell.x-specimen.x)<specimen.width*.55&&Math.abs(cell.y-specimen.y)<specimen.height*.57)continue;
      const dx=probe?probe.x-cell.x:0,dy=probe?probe.y-cell.y:0;
      const proximity=probe?Math.max(0,1-Math.hypot(dx,dy)/length):0;
      const tilt=cell.tilt+level*.26+proximity*(Math.sin(phase*1.7+cell.tilt)*.38+.45);
      motifAt(cell.motif,cell.x+dx*proximity*.32,cell.y+dy*proximity*.32,tilt,
        cell.radius*(1+proximity*.46),colors[cell.color],cell.opacity+proximity*.35);
    }
    const accent=colors[Math.max(0,['A','B','C'].indexOf(scenario))];
    if(probe){
      const glow=ctx.createRadialGradient(probe.x,probe.y,0,probe.x,probe.y,length*.68);
      glow.addColorStop(0,accent);glow.addColorStop(1,'transparent');
      dot(probe.x,probe.y,length*.68,glow,.14);
      // A small three-atom cluster follows even when the pointer rests between lattice sites.
      const angle=phase*.68, drift=3*Math.sin(phase*1.43);
      motifAt(motifs[1],probe.x+20+drift,probe.y-18,angle,12,accent,.95);
    }
    waves=expressive?waves.filter(w=>time-w.at<680):[];
    for(const w of waves){
      const age=clamp((time-w.at)/680,0,1),r=9+(1-(1-age)**2)*61;
      const px=w.x-left,py=w.y-top;
      ctx.globalAlpha=(1-age)*.42;ctx.strokeStyle=accent;ctx.lineWidth=1.25;
      ctx.beginPath();ctx.arc(px,py,r,0,tau);ctx.stroke();
      if(!probe)motifAt(motifs[1],px+8,py-10,w.at*.001+age*.55,11+age*5,accent,(1-age)*.85);
    }
    drawSpecimen(probe,dt,active);ctx.globalAlpha=1;
    // A hovering pointer sustains the orbit. A focused control comes to rest after its cue.
    if(expressive&&(pointer||waves.length||time<until))schedule();
    else lastTime=null;
  }
  function wake(duration=360){
    if(animated())until=Math.max(until,now()+duration);
    schedule();
  }
  function pulse(){
    if(disposed||!animated()||doc.hidden||!visible)return;
    const point=pointer||focus||lastAim;
    if(point){
      const at=now(),prior=waves.at(-1);
      if(!prior||at-prior.at>85||Math.hypot(point.x-prior.x,point.y-prior.y)>65){
        waves=waves.slice(-3);waves.push({...point,at});
      }
    }
    wake(700);
  }
  function aim(event){
    if(!animated()||!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY))return;
    pointer={x:event.clientX,y:event.clientY};lastAim=pointer;schedule();
  }
  function release(){pointer=null;wake(430);}
  function lightSurface(event){
    if(!animated()||doc.hidden||!visible)return;
    const surface=event.target.closest?.('.rank-masthead,.rank-result-panel,.rank-input-panel,.rank-scenarios-section,.rank-relationship-panel,.rank-history-section,.rank-methodology,.rank-next-actions');
    if(!surface?.animate)return;
    surfacePulse?.cancel();
    surfacePulse=surface.animate([
      {boxShadow:'inset 0 0 0 1px var(--rank-edge-active)'},
      {boxShadow:'inset 0 0 0 1px transparent'}
    ],{duration:430,easing:'ease-out'});
  }
  const passive={passive:true};
  listen(container,'pointerenter',aim,passive);
  listen(container,'pointermove',aim,passive);
  listen(container,'pointerdown',event=>{aim(event);pulse();lightSurface(event);},passive);
  listen(container,'pointerup',event=>{if(event.pointerType!=='mouse')release();},passive);
  listen(container,'pointercancel',release,passive);
  listen(container,'pointerleave',release,passive);
  listen(container,'focusin',event=>{
    if(!animated()||!event.target.matches?.(':focus-visible'))return;
    const box=event.target.getBoundingClientRect();
    focus={x:box.left+box.width/2,y:box.top+box.height/2};pointer=null;lastAim=focus;pulse();
  });
  listen(container,'focusout',()=>{focus=null;wake(340);});
  function refreshGeometry(){geometryDirty=true;schedule();}
  listen(win,'scroll',refreshGeometry,{passive:true,capture:true});listen(win,'resize',refreshGeometry,passive);
  const resize=win.ResizeObserver?new win.ResizeObserver(refreshGeometry):null;
  if(resize){resize.observe(canvas);if(guide)resize.observe(guide);}
  const visibleObserver=win.IntersectionObserver?new win.IntersectionObserver(entries=>{
    visible=entries.some(entry=>entry.isIntersecting);
    if(!visible){pointer=null;focus=null;waves=[];cancel();}else refreshGeometry();
  }):null;
  visibleObserver?.observe(canvas);
  function rest(){
    surfacePulse?.cancel();surfacePulse=null;
    pointer=null;focus=null;lastAim=null;waves=[];until=0;cancel();schedule();
  }
  listen(doc,'visibilitychange',rest);
  listen(win,'blur',rest);
  listen(preference,'change',rest);
  const themeObserver=win.MutationObserver?new win.MutationObserver(()=>{themeDirty=true;schedule();}):null;
  if(themeObserver&&doc.documentElement)themeObserver.observe(doc.documentElement,{attributes:true,attributeFilter:['data-theme','data-effective-theme','class','style']});
  schedule();
  return {
    update(next={}){
      if(disposed)return;
      const previousMotion=motion;
      if(typeof next.motion==='boolean')motion=next.motion;
      const numeric=value=>value===null||value===undefined||value===''||!Number.isFinite(Number(value))?null:Number(value);
      const nextMarks='marks' in next?numeric(next.marks):marks;
      const nextYear='year' in next?numeric(next.year):year;
      const nextScenario=['A','B','C'].includes(next.scenario)?next.scenario:scenario;
      const changed=nextMarks!==marks||nextYear!==year||nextScenario!==scenario;
      marks=nextMarks;year=nextYear;scenario=nextScenario;
      if(previousMotion!==motion)rest();
      if(changed)wake(530);
    },
    pulse,
    destroy(){
      surfacePulse?.cancel();surfacePulse=null;
      disposed=true;cancel();resize?.disconnect();visibleObserver?.disconnect();themeObserver?.disconnect();
      for(const remove of removers)remove();
      waves=[];lattice=[];ctx.clearRect(0,0,width,height);
    }
  };
}

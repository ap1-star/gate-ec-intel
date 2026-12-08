// Decorative RC networks behind Rank Intelligence. The predictor owns all numeric estimates.
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
const fallbackColors = ['#63a9ad', '#ac94ca', '#d1a673'];
const noop = () => {};
const inert = {update:noop, pulse:noop, destroy:noop};

const resistor = [[26,0],[29,-4],[33,4],[37,-4],[41,4],[45,-4],[49,4],[52,0]];
const inputLead = [[0,8],[9,8],[17,0]];
const outputLead = [[62,0],[77,0],[87,10],[102,10]];
const branchParts = [
  // Shunt capacitor between the output node and a ground symbol.
  [[[62,0],[62,14]],[[56,14],[68,14]],[[56,18],[68,18]],[[62,18],[62,26]]],
  // A second resistor completes a voltage divider to ground.
  [[[62,0],[62,7],[59,9],[65,12],[59,15],[65,18],[59,21],[62,23],[62,26]]]
];
const ground = [[[56,26],[68,26]],[[58.5,29],[65.5,29]],[[61,32],[63,32]]];

function layoutBoard(width,height){
  const cols=clamp(Math.round(width/195),1,12), rows=clamp(Math.round(height/128),1,10);
  const cw=width/cols,ch=height/rows,scale=Math.min(cw/125,ch/63,1.55);
  const board=[];
  for(let row=0; row<rows; row++)for(let col=0; col<cols; col++){
    const id=row*cols+col;
    const flip=(row+col)%2===1?-1:1;
    const x=cw*(col+.5)-51*scale*flip,y=ch*(row+((row+2*col)%3===0?.32:.48));
    const point=([px,py])=>({x:x+px*scale*flip,y:y+py*scale});
    // Rounded pads mark terminals. The signal path follows each bend of the series resistor.
    const route=[...inputLead,...resistor,...outputLead].map(point);
    const lengths=[0];
    for(let i=1;i<route.length;i++)lengths.push(lengths[i-1]+Math.hypot(route[i].x-route[i-1].x,route[i].y-route[i-1].y));
    board.push({id,route,lengths,total:lengths.at(-1),
      parts:[...branchParts[(row+col)%2],...ground].map(part=>part.map(point)),junction:point([62,0]),
      left:Math.min(x,x+102*scale*flip)-4,right:Math.max(x,x+102*scale*flip)+4,top:y-5*scale,bottom:y+34*scale});
  }
  return board;
}

function pointOn(net,distance){
  const d=clamp(distance,0,net.total);
  let i=1;
  while(i<net.route.length-1&&net.lengths[i]<d)i++;
  const start=net.route[i-1],end=net.route[i],fraction=(d-net.lengths[i-1])/(net.lengths[i]-net.lengths[i-1]);
  return {x:start.x+fraction*(end.x-start.x),y:start.y+fraction*(end.y-start.y)};
}

// Project onto a conductor so a press energizes the wire closest to the actual contact point.
function nearestWire(nets,point){
  let closest=null,minDistance=Infinity;
  for(const net of nets){
    for(let i=1;i<net.route.length;i++){
      const a=net.route[i-1],b=net.route[i],dx=b.x-a.x,dy=b.y-a.y,length=net.lengths[i]-net.lengths[i-1];
      const t=clamp(((point.x-a.x)*dx+(point.y-a.y)*dy)/(length*length),0,1);
      const d=(a.x+t*dx-point.x)**2+(a.y+t*dy-point.y)**2;
      if(d<minDistance){closest={net,distance:net.lengths[i-1]+t*length};minDistance=d;}
    }
  }
  return closest;
}

export function createRankCircuit(container) {
  const canvas=container?.querySelector?.('[data-rank-circuit-field]');
  const doc=container?.ownerDocument, win=doc?.defaultView;
  if(!canvas?.getContext||!win?.requestAnimationFrame)return inert;
  let ctx;
  try {ctx=canvas.getContext('2d');} catch {return inert;}
  if(!ctx)return inert;
  const guide=container.querySelector('[data-rank-schematic]');
  const preference=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const now=()=>win.performance.now();
  const removers=[];
  function listen(target,event,handler,options) {
    target?.addEventListener?.(event,handler,options);
    removers.push(()=>target?.removeEventListener?.(event,handler,options));
  }

  let width=0,height=0,dpr=0,left=0,top=0,board=[],nets=[],guideBox=null;
  let colors=fallbackColors;
  let frame=null,visible=true,disposed=false,geometryDirty=true,themeDirty=true;
  let motion=true,marks=null,year=null,scenario='A',phase=0,until=0,lastTime=null;
  let pointer=null,focus=null,lastAim=null,packets=[],surfacePulse=null;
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
      board=w&&h?layoutBoard(w,h):[];
    }
    const g=guide?.getBoundingClientRect();
    guideBox=g&&g.width>0&&g.height>0?{left:g.left-left-5,top:g.top-top-5,
      right:g.left-left+g.width+5,bottom:g.top-top+g.height+5}:null;
    nets=board.filter(net=>!guideBox||net.right<guideBox.left||net.left>guideBox.right||net.bottom<guideBox.top||net.top>guideBox.bottom);
    geometryDirty=false;
  }
  function palette(){
    const style=win.getComputedStyle(container);
    const token=(name,fallback)=>style.getPropertyValue(name).trim()||fallback;
    colors=['--rank-a','--rank-b','--rank-c'].map((name,i)=>token(name,fallbackColors[i]));
    themeDirty=false;
  }
  function line(points,color,alpha,weight){
    ctx.beginPath();ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.lineWidth=weight;
    ctx.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
    ctx.stroke();
  }
  function pad(point,radius,color,alpha,filled){
    ctx.beginPath();ctx.globalAlpha=alpha;ctx.arc(point.x,point.y,radius,0,Math.PI*2);
    if(filled){ctx.fillStyle=color;ctx.fill();}
    else{ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();}
  }
  function drawPacket(net,distance,color,alpha){
    const end=clamp(distance,0,net.total);
    const start=Math.max(0,end-15);
    const trail=[pointOn(net,start)];
    for(let i=1;i<net.route.length-1;i++)if(net.lengths[i]>start&&net.lengths[i]<end)trail.push(net.route[i]);
    const head=pointOn(net,end);
    trail.push(head);
    line(trail,color,alpha*.34,5);
    line(trail,color,alpha,1.65);
    pad(head,2.2,color,alpha,true);
  }
  function asLocal(point){return {x:point.x-left,y:point.y-top};}
  const inGuide=point=>guideBox&&point.x>=guideBox.left&&point.x<=guideBox.right&&point.y>=guideBox.top&&point.y<=guideBox.bottom;
  function paint(time){
    frame=null;
    if(disposed||doc.hidden||!visible)return;
    if(geometryDirty)geometry();
    if(themeDirty)palette();
    if(!width||!height)return;
    const expressive=animated();
    if(lastTime!==null&&time-lastTime<26&&expressive){schedule();return;}
    const elapsed=lastTime===null?0:clamp(time-lastTime,0,64);
    lastTime=time;if(expressive)phase+=elapsed;
    ctx.clearRect(0,0,width,height);
    if(!nets.length){lastTime=null;return;}
    const aim=expressive&&(pointer||focus),probe=aim?asLocal(aim):null;
    const target=probe&&!inGuide(probe)?nearestWire(nets,probe):null;
    const slot=['A','B','C'].indexOf(scenario),accent=colors[slot];
    const level=marks===null?0:clamp((marks+20)/120,0,1);
    const selection=nets[((year??0)+slot)%nets.length];
    for(const net of nets){
      const active=net===target?.net,chosen=net===selection&&marks!==null;
      const ink=active||chosen?accent:colors[net.id%3];
      const alpha=active?.65:chosen?.36:.18;
      line(net.route,ink,alpha,active?1.6:1);
      for(const part of net.parts)line(part,ink,alpha,1);
      pad(net.route[0],2.65,ink,alpha+.10,false);
      pad(net.route.at(-1),2.65,ink,alpha+.10,false);
      pad(net.junction,2.1,ink,alpha+.10,true);
      if(chosen&&!active)drawPacket(net,net.total*level,accent,.72);
    }
    if(target){
      const head=(target.distance+phase*(.065+.06*level))%target.net.total;
      drawPacket(target.net,head,accent,.99);
    }
    packets=expressive?packets.filter(packet=>time-packet.at<760):[];
    for(const packet of packets){
      const origin=asLocal(packet);
      if(inGuide(origin))continue;
      const hit=nearestWire(nets,origin);
      const t=clamp((time-packet.at)/760,0,1);
      const end=(hit.distance+t*hit.net.total*.80)%hit.net.total;
      drawPacket(hit.net,end,accent,.97*(1-t*t));
    }
    // One brief sweep on the selected rail accompanies changes made without a pointing device.
    if(expressive&&!target&&time<until&&marks!==null)
      drawPacket(selection,selection.total*clamp(1-(until-time)/520,0,1),accent,.84);
    ctx.globalAlpha=1;
    if(expressive&&((pointer&&target)||packets.length||time<until))schedule();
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
      const at=now(),prior=packets.at(-1);
      if(!prior||at-prior.at>85||Math.hypot(point.x-prior.x,point.y-prior.y)>65){
        packets=packets.slice(-3);packets.push({...point,at});
      }
    }
    wake(700);
  }
  function aim(event){
    if(!animated()||!visible||doc.hidden||!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY))return;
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
    if(!visible){pointer=null;focus=null;packets=[];cancel();}else refreshGeometry();
  }):null;
  visibleObserver?.observe(canvas);
  function rest(){
    surfacePulse?.cancel();surfacePulse=null;
    pointer=null;focus=null;lastAim=null;packets=[];until=0;cancel();schedule();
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
      if(changed)wake(520);
    },
    pulse,
    destroy(){
      surfacePulse?.cancel();surfacePulse=null;
      disposed=true;cancel();resize?.disconnect();visibleObserver?.disconnect();themeObserver?.disconnect();
      for(const remove of removers)remove();
      packets=[];nets=[];board=[];ctx.clearRect(0,0,width,height);
    }
  };
}

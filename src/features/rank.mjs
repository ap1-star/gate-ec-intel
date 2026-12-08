import {predictRank,rankSeries,historicalComparison,REFERENCE,SUPPORTED_YEARS,CATEGORIES,SOURCE_LINKS,safeSourceUrl,CAREER_DATA_VERSION} from '../domains/career/index.mjs';
import {createRankMolecules} from './rank-molecules.mjs';

// The presentation consumes the preserved predictor. No model or reference input is changed here.
export const RANK_SCENARIO_IDS=Object.freeze(['A','B','C']);
const EXAMPLE_MARKS=[35,55,75];
export function rankInputSupport(year){
 return Number(year)===2026?{minimum:REFERENCE.RECONSTRUCTED_2026_EXTERNAL_CURVE.supported_marks.minimum,maximum:REFERENCE.RECONSTRUCTED_2026_EXTERNAL_CURVE.supported_marks.maximum}:{minimum:-20,maximum:100};
}
export function evaluateRankScenarios({year,category='GEN',toughness=0,scenarios=[]}){
 return scenarios.slice(0,3).map(scenario=>{
  const value=scenario.marks;
  if(scenario.inputError)return {...scenario,result:null,error:scenario.inputError,empty:false};
  if(value===null||value===undefined||String(value).trim()==='')return {...scenario,result:null,error:'',empty:true};
  try{return {...scenario,result:predictRank({marks:value,year,category,toughness:Number(year)===2027?toughness:0}),error:'',empty:false};}
  catch(error){return {...scenario,result:null,error:error.message,empty:false};}
 });
}
const curveCache=new Map();
function cachedCurve(year,category,toughness){
 const key=[year,category,Number(year)===2027?toughness:0].join(':');
 if(!curveCache.has(key))curveCache.set(key,rankSeries(Number(year),category,Number(year)===2027?Number(toughness):0));
 return curveCache.get(key);
}
export function createRankChartModel({year,category='GEN',toughness=0,scenarios=[],referenceYear='',width=760,height=330}){
 const support=rankInputSupport(year),curve=cachedCurve(year,category,toughness);
 const reference=referenceYear&&Number(referenceYear)!==Number(year)?cachedCurve(referenceYear,category,0).filter(point=>point.marks>=support.minimum&&point.marks<=support.maximum):[];
 const evaluations=evaluateRankScenarios({year,category,toughness,scenarios});
 const maximumRank=Math.max(10,...curve.map(point=>point.rank),...reference.map(point=>point.rank));
 const left=58,right=width-24,top=30,bottom=height-46;
 const x=marks=>left+(marks-support.minimum)/(support.maximum-support.minimum)*(right-left);
 const y=rank=>top+Math.log10(Math.max(1,rank))/Math.log10(maximumRank)*(bottom-top);
 const anchor=REFERENCE.DATA.years_data.find(row=>row.year===Number(year));
 const sourceAnchor=anchor&&Number(year)!==2027&&Number.isFinite(anchor.air1_marks)&&anchor.air1_marks>=support.minimum&&anchor.air1_marks<=support.maximum?{marks:anchor.air1_marks,rank:1,x:x(anchor.air1_marks),y:y(1)}:null;
 const tickCount=width<500?2:4;
 return {width,height,support,maximumRank,left,right,top,bottom,
  curve:curve.map(point=>({...point,x:x(point.marks),y:y(point.rank)})),
  reference:reference.map(point=>({...point,x:x(point.marks),y:y(point.rank)})),
  yTicks:[1,10,100,1000,10000,100000,1000000].filter(value=>value<=maximumRank).map(value=>({value,y:y(value)})),
  xTicks:Array.from({length:tickCount+1},(_,i)=>{const value=support.minimum+(support.maximum-support.minimum)*i/tickCount;return {value,x:x(value)};}),
  markers:evaluations.filter(item=>item.result).map(item=>({id:item.id,result:item.result,x:x(item.result.marks),y:y(item.result.rank),lowY:y(item.result.lowRank),highY:y(item.result.highRank),baselineY:bottom})),
  sourceAnchor
 };
}
export function rankHandoff(result){
 if(!result)return null;
 return {admissions:{rank:result.rank,score:result.score,category:result.category,year:result.year,scoreBasis:'model_approximation',metric:'gate_score'},
  psu:{score:result.score,category:result.category,scoreBasis:'model_approximation'}};
}

// Plot the same model on a logarithmic AIR axis. The active point uses the
// exact prediction, including between the sampled points of the model curve.
function flowProfile(year,category,toughness,items){
 const support=rankInputSupport(year),curve=cachedCurve(year,category,toughness);
 const left=10,right=470,top=9,bottom=121;
 const x=marks=>left+(marks-support.minimum)/(support.maximum-support.minimum)*(right-left);
 const maximum=Math.max(10,...curve.map(row=>row.rank));
 const y=rank=>top+(bottom-top)*Math.log10(Math.max(1,rank))/Math.log10(maximum);
 const coordinate=value=>Number(value.toFixed(2));
 const position=result=>({x:coordinate(x(result.marks)),y:coordinate(y(result.rank))});
 const points=new Map(curve.map(row=>[row.marks,row]));
 const markers=items.filter(item=>item.result).map(({id,result})=>{
  points.set(result.marks,result);
  return {id,...position(result),rank:result.rank,marks:result.marks};
 });
 const line=[...points.values()].sort((a,b)=>a.marks-b.marks).map((point,index)=>{
  const pos=position(point);
  return (index?'L':'M')+pos.x+' '+pos.y;
 }).join(' ');
 const {categoryCutoff:cutoff,categoryLabel}=predictRank({year,category,marks:support.minimum,toughness:Number(year)===2027?toughness:0});
 return {support,line,area:line+' L'+right+' 136 L'+left+' 136 Z',markers,cutoff,categoryLabel,
  cutoffX:cutoff>=support.minimum&&cutoff<=support.maximum?coordinate(x(cutoff)):null};
}

export function createRankWorkspace(bridge){
 const {C,icon}=bridge,E=C.escape;
 const fresh=()=>({year:'2025',category:'GEN',toughness:'0',scenarios:[{id:'A',marks:''}],active:'A',referenceYear:'',params:null,message:'',saving:false,revision:0,chartWidth:760});
 let state=fresh(),frame=null,announcementTimer=null,resizeObserver=null,observedRoot=null,saveGeneration=0,resultAnimation=null;
 let molecules=null,motionQuery=null,motionEnabled=true;
 const motionKey='gate-ec.rank.molecular-motion';
 try{motionEnabled=globalThis.localStorage?.getItem(motionKey)!=='off';}catch{}
 const reducedMotion=()=>Boolean((motionQuery??globalThis.matchMedia?.('(prefers-reduced-motion: reduce)'))?.matches);
 const motionState=()=>reducedMotion()?'reduced':motionEnabled?'on':'paused';
 const doc=()=>typeof document==='undefined'?null:document;
 const root=()=>doc()?.querySelector?.('[data-rank-root]')??null;
 const active=()=>state.scenarios.find(scenario=>scenario.id===state.active)??state.scenarios[0];
 const number=(value,decimals=0)=>Number.isFinite(value)?value.toLocaleString('en',{minimumFractionDigits:decimals,maximumFractionDigits:decimals}):'—';
 const evaluations=()=>evaluateRankScenarios({...state});
 const activeEvaluation=()=>evaluations().find(item=>item.id===state.active);
 const scenarioColor=id=>'--scenario-color:var(--rank-'+id.toLowerCase()+')';
 const validationHtml=(current=activeEvaluation())=>current?.error?'<div class="rank-input-error" role="alert">'+icon('circle-alert')+'<span>'+E(current.error)+'</span></div>':'';
 const source=(url,label)=>{const safe=safeSourceUrl(url);return safe?'<a class="text-link" href="'+E(safe)+'" target="_blank" rel="noopener noreferrer">'+E(label)+' '+icon('external-link')+'</a>':'';};
 const select=(name,label,options,value,attributes='')=>'<label><span>'+E(label)+'</span><select name="'+E(name)+'" data-rank-field="'+E(name)+'" '+attributes+'>'+(!options.some(item=>String(Array.isArray(item)?item[0]:item)===String(value))?'<option value="'+E(value)+'" selected disabled>Unsupported selection</option>':'')+options.map(item=>{const [id,text]=Array.isArray(item)?item:[item,item];return '<option value="'+E(id)+'" '+(String(value)===String(id)?'selected':'')+'>'+E(text)+'</option>';}).join('')+'</select></label>';
 function loadParams(){
  const params=bridge.params(),signature=params.toString();
  if(signature===state.params)return;
  state.params=signature;
  if(!['marks','year','category','toughness','scenarioB','scenarioC'].some(key=>params.has(key)))return;
  const revision=state.revision+1;state={...fresh(),params:signature,revision};saveGeneration++;
  for(const field of ['year','category','toughness'])if(params.has(field))state[field]=params.get(field);
  if(Number(state.year)!==2027)state.toughness='0';
  if(params.has('marks'))state.scenarios[0].marks=params.get('marks');
  for(const id of ['B','C'])if(params.has('scenario'+id))state.scenarios.push({id,marks:params.get('scenario'+id)});
 }
 function controls(){
  const support=rankInputSupport(state.year),item=active(),numeric=Number(item.marks),filled=String(item.marks).trim()!==''&&Number.isFinite(numeric);
  return '<form class="rank-input-form" data-career-form="rank" novalidate><div class="rank-input-heading"><h2 id="rank-input-title">Your scenario</h2><button class="text-link" type="button" data-rank-action="reset">'+icon('rotate-ccw')+' Reset</button></div>'+
   '<div class="rank-active-scenario" role="group" aria-label="Scenarios" data-rank-region="tabs">'+scenarioTabs()+'</div>'+
   '<label class="rank-marks-label" for="rankMarks">GATE EC marks <span>/ 100</span></label><div class="rank-marks-input"><input id="rankMarks" name="marks" data-rank-field="marks" type="number" inputmode="decimal" min="'+support.minimum+'" max="'+support.maximum+'" step="0.01" value="'+E(item.marks)+'" placeholder="—" aria-describedby="rankInputHelp rankInputError"><span>marks</span></div>'+
   '<input id="rankMarksSlider" class="rank-marks-slider" data-rank-field="slider" type="range" min="'+support.minimum+'" max="'+support.maximum+'" step="0.01" value="'+(filled?Math.min(support.maximum,Math.max(support.minimum,numeric)):support.minimum)+'" aria-label="Adjust marks for scenario '+E(item.id)+'" aria-describedby="rankInputHelp" aria-valuetext="'+E(filled?item.marks+' marks':'Move to enter a marks scenario')+'">'+
   '<div class="rank-slider-scale"><span>'+support.minimum+'</span><span>Drag or use arrow keys</span><span>'+support.maximum+'</span></div>'+
   '<div class="rank-quick-preview" data-rank-region="preview" aria-hidden="true">'+quickPreview()+'</div>'+
   '<div class="rank-examples"><span>Try marks</span>'+EXAMPLE_MARKS.map(marks=>'<button type="button" data-rank-action="example" data-rank-marks="'+marks+'" aria-label="Try '+marks+' marks">'+marks+'</button>').join('')+'</div>'+
   '<p id="rankInputHelp" class="rank-context">'+(Number(state.year)===2026?'Reconstructed 2026 curve: supported marks range from 21 to 89.67.':'Your estimate updates as you change the marks.')+'</p><div id="rankInputError" data-rank-region="error">'+validationHtml()+'</div>'+
   '<div class="rank-settings">'+select('year','Reference year',SUPPORTED_YEARS.slice().reverse().map(year=>[year,year+(year===2027?' · hypothetical':year===2026?' · reconstructed':'')]),state.year)+select('category','Admission category',CATEGORIES,state.category)+'</div>'+
   (Number(state.year)===2027?select('toughness','Hypothetical paper toughness',[[-2,'Much easier'],[-1,'Easier'],[0,'Historical baseline'],[1,'Harder'],[2,'Very hard'],[3,'Extreme']],state.toughness):'')+
   '<p class="rank-context rank-category-note">'+icon('circle-help')+' Category affects qualifying marks. AIR uses the same model across categories.</p><button type="button" class="button rank-add-scenario" data-rank-action="add" '+(state.scenarios.length>=3?'disabled':'')+'>'+icon('plus')+' Add comparison scenario</button>'+
   '<button class="rank-sr-only" type="submit">Update estimate</button></form>';
 }
 function scenarioTabs(){
  return state.scenarios.map(item=>'<button class="rank-scenario-tab '+(item.id===state.active?'is-active':'')+'" type="button" data-rank-action="activate" data-rank-id="'+item.id+'" aria-pressed="'+(item.id===state.active)+'">Scenario '+item.id+'</button>').join('');
 }
 function quickPreview(item=activeEvaluation()){
  const result=item?.result;
  return '<span>Estimated AIR</span><strong>'+(result?number(result.rank):'—')+'</strong>';
 }
 function liquidProfile(items){
  let model;
  try{model=flowProfile(state.year,state.category,state.toughness,items);}
  catch{return '<p class="rank-context">The marks profile is unavailable for these settings.</p>';}
  const {support,markers,cutoff,categoryLabel}=model,selected=markers.find(marker=>marker.id===state.active);
  const gap=selected?Math.round((selected.marks-cutoff)*100)/100:null;
  const cutoffLabel=(Number(state.year)===2027?'Scenario cutoff':'Qualifying cutoff')+' · '+categoryLabel+' '+number(cutoff,2);
  const caption=gap===null?'Select marks on the profile':gap===0?'At the cutoff':number(Math.abs(gap),2)+' marks '+(gap>0?'above':'below')+' cutoff';
  const label='Adjust Scenario '+state.active+' marks on the '+state.year+' rank profile';
  const pointer=marker=>'translate('+marker.x+'px,'+marker.y+'px)';
  return '<figure class="rank-flow" data-rank-flow><figcaption><span class="rank-flow-title">Marks profile <small>'+E(state.year)+'</small></span><span class="rank-flow-gap">'+E(caption)+'</span></figcaption>'+
   '<div class="rank-flow-stage"><svg viewBox="0 0 480 136" preserveAspectRatio="none" aria-hidden="true" focusable="false">'+
   '<defs><linearGradient id="rankFlowBody" x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop class="rank-flow-glint"/><stop class="rank-flow-pigment" offset=".48"/><stop class="rank-flow-depth" offset="1"/></linearGradient><radialGradient id="rankFlowLight"><stop class="rank-flow-glint" stop-opacity=".86"/><stop class="rank-flow-pigment" offset="1" stop-opacity="0"/></radialGradient><clipPath id="rankFlowBasin"><path d="'+model.area+'"/></clipPath><path id="rankFlowEdge" d="'+model.line+'"/></defs>'+
   '<g class="rank-flow-grid"><path d="M10 9H470 M10 46H470 M10 84H470 M10 121H470"/></g>'+
   '<g clip-path="url(#rankFlowBasin)"><rect class="rank-flow-base" width="480" height="136"/>'+
   '<g class="rank-flow-wash" style="clip-path:inset(0 '+(100-(selected?.x??0)/480*100)+'% 0 0)"><rect width="480" height="136" fill="url(#rankFlowBody)"/>'+
   '<g class="rank-flow-ridges">'+[6,14,25,39,56,78].map(offset=>'<use href="#rankFlowEdge" transform="translate(0 '+offset+')"/>').join('')+'</g>'+
   (selected?'<ellipse class="rank-flow-light" style="transform:'+pointer(selected)+'" rx="91" ry="43" fill="url(#rankFlowLight)"/>':'')+'</g></g>'+
   '<use class="rank-flow-outline" href="#rankFlowEdge"/>'+
   (model.cutoffX===null?'':'<path class="rank-flow-cutoff" d="M'+model.cutoffX+' 3V136"/>')+
   markers.filter(marker=>marker!==selected).map(marker=>'<g class="rank-flow-peer" style="transform:'+pointer(marker)+';'+scenarioColor(marker.id)+'"><circle r="4"/><title>Scenario '+marker.id+' · AIR '+number(marker.rank)+'</title></g>').join('')+
   (selected?'<g class="rank-flow-cursor" style="transform:translateX('+selected.x+'px)"><path d="M0 0V136"/></g><g class="rank-flow-bead" style="transform:'+pointer(selected)+'"><circle r="9"/><circle r="3.5"/></g>':'')+
   '</svg><input type="range" class="rank-flow-control" data-rank-field="flow" min="'+support.minimum+'" max="'+support.maximum+'" step="0.01" value="'+(selected?.marks??support.minimum)+'" aria-label="'+E(label)+'" aria-valuetext="'+E(selected?number(selected.marks,2)+' marks, estimated AIR '+number(selected.rank):'Choose marks on the profile')+'"></div>'+
   '<div class="rank-flow-axis"><span>'+support.minimum+' marks</span><span class="rank-flow-hint">↔ Drag to change marks</span><span>'+support.maximum+' marks</span></div>'+
   '<div class="rank-flow-key"><span><i></i>'+E(cutoffLabel)+'</span><span>Higher curve = lower AIR · log scale</span></div>'+
   (markers.length>1?'<div class="rank-flow-scenarios">'+markers.map(marker=>'<span style="'+scenarioColor(marker.id)+'"><i></i>'+marker.id+' · '+number(marker.marks,2)+' marks</span>').join('')+'</div>':'')+'</figure>';
 }
 function resultHtml(item=activeEvaluation()){
  const result=item?.result;
  const heading='<h2 id="rank-estimate-title" class="rank-eyebrow">Estimated all-India rank</h2>';
  const flow=liquidProfile(evaluations());
  if(!result)return '<div class="rank-result-hero rank-empty-result">'+heading+'<p class="rank-empty-number" aria-hidden="true">—</p><h3>'+(item?.error?'This scenario is outside the supported inputs':'Enter a marks scenario')+'</h3><p>'+(item?.error?'Correct the highlighted input to calculate an estimate.':'Drag the profile or enter marks to see your estimate.')+'</p><p class="rank-live-message" role="status">'+E(state.message)+'</p></div>'+flow;
  const support=rankInputSupport(state.year),span=support.maximum-support.minimum,low=Math.max(support.minimum,result.marks-.75),high=Math.min(support.maximum,result.marks+.75);
  const at=value=>(value-support.minimum)/span*100;
  return '<div class="rank-result-hero">'+heading+'<strong class="career-rank-number rank-primary-number">'+number(result.rank)+'</strong>'+
   '<p class="rank-entered-context">Scenario '+E(state.active)+' · '+number(result.marks,2)+' marks · '+result.year+' · '+E(result.categoryLabel)+'</p><span class="career-evidence-label">'+E(result.evidenceLabel)+'</span></div>'+flow+
   '<dl class="rank-result-statistics"><div><dt>Estimated GATE score</dt><dd>'+number(result.score)+' <small>/ 1000</small></dd></div><div><dt>±0.75-mark sensitivity</dt><dd>'+number(result.lowRank)+'–'+number(result.highRank)+'</dd></div><div><dt>'+E(result.categoryLabel)+' qualifying marks</dt><dd>'+number(result.categoryCutoff,2)+' <small>/ 100</small></dd></div></dl>'+
   '<div class="rank-sensitivity"><div class="rank-sensitivity-track" aria-hidden="true"><span class="rank-sensitivity-band" style="left:'+at(low)+'%;width:'+Math.max(.5,at(high)-at(low))+'%"></span><span class="rank-sensitivity-pin" style="left:'+at(result.marks)+'%"></span></div><div class="rank-sensitivity-labels"><span>'+number(low,2)+' marks</span><span>Centre '+number(result.marks,2)+'</span><span>'+number(high,2)+' marks</span></div>'+
   '<p class="rank-context">Sensitivity measures how the estimate responds to changes in marks.</p></div>'+
   '<div class="career-qualification '+(result.qualifies?'is-qualified':'is-below-reference')+'">'+icon(result.qualifies?'circle-check':'circle-alert')+'<span>'+(result.qualifies?'At/above':'Below')+' the '+(result.year===2027?'hypothetical':'supplied historical')+' qualifying-mark reference</span></div>'+
   (result.scenarioDisclosure?'<p class="career-scenario-note">'+E(result.scenarioDisclosure)+'</p>':'')+
   '<div class="rank-result-actions"><button class="button career-primary" type="button" data-career-admission-link data-rank-action="admissions">Explore admissions '+icon('arrow-right')+'</button><button class="button" type="button" data-career-psu-link data-rank-action="psu">PSU references</button>'+
   (bridge.session()?.status==='authenticated'?'<button class="button rank-save-button" type="button" data-career-save-estimate data-rank-action="save" '+(state.saving?'disabled':'')+'>'+icon('bookmark')+(state.saving?'Saving…':'Save estimate')+'</button>':'<a class="text-link rank-save-link" href="#dashboard">Sign in to save '+icon('arrow-up-right')+'</a>')+'</div>'+
   '<p class="rank-live-message" role="status">'+E(state.message)+'</p>';
 }
 function scenarioCards(items=evaluations()){
  const baseline=items[0]?.result;
  return items.map(item=>{
   const difference=baseline&&item.result?item.result.rank-baseline.rank:null;
   return '<article class="rank-scenario-card '+(item.id===state.active?'is-active':'')+'" style="'+scenarioColor(item.id)+'"><div class="rank-scenario-card-top"><button type="button" class="rank-scenario-select" data-rank-action="activate" data-rank-id="'+item.id+'" aria-pressed="'+(item.id===state.active)+'"><span class="rank-scenario-dot">'+item.id+'</span> Scenario '+item.id+'</button>'+(item.id!=='A'?'<button class="icon-button" type="button" data-rank-action="remove" data-rank-id="'+item.id+'" aria-label="Remove scenario '+item.id+'">'+icon('x')+'</button>':'<span class="rank-baseline-label">Baseline</span>')+'</div><div class="rank-scenario-values"><div><span>Marks</span><strong>'+E(item.error?'Invalid':item.empty?'—':item.marks)+'</strong></div><div><span>Estimated AIR</span><strong>'+(item.result?number(item.result.rank):'—')+'</strong></div></div><p class="rank-scenario-difference">'+(item.error?E(item.error):!item.result?'Enter marks to compare':item.id==='A'?'Shared year and category':difference===null?'Enter marks for Scenario A':difference===0?'Same estimated AIR as A':number(Math.abs(difference))+(difference<0?' places lower AIR than A':' places higher AIR than A'))+'</p><button class="text-link" type="button" data-rank-action="activate" data-rank-id="'+item.id+'">Edit this scenario '+icon('arrow-up-right')+'</button></article>';
  }).join('')+(items.length<3?'<button class="rank-scenario-add-tile" type="button" data-rank-action="add">'+icon('plus')+'<strong>Add scenario '+RANK_SCENARIO_IDS.find(id=>!items.some(item=>item.id===id))+'</strong><span>Compare another marks input</span></button>':'');
 }
 function plotModel(){return createRankChartModel({...state,width:state.chartWidth});}
 function markerHtml(marker){
  const item=marker.result,selected=marker.id===state.active;
  return '<g class="rank-plot-marker '+(selected?'is-active':'')+'" data-rank-marker="'+marker.id+'" style="'+scenarioColor(marker.id)+';transform:translate('+marker.x+'px,'+marker.y+'px)" role="button" tabindex="0" data-rank-action="activate" data-rank-id="'+marker.id+'" aria-pressed="'+selected+'" aria-label="'+E('Scenario '+marker.id+': '+item.marks+' marks, approximate AIR '+item.rank+', sensitivity '+item.lowRank+' to '+item.highRank)+'"><title>'+E('Scenario '+marker.id+' · '+item.marks+' marks · approximate AIR '+item.rank+' · '+item.lowRank+'–'+item.highRank+' marks sensitivity')+'</title><line class="rank-marker-guide" x1="0" x2="0" y1="0" y2="'+(marker.baselineY-marker.y)+'"/><line class="rank-marker-sensitivity" x1="0" x2="0" y1="'+(marker.lowY-marker.y)+'" y2="'+(marker.highY-marker.y)+'"/><circle class="rank-marker-halo" r="15"/><circle class="rank-marker-point" r="6"/><text class="rank-marker-letter" x="'+(marker.id==='C'?-17:12)+'" y="'+(marker.id==='B'?19:-12)+'">'+marker.id+'</text></g>';
 }
 function plotHtml(){
  try{
   const model=plotModel(),path=points=>points.map(point=>point.x+','+point.y).join(' '),first=model.curve[0],last=model.curve.at(-1);
   return '<svg class="rank-relationship-svg" role="img" aria-label="Preserved model marks versus estimated AIR, logarithmic rank axis; lower rank is better. Circle markers are user scenarios; the square is a supplied AIR 1 reference." viewBox="0 0 '+model.width+' '+model.height+'"><g class="rank-plot-grid">'+model.yTicks.map(tick=>'<line x1="'+model.left+'" x2="'+model.right+'" y1="'+tick.y+'" y2="'+tick.y+'"/><text x="'+(model.left-10)+'" y="'+(tick.y+4)+'" text-anchor="end">'+number(tick.value)+'</text>').join('')+model.xTicks.map(tick=>'<text x="'+tick.x+'" y="'+(model.bottom+25)+'" text-anchor="middle">'+number(tick.value,tick.value%1?2:0)+'</text>').join('')+'</g>'+
    '<text class="rank-axis-label" x="'+model.left+'" y="14">AIR · log scale · lower is better</text><text class="rank-axis-label" x="'+model.right+'" y="'+(model.height-3)+'" text-anchor="end">Marks / 100</text>'+
    (first&&last?'<polygon class="rank-curve-area" points="'+first.x+','+model.bottom+' '+path(model.curve)+' '+last.x+','+model.bottom+'"/>':'')+
    (model.reference.length?'<polyline class="rank-reference-curve" points="'+path(model.reference)+'"/>':'')+'<polyline class="rank-model-curve" points="'+path(model.curve)+'"/>'+
    (model.sourceAnchor?'<g class="rank-source-anchor" tabindex="0" role="img" aria-label="'+E('Supplied '+state.year+' AIR 1 reference: '+model.sourceAnchor.marks+' marks, not independently certified here')+'"><rect x="'+(model.sourceAnchor.x-4)+'" y="'+(model.sourceAnchor.y-4)+'" width="8" height="8"/><title>'+E('Supplied AIR 1 reference · '+model.sourceAnchor.marks+' marks · inherited source claim, not independently certified here')+'</title></g>':'')+
    '<g data-rank-markers>'+model.markers.map(markerHtml).join('')+'</g></svg>';
  }catch(error){return '<div class="rank-plot-unavailable"><strong>Reference curve unavailable</strong><p>'+E(error.message)+'</p></div>';}
 }
 function historyHtml(item=activeEvaluation()){
  if(!item?.result)return '<p class="rank-context">Enter supported marks to compare the same input across the preserved year-specific models. No candidate history is inferred.</p>';
  return '<div class="rank-history-strip">'+historicalComparison(item.result.marks,state.category).slice().reverse().map(row=>'<button type="button" class="rank-history-item '+(String(row.year)===state.year&&(row.year!==2027||Number(state.toughness)===0)?'is-current':'')+'" data-rank-action="year" data-rank-year="'+row.year+'" aria-label="'+E(row.year+(row.year===2027?' hypothetical baseline, toughness zero':'')+(row.estimate?': approximate AIR '+row.estimate.rank:': unavailable, '+row.error))+'"><span>'+row.year+(row.year===2027?' · baseline':'')+'</span><strong>'+(row.estimate?number(row.estimate.rank):'—')+'</strong><small>'+(row.estimate?E(row.estimate.evidenceLabel):'Outside supported marks')+'</small></button>').join('')+'</div><p class="rank-context">Same marks, different historical inputs. Select a year to inspect that model. The 2027 card uses hypothetical baseline toughness (zero); 2026 has a restricted supported marks range.</p>';
 }
 function motionAttributes(){
  const mode=motionState();
  return {mode,pressed:mode==='on',label:{on:'On',paused:'Off',reduced:'Reduced'}[mode],
   title:mode==='reduced'?'Following your device’s reduced-motion setting':mode==='on'?'Pause molecular motion':'Resume molecular motion'};
 }
 function masthead(){
  const motion=motionAttributes();
  return '<div class="rank-masthead"><div class="rank-masthead-copy"><div data-rank-heading-slot></div><p>Explore how your marks translate to an estimated all-India rank.</p>'+
   '<button type="button" data-rank-action="motion" data-rank-motion aria-label="Molecular motion" aria-pressed="'+motion.pressed+'" title="'+motion.title+'" '+(motion.mode==='reduced'?'disabled':'')+'><span class="rank-motion-indicator" aria-hidden="true"></span>Molecular motion <span data-rank-motion-label>'+motion.label+'</span></button></div><div class="rank-specimen" data-rank-specimen aria-hidden="true"><span class="rank-rotate-hint">Hover or hold to rotate</span></div></div>';
 }
 function syncMotionControl(){
  const element=root(),button=element?.querySelector?.('[data-rank-motion]');
  if(!button)return;
  const motion=motionAttributes();
  element.dataset.rankMotionState=motion.mode;
  button.setAttribute('aria-pressed',String(motion.pressed));
  button.disabled=motion.mode==='reduced';
  button.title=motion.title;
  button.querySelector('[data-rank-motion-label]').textContent=motion.label;
  if(!motion.pressed){resultAnimation?.cancel?.();resultAnimation=null;}
  updateMolecules(activeEvaluation());
 }
 function updateMolecules(item){
  molecules?.update({marks:item?.result?.marks??null,year:Number(state.year),scenario:state.active,motion:motionEnabled});
 }
 const overlayControl=()=>select('referenceYear','Overlay reference year',[['','No overlay'],...SUPPORTED_YEARS.filter(year=>String(year)!==state.year).slice().reverse().map(year=>[year,year+(year===2027?' · hypothetical':'')])],state.referenceYear);
 function render(careerLinks=''){
  loadParams();
  const programmeParams=rankHandoff(activeEvaluation()?.result)?.admissions??{};
  const journey=typeof careerLinks==='function'?careerLinks(programmeParams):careerLinks;
  return '<div class="career-workspace rank-workspace rank-molecular-workspace" data-rank-root data-rank-scenario="'+state.active+'" data-rank-motion-state="'+motionState()+'"><div class="rank-molecular-layer" aria-hidden="true"><canvas data-rank-molecules></canvas></div>'+masthead()+
   '<div class="rank-workbench"><section class="rank-result-panel" aria-labelledby="rank-estimate-title"><span class="rank-result-pulse" data-rank-pulse aria-hidden="true"></span><div class="rank-result-content" data-rank-region="result">'+resultHtml()+'</div></section><section class="rank-input-panel" aria-labelledby="rank-input-title">'+controls()+'</section></div>'+
   '<section class="rank-scenarios-section" aria-labelledby="rankScenariosTitle"><div class="rank-section-heading"><h2 id="rankScenariosTitle">Compare scenarios</h2><p>Same reference year and category. Rank differences are measured against Scenario A.</p></div><div class="rank-scenario-grid" data-rank-region="scenarios">'+scenarioCards()+'</div></section>'+
   '<section class="panel rank-relationship-panel"><div class="panel-head"><div><h2>Marks to estimated AIR</h2><p class="panel-description">Compare your scenarios with a reference year.</p></div><div class="rank-reference-control" data-rank-region="reference-control">'+overlayControl()+'</div></div><div class="rank-plot-legend"><span><i class="rank-legend-model"></i><span data-rank-model-year>'+E(state.year)+' model</span></span><span><i class="rank-legend-reference"></i>Optional reference model</span><span><i class="rank-legend-scenario"></i>Scenario + marks sensitivity</span><span><i class="rank-legend-anchor"></i>Supplied AIR 1 reference</span></div><div class="rank-plot-host" data-rank-region="plot">'+plotHtml()+'</div><div class="panel-foot">The curve shows calculated estimates. Circle markers represent your scenarios, and the square is a supplied historical reference. Focus or hover on a marker for its values.</div></section>'+
   '<section class="rank-history-section"><div class="rank-section-heading"><h2>The same marks across years</h2></div><div data-rank-region="history">'+historyHtml()+'</div></section>'+
   '<details class="rank-methodology"><summary>'+icon('circle-help')+' Method, sensitivity and source evidence '+icon('chevron-down')+'</summary><div class="rank-method-grid"><div><h3>What the estimate means</h3><p>2023–2025 interpolate supplied report-derived bins. Earlier years use difficulty-matched anchors. Central AIR is the preserved integer estimate, not an official candidate result.</p>'+source(SOURCE_LINKS.gate2025,'Official 2025 report')+'</div><div><h3>What the range means</h3><p>±0.75 marks is applied by the existing engine to report marks sensitivity. This is not a confidence interval, admission probability or calibrated future forecast. Score /1000 is a model approximation, distinct from marks /100 and AIR.</p></div><div><h3>Coverage and limitations</h3><p>2026 uses a non-official reconstructed curve from 21 to 89.67 marks. 2027 toughness settings are hypothetical. Preserved inputs are not independently certified in this interface.</p>'+source(SOURCE_LINKS.gate,'Official archive')+'<small>Reference dataset: '+E(CAREER_DATA_VERSION)+'</small></div></div></details>'+
   '<div class="rank-next-actions"><a class="text-link" data-rank-programmes href="'+E(programmeHref('admissions',programmeParams))+'">Find programmes by GATE score '+icon('arrow-right')+'</a>'+journey+'</div><p class="rank-sr-only" data-rank-announcement role="status" aria-live="polite" aria-atomic="true"></p></div>';
 }
 function programmeHref(route,params){
  const query=new URLSearchParams(params).toString();
  return '#'+route+(query?'?'+query:'');
 }
 function syncProgrammeLinks(element,result){
  const params=rankHandoff(result)?.admissions??{};
  element.querySelector('[data-rank-programmes]')?.setAttribute('href',programmeHref('admissions',params));
  element.querySelector('[data-career-step="opportunities"]')?.setAttribute('href',programmeHref('opportunities',params));
 }
 function setRegion(name,html){const node=root()?.querySelector?.('[data-rank-region="'+name+'"]');if(node&&node.innerHTML!==html)node.innerHTML=html;}
 function flashResult(){
  resultAnimation?.cancel?.();resultAnimation=null;
  if(!motionEnabled||reducedMotion())return;
  const layer=root()?.querySelector?.('[data-rank-pulse]');
  resultAnimation=layer?.animate?.([{opacity:.9,transform:'scale(1)'},{opacity:0,transform:'scale(1.05)'}],{duration:260,easing:'ease-out'});
 }
 function updateResult(item){
  const panel=root()?.querySelector?.('[data-rank-region="result"]'),html=resultHtml(item);
  if(!panel)return;
  const numberNode=panel.querySelector?.('.rank-primary-number');
  // Keep the live result nodes mounted: replacing them on every input restarts
  // entrance motion and can disturb browser scroll anchoring during a drag.
  const hasResult=Boolean(item?.result);
  if((!numberNode&&!panel.querySelector?.('[data-rank-flow]'))||!doc()?.createElement){
   setRegion('result',html);
   if(!numberNode&&hasResult)flashResult();
   else if(!hasResult){resultAnimation?.cancel?.();resultAnimation=null;}
   return;
  }
  const previous=numberNode?.textContent,template=doc().createElement('template');template.innerHTML=html;
  function reconcile(parent,next){
   const current=[...parent.childNodes],desired=[...next.childNodes];
   for(let index=0;index<Math.max(current.length,desired.length);index++){
    const old=current[index],fresh=desired[index];
    if(!fresh){old.remove();continue;}
    if(!old){parent.appendChild(fresh.cloneNode(true));continue;}
    if(old.nodeType!==fresh.nodeType||old.nodeName!==fresh.nodeName){old.replaceWith(fresh.cloneNode(true));continue;}
    if(old.nodeType===3){if(old.nodeValue!==fresh.nodeValue)old.nodeValue=fresh.nodeValue;continue;}
    if(old.nodeType!==1)continue;
    for(const attr of [...old.attributes])if(!fresh.hasAttribute(attr.name))old.removeAttribute(attr.name);
    for(const attr of [...fresh.attributes])if(old.getAttribute(attr.name)!==attr.value)old.setAttribute(attr.name,attr.value);
    reconcile(old,fresh);
   }
  }
  reconcile(panel,template.content);
  const flow=panel.querySelector('[data-rank-field="flow"]');
  if(flow){const marks=String(item?.result?.marks??rankInputSupport(state.year).minimum);if(flow.value!==marks)flow.value=marks;}
  if(hasResult&&panel.querySelector('.rank-primary-number')?.textContent!==previous)flashResult();
 }
 function syncInputs(current=activeEvaluation()){
  const element=root();if(!element)return;
  const item=active(),support=rankInputSupport(state.year),numeric=Number(item.marks),valid=String(item.marks).trim()!==''&&Number.isFinite(numeric);
  if(element.dataset)element.dataset.rankScenario=state.active;
  for(const field of ['marks','slider']){
   const node=element.querySelector('[data-rank-field="'+field+'"]');if(!node)continue;
   if(field==='marks'){if(doc()?.activeElement!==node&&node.value!==String(item.marks))node.value=item.marks;node.setAttribute('aria-invalid',String(!!current?.error));}
   else{node.min=String(support.minimum);node.max=String(support.maximum);const value=valid?Math.min(support.maximum,Math.max(support.minimum,numeric)):support.minimum;if(Number(node.value)!==value)node.value=String(value);node.setAttribute('aria-label','Adjust marks for scenario '+item.id);node.setAttribute('aria-valuetext',valid?item.marks+' marks':'Move to enter a marks scenario');node.style?.setProperty('--rank-slider-fill',(value-support.minimum)/(support.maximum-support.minimum)*100+'%');}
  }
  const add=element.querySelector('.rank-add-scenario');if(add)add.disabled=state.scenarios.length>=3;
 }
 function updateMarkers(){
  const element=root(),plot=element?.querySelector('[data-rank-markers]');if(!plot){setRegion('plot',plotHtml());return;}
  let model;try{model=plotModel();}catch{setRegion('plot',plotHtml());return;}
  const existing=new Map([...plot.querySelectorAll('[data-rank-marker]')].map(node=>[node.dataset.rankMarker,node]));
  for(const marker of model.markers){
   const node=existing.get(marker.id);if(!node){plot.insertAdjacentHTML('beforeend',markerHtml(marker));continue;}
   node.style.transform='translate('+marker.x+'px,'+marker.y+'px)';node.classList.toggle('is-active',marker.id===state.active);node.setAttribute('aria-pressed',String(marker.id===state.active));
   node.setAttribute('aria-label','Scenario '+marker.id+': '+marker.result.marks+' marks, approximate AIR '+marker.result.rank+', sensitivity '+marker.result.lowRank+' to '+marker.result.highRank);
   node.querySelector('.rank-marker-guide')?.setAttribute('y2',String(marker.baselineY-marker.y));
   const line=node.querySelector('.rank-marker-sensitivity');line?.setAttribute('y1',String(marker.lowY-marker.y));line?.setAttribute('y2',String(marker.highY-marker.y));const title=node.querySelector('title');if(title)title.textContent='Scenario '+marker.id+' · '+marker.result.marks+' marks · approximate AIR '+marker.result.rank+' · '+marker.result.lowRank+'–'+marker.result.highRank+' marks sensitivity';existing.delete(marker.id);
  }
  for(const node of existing.values())node.remove();
 }
 function refresh({fullPlot=false,focusScenario=false}={}){
  const element=root();if(!element){bridge.render();return;}
  const items=evaluations(),current=items.find(item=>item.id===state.active);
  updateMolecules(current);
  syncProgrammeLinks(element,current?.result);
  syncInputs(current);setRegion('tabs',scenarioTabs());updateResult(current);setRegion('preview',quickPreview(current));setRegion('scenarios',scenarioCards(items));setRegion('history',historyHtml(current));
  setRegion('error',validationHtml(current));
  if(fullPlot)setRegion('plot',plotHtml());else updateMarkers();
  if(focusScenario)element.querySelector('.rank-active-scenario [data-rank-id="'+state.active+'"]')?.focus?.();
  clearTimeout(announcementTimer);announcementTimer=setTimeout(()=>{const node=root()?.querySelector('[data-rank-announcement]'),result=activeEvaluation()?.result;if(node)node.textContent=(state.message?state.message+' ':'')+(result?'Scenario '+state.active+': '+result.marks+' marks. Approximate AIR '+result.rank+'. Marks sensitivity '+result.lowRank+' to '+result.highRank+'.':'');},220);
 }
 function schedule(){
  if(frame!==null)return;
  const scheduledRoot=root();
  if(doc()&&!scheduledRoot)return;
  if(typeof globalThis.requestAnimationFrame==='function')frame=globalThis.requestAnimationFrame(()=>{frame=null;if(scheduledRoot&&root()!==scheduledRoot)return;refresh();});
  else refresh();
 }
 function afterRender(){
  const element=root();if(!element)return;
  if(element!==observedRoot){
   unmount();
   observedRoot=element;
   motionQuery=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')??null;
   motionQuery?.addEventListener?.('change',syncMotionControl);
   molecules=createRankMolecules(element);
   syncMotionControl();
  }
  const item=activeEvaluation();syncInputs(item);setRegion('error',validationHtml(item));
  const plot=element.querySelector('.rank-plot-host'),width=Math.max(280,Math.round(plot?.clientWidth||state.chartWidth));
  if(Math.abs(width-state.chartWidth)>1){state.chartWidth=width;setRegion('plot',plotHtml());}
  if(!resizeObserver&&typeof globalThis.ResizeObserver==='function'&&plot){resizeObserver=new ResizeObserver(entries=>{if(root()!==element)return;const next=Math.max(280,Math.round(entries[0].contentRect.width));if(Math.abs(next-state.chartWidth)>1){state.chartWidth=next;setRegion('plot',plotHtml());}});resizeObserver.observe(plot);}
 }
 function unmount(){
  if(!observedRoot&&frame===null)return;
  if(frame!==null){globalThis.cancelAnimationFrame?.(frame);frame=null;}
  clearTimeout(announcementTimer);
  resizeObserver?.disconnect();resizeObserver=null;
  resultAnimation?.cancel?.();resultAnimation=null;
  motionQuery?.removeEventListener?.('change',syncMotionControl);motionQuery=null;
  molecules?.destroy();molecules=null;observedRoot=null;
 }
 function refreshSettings(yearChanged){
  const element=root();
  if(!element){bridge.render();return;}
  const focused=doc().activeElement?.dataset;
  if(yearChanged){
   element.querySelector('.rank-input-form').outerHTML=controls();
   setRegion('reference-control',overlayControl());
   element.querySelector('[data-rank-model-year]').textContent=state.year+' model';
  }
  refresh({fullPlot:true});
  if(yearChanged&&focused?.rankField)element.querySelector('[data-rank-field="'+focused.rankField+'"]')?.focus({preventScroll:true});
  if(yearChanged&&focused?.rankYear)element.querySelector('[data-rank-year="'+state.year+'"]')?.focus({preventScroll:true});
 }
 function handleInput(event){
  const target=event.target;if(!target?.dataset?.rankField||!['marks','slider','flow'].includes(target.dataset.rankField))return false;
  active().marks=target.value;active().inputError=target.validity?.badInput?'Enter a numeric marks value.':'';state.message='';state.revision++;schedule();return true;
 }
 function handleChange(event){
  const field=event.target?.dataset?.rankField;if(!field)return false;
  if(['marks','slider','flow'].includes(field))return handleInput(event);
  if(!['year','category','toughness','referenceYear'].includes(field))return false;
  state[field]=event.target.value;state.message='';state.revision++;
  if(field==='referenceYear'){refresh({fullPlot:true});return true;}
  if(Number(state.year)!==2027)state.toughness='0';
  if(state.referenceYear===state.year)state.referenceYear='';
  refreshSettings(field==='year');return true;
 }
 function handleSubmit(event){
  if(event.target?.dataset?.careerForm!=='rank'&&!event.target?.matches?.('[data-career-form="rank"]'))return false;
  event.preventDefault?.();refresh();return true;
 }
 async function saveEstimate(){
  const result=activeEvaluation()?.result;if(!result)return true;
  if(bridge.session()?.status!=='authenticated'){bridge.navigate('profile');return true;}
  if(state.saving)return true;
  const identity=bridge.session()?.user?.id,revision=state.revision,generation=++saveGeneration;
  const input={marks:result.marks,year:result.year,category:result.category,toughness:Number(state.year)===2027?Number(state.toughness):0};
  const current=()=>generation===saveGeneration&&state.revision===revision&&bridge.session()?.status==='authenticated'&&bridge.session()?.user?.id===identity;
  state.saving=true;state.message='';refresh();
  try{await bridge.api('/api/estimates',{method:'POST',body:input});if(current())state.message='Estimate saved to your authenticated workspace.';}
  catch(error){if(current())state.message=error.message||'The estimate could not be saved.';}
  finally{if(generation===saveGeneration){state.saving=false;refresh();}}
  return true;
 }
 function handleClick(event){
  const button=event.target?.closest?.('[data-rank-action],[data-career-save-estimate],[data-career-admission-link],[data-career-psu-link]');if(!button)return false;
  const action=button.dataset?.rankAction??(button.hasAttribute?.('data-career-save-estimate')?'save':button.hasAttribute?.('data-career-admission-link')?'admissions':button.hasAttribute?.('data-career-psu-link')?'psu':'');
  if(action==='motion'){
   if(!reducedMotion()){
    motionEnabled=!motionEnabled;
    try{globalThis.localStorage?.setItem(motionKey,motionEnabled?'on':'off');}catch{}
    syncMotionControl();
   }
   return true;
  }
  if(!['save','admissions','psu','add','activate','remove','reset','year','example'].includes(action))return false;
  if(action==='save')return saveEstimate();
  if(action==='admissions'||action==='psu'){const handoff=rankHandoff(activeEvaluation()?.result);if(handoff)bridge.navigate(action==='admissions'?'opportunities':'psu-evidence',handoff[action]);return true;}
  if(action==='reset'){const signature=bridge.params().toString();state={...fresh(),revision:state.revision+1,params:signature};saveGeneration++;bridge.navigate('rank');bridge.render();return true;}
  if(action==='example'){
   const marks=Number(button.dataset.rankMarks);
   if(!EXAMPLE_MARKS.includes(marks))return false;
   return handleInput({target:{dataset:{rankField:'marks'},value:String(marks)}});
  }
  if(action==='add'){
   if(state.scenarios.length>=3)return true;
   const current=activeEvaluation();if(!current?.result){state.message='Enter a supported marks scenario before adding a comparison.';refresh();const input=root()?.querySelector('#rankMarks');input?.focus?.();return true;}
   const id=RANK_SCENARIO_IDS.find(key=>!state.scenarios.some(item=>item.id===key));state.scenarios.push({id,marks:active().marks});state.active=id;
  }
  if(action==='activate'){const id=button.dataset?.rankId;if(!state.scenarios.some(item=>item.id===id))return false;state.active=id;}
  if(action==='remove'){const id=button.dataset?.rankId;if(id==='A'||!state.scenarios.some(item=>item.id===id))return false;state.scenarios=state.scenarios.filter(item=>item.id!==id);if(state.active===id)state.active='A';}
  if(action==='year'){const year=String(button.dataset?.rankYear);if(!SUPPORTED_YEARS.includes(Number(year)))return false;state.year=year;state.toughness='0';if(state.referenceYear===year)state.referenceYear='';state.revision++;refreshSettings(true);return true;}
  state.revision++;state.message='';refresh({focusScenario:action!=='activate'||!button.hasAttribute?.('data-rank-marker')});return true;
 }
 function handleKeyDown(event){
  if(!['Enter',' '].includes(event.key))return false;
  const target=event.target?.closest?.('.rank-plot-marker');if(!target)return false;
  event.preventDefault?.();return handleClick({...event,target});
 }
 function resetUser(){saveGeneration++;state.revision++;state.saving=false;state.message='';}
 return {render,handleInput,handleChange,handleClick,handleSubmit,handleKeyDown,afterRender,unmount,resetUser};
}

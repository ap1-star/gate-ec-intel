import {filterPsus,comparePsu,PSU_DIRECTORY,PSU_CATEGORIES,PSU_RECORDS,CAREER_DATA_VERSION,parseNumeric} from '../domains/career/index.mjs';

// Historical PSU references retain their original units and comparison engine.
export function createPsuWorkspace(bridge){
 const {C,icon}=bridge,E=C.escape;
 const defaults={psu:{year:'all',category:'GEN',metric:'all',query:'',value:'',candidateMetric:'gate_score',scoreBasis:'entered'}};
 const state={psu:{...defaults.psu},page:{psu:0}};
 const number=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
 const select=(name,label,options,value,attributes='')=>'<label><span>'+E(label)+'</span><select name="'+E(name)+'" aria-label="'+E(label)+'" '+attributes+'>'+options.map(item=>{const [id,text]=Array.isArray(item)?item:[item,item];return '<option value="'+E(id)+'" '+(String(id)===String(value)?'selected':'')+'>'+E(text)+'</option>';}).join('')+'</select></label>';
 const input=(name,label,value,attributes='')=>'<label><span>'+E(label)+'</span><input name="'+E(name)+'" aria-label="'+E(label)+'" value="'+E(value)+'" '+attributes+'></label>';
 const panel=(title,description,body,extra='')=>'<section class="panel career-panel '+extra+'"><div class="panel-head"><div><h2>'+E(title)+'</h2>'+(description?'<p class="panel-description">'+E(description)+'</p>':'')+'</div></div><div class="panel-content">'+body+'</div></section>';
 const disclosure=()=>'<div class="career-evidence-note">'+icon('circle-help')+'<p>Preserved donor reference inputs · '+E(CAREER_DATA_VERSION)+'. Source labels are inherited claims, not a new independent certification. Historical comparisons do not establish future selection or admission.</p></div>';
 const error=(message)=>message?'<div class="career-error" role="alert">'+icon('circle-alert')+'<span>'+E(message)+'</span></div>':'';
 const blank=(title,description)=>C.EmptyState({title,description});
 function setParamsFor(){
  const params=bridge.params(),signature=params.toString();
  if(state.psu.paramSignature===signature)return;
  state.psu={...defaults.psu,paramSignature:signature};state.page.psu=0;
  for(const key of ['year','category','metric','query','candidateMetric','value'])if(params.has(key))state.psu[key]=params.get(key);
  if(params.has('score')){state.psu.value=params.get('score');state.psu.candidateMetric='gate_score';}
  else if(params.has('rank')){state.psu.value=params.get('rank');state.psu.candidateMetric='air';}
  state.psu.scoreBasis=params.get('scoreBasis')==='model_approximation'?'model_approximation':'entered';
 }
 function pagination(section,total){const p=state.page[section];return '<div class="pagination"><span>'+(total?p*20+1:0)+'–'+Math.min(total,p*20+20)+' of '+total+' rows</span><div><button class="button" data-career-page="'+section+'" data-delta="-1" '+(p===0?'disabled':'')+'>Previous</button><button class="button" data-career-page="'+section+'" data-delta="1" '+((p+1)*20>=total?'disabled':'')+'>Next</button></div></div>';}

 const RECORD_YEARS=[...new Set(PSU_RECORDS.map(row=>row.year))].sort((a,b)=>a-b);
 const units={gate_score:'GATE score',marks:'Marks',air:'AIR'};
 function selection(){
  const {value,candidateMetric}=state.psu;
  let rows=[],allYears=[],candidate=null,issue='';
  try{
   if(!Object.hasOwn(units,candidateMetric))throw Error('Choose a supported candidate metric.');
   allYears=filterPsus({...state.psu,year:'all'});
   rows=state.psu.year==='all'?allYears:allYears.filter(row=>row.year===Number(state.psu.year));
   if(value!=='')candidate=parseNumeric(value,'Candidate value',{minimum:candidateMetric==='marks'?-20:candidateMetric==='air'?1:0,maximum:candidateMetric==='gate_score'?1000:candidateMetric==='marks'?100:10000000,integer:candidateMetric==='air'});
  }catch(e){issue=e.message;}
  return {rows,allYears,candidate,issue};
 }
 function comparisonControls(filters){
  return '<form class="career-filter-form psu-context-form" data-career-form="psu"><div class="psu-primary-fields">'+select('candidateMetric','Your comparison unit',[['gate_score','GATE score /1000'],['marks','Marks /100'],['air','AIR']],filters.candidateMetric)+input('value','Your value',filters.value,'type="number" step="any" placeholder="Optional"')+select('category','Category',[['all','All categories'],...PSU_CATEGORIES],filters.category)+'<button class="button career-primary" type="submit">Compare references</button></div><details class="psu-more-filters"><summary>Refine historical records <span>Organization · recruitment year · record unit</span></summary><div>'+input('query','Search PSU',filters.query,'type="search" placeholder="Name or role"')+select('year','Recruitment year',[['all','All years'],...RECORD_YEARS],filters.year)+select('metric','Record metric',[['all','All metrics'],['marks','Marks /100'],['gate_score','GATE score /1000'],['air','AIR']],filters.metric)+'</div></details></form>';
 }
 function ledger({rows,issue}){
  const filters=state.psu;
  const shown=rows.slice(state.page.psu*20,state.page.psu*20+20),table=C.DataTable({headers:['PSU / role','Year','Category','Metric','Historical cutoff','Comparison','Evidence'],rowsHtml:shown.map(row=>{let comp;try{comp=comparePsu(row,filters.value,filters.candidateMetric);}catch(e){comp={status:e.message};}return '<tr><td><strong>'+E(row.psu)+'</strong><small>'+E(row.role)+'</small></td><td>'+row.year+'</td><td>'+E(row.category)+'</td><td>'+E(row.metric==='gate_score'?'Score /1000':row.metric==='marks'?'Marks /100':'AIR')+'</td><td class="number-cell">'+(row.cutoff===null?'Not supplied':number(row.cutoff,row.metric==='marks'?2:0))+'</td><td>'+E(comp.status)+'</td><td>'+E(row.sourceDescription)+'<small>Donor claimed verified; compiled source, not independently certified here. Exact URL absent.</small></td></tr>';}).join('')});
  return (filters.scoreBasis==='model_approximation'?'<p class="career-form-note">The forwarded GATE score is a model approximation. Use your official score for a direct comparison.</p>':'')+
   error(issue)+table+(!rows.length?blank('No historical PSU rows match','Adjust the year, category, organization or unit.'):'')+pagination('psu',rows.length);
 }
 function plot({allYears,candidate}){
  const {candidateMetric:unit,year,scoreBasis}=state.psu;
  if(!Object.hasOwn(units,unit))return '';
  const comparable=allYears.filter(row=>row.metric===unit&&Number.isFinite(row.cutoff));
  const min=unit==='air'?1:unit==='marks'?-20:0;
  const max=unit==='air'?Math.max(2,candidate||1,...comparable.map(row=>row.cutoff)):unit==='marks'?100:1000;
  const x=value=>100*(unit==='air'?Math.log(value)/Math.log(max):(value-min)/(max-min));
  const title=units[unit]+' cutoffs by recruitment year';
  const years=[...new Set(comparable.map(row=>row.year))].sort((a,b)=>b-a);
  const display=value=>value.toLocaleString('en',{maximumFractionDigits:2});
  const lanes=years.map(y=>{
   const points=comparable.filter(row=>row.year===y);
   const ticks=points.map(row=>'<i aria-hidden="true" style="left:'+x(row.cutoff)+'%" title="'+E(row.psu+' · '+row.category+' · '+display(row.cutoff))+'"></i>').join('');
   return '<button type="button" data-psu-year="'+y+'" aria-pressed="'+(String(y)===year)+'" aria-label="Filter to '+y+', '+points.length+' '+units[unit]+' cutoff records"><span>'+y+'</span><span class="psu-plot-track">'+ticks+'<b class="psu-candidate-marker" '+(candidate===null?'hidden':'')+'></b></span><strong>'+points.length+'</strong></button>';
  }).join('');
  const readout=candidate===null?'Enter a value to place your marker.':(scoreBasis==='model_approximation'?'Model score':'Your '+units[unit])+' '+display(candidate);
  const scrub=lanes&&unit!=='air'?'<label class="psu-cutoff-scrub"><span>Adjust '+E(units[unit])+'</span><input type="range" data-psu-scrub min="'+min+'" max="'+max+'" step="'+(unit==='marks'?'.01':'1')+'" value="'+(candidate??min)+'" aria-label="Adjust candidate '+units[unit]+'" aria-valuetext="'+E(readout)+'"></label>':'';
  return '<figure class="psu-cutoff-plot" style="--candidate-x:'+x(candidate??min)+'%" data-psu-plot><figcaption><strong>'+E(title)+'</strong><span data-psu-readout>'+E(readout)+'</span></figcaption>'+
   (lanes?'<div class="psu-year-lanes" role="group" aria-label="Filter historical cutoff records by year">'+lanes+'</div><div class="psu-plot-axis"><span>'+display(min)+'</span><span>'+display(max)+'</span></div>'+scrub+'<p>Each tick is a historical reference. Select a year to show its '+E(units[unit])+' records.'+(unit==='air'?' AIR uses a log scale. Lower ranks are better.':'')+'</p>':'<p>No numeric '+E(units[unit])+' cutoffs match the current filters.</p>')+'</figure>';
 }
 function stats(rows){
  return '<span><strong>'+rows.length+'</strong> matching source rows</span><span><strong>'+new Set(rows.map(row=>row.year)).size+'</strong> recruitment years</span><span><strong>'+PSU_DIRECTORY.length+'</strong> organizations in the reference directory</span>';
 }
 function psu(){
  setParamsFor();
  const data=selection();
  return '<div class="career-workspace psu-workspace"><section class="psu-summary"><div><span class="admissions-eyebrow">Historical PSU references</span><h2>Compare recruitment cutoffs</h2><p>Choose your score, marks or AIR to compare past selection references in the same unit.</p></div><a class="button" href="#recruitment">Find technical recruitment routes '+icon('arrow-right')+'</a></section><div class="psu-evidence-strip" data-psu-stats>'+stats(data.rows)+'</div>'+panel('Historical cutoff ledger','Candidate values are compared only to records using the same unit.',comparisonControls(state.psu)+'<div data-psu-chart>'+plot(data)+'</div><div data-psu-ledger>'+ledger(data)+'</div>')+'<details class="psu-directory-drawer"><summary>Explore the historical PSU directory <span>'+PSU_DIRECTORY.length+' organizations · context only</span></summary>'+panel('Recruitment reference directory','Preserved context; no active vacancy or present eligibility assertion',C.DataTable({headers:['Organisation','Sector','Typical role','Reference note'],rowsHtml:PSU_DIRECTORY.map(row=>'<tr><td><strong>'+E(row.psu)+'</strong><small>'+E(row.full_name)+'</small></td><td>'+E(row.sector)+'</td><td>'+E(row.typical_role)+'</td><td>'+E(row.note.replace(/verified cutoffs/gi,'supplied cutoff references'))+'<small>Historical donor context; verify the current recruitment notice.</small></td></tr>').join('')}))+'</details><details class="psu-method-drawer"><summary>Source quality and comparison limits</summary>'+disclosure()+'</details></div>';
 }
 function updateOutput(candidateOnly=false){
  const root=globalThis.document?.querySelector?.('.psu-workspace');
  if(!root){bridge.render();return;}
  const data=selection(),chart=root.querySelector('[data-psu-chart]');
  const next=plot(data);
  if(candidateOnly&&chart.firstElementChild&&next){
   const template=root.ownerDocument.createElement('template');template.innerHTML=next;
   const model=template.content.firstElementChild,figure=chart.firstElementChild;
   if(state.psu.candidateMetric==='air')chart.innerHTML=next;
   else{
    figure.style.setProperty('--candidate-x',model.style.getPropertyValue('--candidate-x'));
    figure.querySelector('[data-psu-readout]').textContent=model.querySelector('[data-psu-readout]').textContent;
    const scrub=figure.querySelector('[data-psu-scrub]'),nextScrub=model.querySelector('[data-psu-scrub]');
    if(scrub&&nextScrub){scrub.value=nextScrub.value;scrub.setAttribute('aria-valuetext',nextScrub.getAttribute('aria-valuetext'));}
    for(const marker of figure.querySelectorAll('.psu-candidate-marker'))marker.hidden=data.candidate===null;
   }
  }else chart.innerHTML=next;
  root.querySelector('[data-psu-ledger]').innerHTML=ledger(data);
  root.querySelector('[data-psu-stats]').innerHTML=stats(data.rows);
 }
 function handleInput(event){
  const target=event.target;
  if(target.hasAttribute?.('data-psu-scrub')){
   state.psu.value=target.value;state.psu.scoreBasis='entered';state.page.psu=0;
   const input=target.closest('.psu-workspace')?.querySelector('[name="value"]');
   if(input)input.value=target.value;
   updateOutput(true);return true;
  }
  if(!['query','value'].includes(target.name)||target.closest?.('[data-career-form="psu"]')?.dataset?.careerForm!=='psu')return false;
  state.psu[target.name]=target.value;
  if(target.name==='value')state.psu.scoreBasis='entered';
  state.page.psu=0;updateOutput(target.name==='value');return true;
 }
 function handleSubmit(event){
  const form=event.target.closest?.('[data-career-form="psu"]');if(!form||form.dataset.careerForm!=='psu')return false;
  event.preventDefault();const data=Object.fromEntries(new FormData(form).entries()),previous=state.psu;
  const unitChanged=data.candidateMetric!==previous.candidateMetric;
  state.psu={...previous,...data,value:unitChanged?'':data.value,scoreBasis:unitChanged||data.value!==previous.value?'entered':previous.scoreBasis};state.page.psu=0;
  bridge.render();return true;
 }
 function handleChange(event){
  const target=event.target,form=target.closest?.('[data-career-form="psu"]');
  if(!form||form.dataset.careerForm!=='psu')return false;
  if(['category','year','metric'].includes(target.name)){
   state.psu[target.name]=target.value;state.page.psu=0;updateOutput();return true;
  }
  if(target.name!=='candidateMetric')return false;
  // A number entered as a score must never silently become marks or AIR.
  if(state.psu.metric===state.psu.candidateMetric)state.psu.metric=target.value;
  state.psu.candidateMetric=target.value;state.psu.value='';state.psu.scoreBasis='entered';bridge.render();return true;
 }
 function handleClick(event){
  const selected=event.target.closest?.('[data-psu-year]')?.dataset?.psuYear;
  if(selected&&RECORD_YEARS.includes(Number(selected))){
   const clear=state.psu.year===selected;
   state.psu.year=clear?'all':selected;state.psu.metric=state.psu.candidateMetric;state.page.psu=0;
   const root=globalThis.document?.querySelector?.('.psu-workspace');
   const form=root?.querySelector('[data-career-form="psu"]');
   if(form){form.elements.year.value=state.psu.year;form.elements.metric.value=state.psu.metric;}
   updateOutput();root?.querySelector('[data-psu-year="'+selected+'"]')?.focus({preventScroll:true});return true;
  }
  const button=event.target.closest?.('[data-career-page]');if(!button||button.dataset?.careerPage!=='psu')return false;
  let count=0;try{count=filterPsus(state.psu).length;}catch{}
  const delta=Number(button.dataset.delta);if(![-1,1].includes(delta))return false;
  state.page.psu=Math.max(0,Math.min(Math.max(0,Math.ceil(count/20)-1),state.page.psu+delta));bridge.render();return true;
 }
 return {render:psu,handleClick,handleInput,handleChange,handleSubmit};
}

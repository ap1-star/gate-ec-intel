import {cutoffBandRows, cutoffSpectrum, patchCutoffSpectrum, roundCutoff} from './cutoff-spectrum.mjs';
import {breakdownAxis,evidenceBreakdown} from './atlas-breakdown.mjs';

/** Imported public evidence stays separate from candidate records and predictive models. */
import {comparisonParams} from './career-navigation.mjs';
const ROUTES={opportunities:'opportunities',placements:'placements',companies:'companies','gate-reports':'gateReports','psu-evidence':'psuRecords','bits-offers':'bitsOffers','career-sources':'sources'};
const NAMES={opportunities:'Nationwide Opportunities',placements:'Placement Intelligence',companies:'Company Intelligence','career-sources':'Career Source Library','gate-reports':'Official GATE Reports','psu-evidence':'Historical PSU Evidence','bits-offers':'BITS Offer Evidence'};
const DESCRIPTIONS={opportunities:'Compare historical programme cutoffs, round history and explicit degree / paper rules.',placements:'Inspect programme-level placement observations with their original metric, unit and source.',companies:'Research company observations across institutes and seasons without mixing salary definitions.','career-sources':'Trace the imported records to their published source and acquisition snapshot.','gate-reports':'Read official examination report observations separately from rank models and admission cutoffs.','psu-evidence':'Inspect historical recruitment references with their exact score unit and selection stage.','bits-offers':'Explore reported offer observations with their entrance route and evidence limitations.'};
const CATEGORIES=[['GEN','General / OPEN'],['GEN_EWS','EWS'],['OBC_NCL','OBC-NCL'],['SC','SC'],['ST','ST'],['all','All categories · browse only']];
const DEFAULTS={score:'',scoreBasis:'entered',rank:'',category:'GEN',year:'all',branch:'all',paper:'EC',degree:'',query:'',institute:'all',result:'all',metric:'all',unit:'all',sourceDataset:'all',sourceKind:'all',sourceType:'all',kind:'all',level:'all',season:'all'};
const seasonRoute=route=>route==='placements'||route==='companies';
const CONTEXT_KEYS=['score','category','year','branch','paper','degree','scoreBasis','rank'];
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const list=value=>Array.isArray(value)?value:[];
const text=value=>value===null||value===undefined?'':String(value);
const options=(rows,key)=>[...new Set(rows.map(row=>text(key==='season'?(row.season??row.year):row[key])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
const number=(value,d=0)=>finite(value)?new Intl.NumberFormat('en',{maximumFractionDigits:d}).format(value):'—';
const category=value=>({OPEN:'GEN',GENERAL:'GEN',EWS:'GEN_EWS','OBC-NCL':'OBC_NCL',OBC:'OBC_NCL'}[String(value).toUpperCase()]||String(value));
const sameCode=(a,b)=>String(a).trim().toUpperCase()===String(b).trim().toUpperCase();
const codes=value=>list(value).map(item=>typeof item==='object'?item.code:item).filter(value=>value!==null&&value!==undefined);
const safeUrl=value=>{try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:null;}catch{return null;}};
const hasCode=(values,value)=>codes(values).some(code=>sameCode(code,value));

export function gateQualifyingMark(row,selectedCategory='GEN'){
 const supplied=row.qualifyingMarks;
 if(finite(supplied))return {value:supplied,label:row.category||'Printed report value'};
 const key=selectedCategory==='GEN'?'GEN':['GEN_EWS','OBC_NCL'].includes(selectedCategory)?'OBC_NCL_EWS':['SC','ST','PWD','GEN_PWD','GEN_EWS_PWD','OBC_NCL_PWD','SC_PWD','ST_PWD'].includes(selectedCategory)?'SC_ST_PWD':null;
 return {value:key&&finite(supplied?.[key])?supplied[key]:null,label:key==='OBC_NCL_EWS'?'OBC-NCL / EWS · printed group':key==='SC_ST_PWD'?'SC / ST / PwD · printed group':key||'Choose a category'};
}

export function atlasEligibility(row,{degree='',paper='EC',degreeAnyCode=null}={}){
 const rule=row.eligibility||{},groups=list(rule.ruleGroups),acceptedPapers=codes(rule.papers||row.papers||(row.paper?[row.paper]:[]));
 if(rule.ruleYear!==null&&rule.ruleYear!==undefined&&String(rule.ruleYear)!==String(row.year))return {state:'unknown',label:text(rule.ruleYear)+' mapping · other record year',reason:'The supplied degree / paper mapping is for '+text(rule.ruleYear)+'. It does not verify eligibility in the '+text(row.year)+' admission cycle.'};
 if(!paper||paper==='all')return {state:'unknown',label:'Choose a GATE paper',reason:'A paper-specific eligibility comparison has not been made.'};
 if(!degree)return {state:'unknown',label:'Degree not selected',reason:'Choose your exact degree code to inspect the programme eligibility mapping.'};
 if(groups.length){
  const exact=groups.find(group=>(group.allowAnyDegree||hasCode(group.degreeCodes,degree)||(degreeAnyCode!==null&&hasCode(group.degreeCodes,degreeAnyCode)))&&hasCode(group.papers||(group.paper?[group.paper]:[]),paper));
  if(exact)return {state:'exact',label:'Exact degree + paper listed'+(rule.ruleYear?' · '+rule.ruleYear:''),reason:exact.notes||'This source group lists the selected degree and GATE paper together. Other admission conditions still apply.'};
  const near=groups.find(group=>hasCode(group.nearDegreeCodes,degree)&&hasCode(group.papers||(group.paper?[group.paper]:[]),paper));
  if(near)return {state:'review',label:'Related degree · check',reason:near.notes||'A related degree is listed. Exact equivalence needs confirmation from the institute.'};
  return {state:'not_listed',label:'Pair not listed in mapping',reason:'The supplied rule groups do not list this exact degree and paper together. Do not infer an equivalent branch.'};
 }
 if(rule.allowAnyDegree&&hasCode(acceptedPapers,paper))return {state:'exact',label:'Any degree + paper listed',reason:rule.notes||'The source explicitly accepts any degree in its stated degree level with this GATE paper. Check all remaining conditions.'};
 if(hasCode(rule.degreeCodes,degree)&&hasCode(acceptedPapers,paper))return {state:'exact',label:'Exact degree + paper listed',reason:rule.notes||'This source row lists the selected degree and paper. Verify all other admission conditions.'};
 if(hasCode(rule.nearDegreeCodes,degree)&&hasCode(acceptedPapers,paper))return {state:'review',label:'Related degree · check',reason:rule.notes||'A nearby degree name appears in the source. It is not an exact eligibility match.'};
 if(rule.state==='not_eligible_by_explicit_rule'||rule.explicitExclusion===true)return {state:'not_listed',label:'Explicit rule needs attention',reason:rule.notes||'The source contains an explicit exclusion. Inspect the original rule.'};
 return {state:'unknown',label:'Eligibility needs review',reason:rule.notes||'No exact degree × GATE-paper mapping is supplied for this source row. Cutoff clearance does not establish eligibility.'};
}

function atlasScoreValue(raw){
 return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)&&Number(raw)<=1000 ? Number(raw) : null;
}

export function atlasScoreComparison(row,filters){
 const raw=text(filters.score);
 if(raw==='')return {state:'no_score',gap:null,label:'Enter a GATE score'};
 if(atlasScoreValue(raw)===null)return {state:'invalid',gap:null,label:'Score must be 0–1000'};
 if(filters.category==='all')return {state:'browse',gap:null,label:'Choose a category'};
 if(category(row.category)!==category(filters.category))return {state:'category',gap:null,label:'Different category'};
 if(row.metric!=='gate_score')return {state:'incompatible',gap:null,label:'Different or unspecified cutoff unit'};
 const papers=codes(row.papers||(row.paper?[row.paper]:[]));
 if(filters.paper&&filters.paper!=='all'&&papers.length&&!hasCode(papers,filters.paper))return {state:'paper',gap:null,label:'Different GATE paper'};
 if(!finite(row.closingScore))return {state:'missing',gap:null,label:'Closing score not supplied'};
 const gap=Number(raw)-row.closingScore;
 return {state:gap>=0?'above':gap>=-30?'near':'below',gap,label:gap>=0?'At / above historical reference':gap>=-30?'Within 30 score points':'Below historical reference'};
}

export function filterAtlasRows(rows,filters,kind='opportunities'){
 const query=text(filters.query).trim().toLowerCase();
 return list(rows).filter(row=>{
  if(kind!=='sources'&&filters.year&&filters.year!=='all'&&text(row.year)!==text(filters.year))return false;
  if(!['sources','gateReports'].includes(kind)&&filters.branch&&filters.branch!=='all'&&text(row.branch)!==text(filters.branch))return false;
  if(!['sources','gateReports'].includes(kind)&&filters.institute&&filters.institute!=='all'&&text(row.instituteId||row.institute)!==text(filters.institute))return false;
  for(const key of ['sourceDataset','sourceKind','sourceType','level','season','unit'])if(filters[key]&&filters[key]!=='all'&&text(key==='season'?(row.season??row.year):row[key])!==text(filters[key]))return false;
  if(kind==='opportunities'&&filters.category&&filters.category!=='all'&&category(row.category)!==category(filters.category))return false;
  if(kind==='opportunities'&&filters.paper&&filters.paper!=='all'){
   const knownPapers=codes(row.papers||(row.paper?[row.paper]:[]));
   if(knownPapers.length&&!hasCode(knownPapers,filters.paper))return false;
  }
  if(kind!=='opportunities'&&filters.metric&&filters.metric!=='all'&&text(row.metric)!==text(filters.metric))return false;
  if(kind==='gateReports'&&filters.paper&&filters.paper!=='all'&&!sameCode(row.paper,filters.paper))return false;
  if(kind==='sources'&&filters.kind&&filters.kind!=='all'&&text(row.kind)!==filters.kind)return false;
  if(query&&!['institute','programme','branch','name','title','paper','round','kind','metric','notes','note','sourceDataset','sourceType','sourceKind','evidenceLabel'].some(key=>text(row[key]).toLowerCase().includes(query)))return false;
  if(kind==='opportunities'&&filters.result&&filters.result!=='all'){
   if(['above','near','below','missing'].includes(filters.result)&&atlasScoreComparison(row,filters).state!==filters.result)return false;
   if(filters.result==='exact'&&atlasEligibility(row,filters).state!=='exact')return false;
   if(filters.result==='review'&&!['unknown','review'].includes(atlasEligibility(row,filters).state))return false;
  }
  return true;
 });
}

export function atlasCsv(rows,columns){
 const cell=value=>{let v=value!==null&&typeof value==='object'?JSON.stringify(value):text(value);if(typeof value==='string'&&/^\s*[=+@-]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"';};
 return '\ufeff'+[columns.map(column=>cell(column.label)).join(','),...rows.map(row=>columns.map(column=>cell(column.value?column.value(row):row[column.key])).join(','))].join('\r\n');
}

export function createAtlasFeature(bridge,{loader}={}){
 const C=bridge.C,E=C.escape,icon=bridge.icon||(()=>''),state={data:{},band:null,degreeIndex:new Map(),loaded:new Set(),loading:new Map(),errors:new Map(),pages:{},details:{},selected:new Set(),notice:'',filters:{...DEFAULTS},signature:null};
 const eligibilityFilters=()=>({...state.filters,degreeAnyCode:state.degreeIndex.get(text(state.filters.degree))?.anyDegreeCode??null});
 const groupAxes={},expandedGroups={};
 let lastCollection;
 const current=()=>Object.hasOwn(ROUTES,bridge.currentRoute?.())?bridge.currentRoute():'opportunities';
 const download=({filename,text:content,mime='text/csv;charset=utf-8'})=>{
  if(bridge.download)return bridge.download({filename,text:content,mime});
  const url=URL.createObjectURL(new Blob([content],{type:mime})),anchor=document.createElement('a');anchor.href=url;anchor.download=filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const loadData=loader||bridge.loadAtlas||(()=>fetch(new URL('career-atlas.json',document.baseURI)).then(response=>{if(!response.ok)throw Error('The imported evidence snapshot could not be loaded.');return response.json();}));
 const rowsFor=route=>list(state.data[ROUTES[route]]);
 function readContext(route){
  const params=bridge.params?.()||new URLSearchParams(),signature=params.toString();
  if(lastCollection&&lastCollection!==route){
   if(seasonRoute(lastCollection)!==seasonRoute(route)&&!params.has('year'))state.filters.year=DEFAULTS.year;
   for(const key of ['sourceKind','sourceType','sourceDataset','kind','season','metric','unit','level','query','institute','result'])state.filters[key]=DEFAULTS[key];
   state.pages[route]=0;
  }
  lastCollection=route;
  if(signature===state.signature&&!(current()==='opportunities'&&bridge.enteringRoute?.('opportunities')))return;
  state.signature=signature;
  if(!CONTEXT_KEYS.some(key=>params.has(key)))return;
  state.band=null;state.filters={...DEFAULTS};for(const key of CONTEXT_KEYS)if(params.has(key))state.filters[key]=params.get(key).slice(0,254);state.filters.scoreBasis=params.get('scoreBasis')==='model_approximation'?'model_approximation':'entered';if(params.get('metric')==='air')state.filters.score='';state.pages={};state.details={};
 }
 function contextQuery(target=current()){const query=new URLSearchParams();for(const key of CONTEXT_KEYS)if(state.filters[key]!==''&&state.filters[key]!=='all'&&!(key==='year'&&seasonRoute(target)!==seasonRoute(current())))query.set(key,state.filters[key]);return query.size?'?'+query.toString():'';}
 const tabLabels={opportunities:'Programmes & rounds',placements:'Placements',companies:'Companies','gate-reports':'GATE reports','psu-evidence':'PSU references','bits-offers':'BITS offers','career-sources':'Sources'};
 const navigation=route=>'<nav class="atlas-navigation" aria-label="Combined career evidence">'+Object.keys(ROUTES).map(id=>'<a href="#'+id+E(contextQuery(id))+'" '+(route===id?'aria-current="page"':'')+'>'+E(tabLabels[id])+'</a>').join('')+'</nav>';
 const button=(action,label,extra='',className='button')=>'<button type="button" class="'+className+'" data-atlas-action="'+action+'" '+extra+'>'+label+'</button>';
 const field=(name,label,value,attrs='')=>'<label class="atlas-field"><span>'+E(label)+'</span><input name="'+E(name)+'" data-atlas-field="'+name+'" value="'+E(value)+'" '+attrs+'></label>';
 const select=(name,label,pairs,value)=>{const entries=pairs.map(option=>Array.isArray(option)?option:[option,option]);if(!entries.some(([id])=>text(id)===text(value)))entries.unshift([value,'Not in this dataset: '+text(value)]);return '<label class="atlas-field"><span>'+E(label)+'</span><select name="'+name+'" data-atlas-field="'+name+'">'+entries.map(([id,label])=>'<option value="'+E(id)+'" '+(text(id)===text(value)?'selected':'')+'>'+E(label)+'</option>').join('')+'</select></label>';};
 const sourceFor=row=>list(state.data.sources).find(source=>source.id===row.sourceId);
 function sourceLink(row,label='Original source'){
  const source=sourceFor(row),url=safeUrl(row.sourceUrl||row.url||source?.url);
  return url?'<a class="atlas-source-link" href="'+E(url)+'" target="_blank" rel="noopener noreferrer">'+E(label)+' '+icon('arrow-up-right')+'</a>':'<span class="atlas-missing">Source URL not supplied</span>';
 }
 const badge=(label,tone='neutral')=>'<span class="atlas-badge atlas-tone-'+tone+'">'+E(label)+'</span>';
 function controls(route){
  const rows=rowsFor(route),f=state.filters,kind=ROUTES[route],yearOptions=options(rows,'year').reverse(),branches=options(rows,'branch').map(code=>[code,list(state.data.families).find(item=>item.code===code)?.label||code]),institutePairs=[...new Map(rows.filter(row=>row.institute).map(row=>[text(row.instituteId||row.institute),row.institute])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));
  const degrees=list(state.data.degrees).map(row=>[row.code,row.label||row.name||row.code]),papers=list(state.data.paperOptions).map(row=>[row.code,row.label||row.code]);if(!papers.some(([code])=>code==='EC'))papers.unshift(['EC','EC · Electronics and Communication']);
  const primary=kind==='opportunities'?field('score',f.scoreBasis==='model_approximation'?'Approximate model score / 1000':'Your GATE score / 1000',f.score,'type="number" min="0" max="1000" step="any" inputmode="decimal" placeholder="Enter official score"')+select('category','Admission category',CATEGORIES,f.category)+select('year','Evidence year',[['all','All supplied years'],...yearOptions],f.year)+select('branch','Programme family',[['all','All programme families'],...branches],f.branch):field('query',route==='companies'?'Search companies, programmes or institutes':'Search records',f.query,'type="search" maxlength="160" placeholder="Search the evidence"')+(kind==='sources'?'':select('year','Evidence year',[['all','All supplied years'],...yearOptions],f.year))+(kind==='gateReports'?select('paper','GATE paper',[['all','All supplied papers'],...options(rows,'paper')],f.paper)+select('category','Qualifying category',[...CATEGORIES,['PWD','PwD']],f.category):'')+(branches.length?select('branch','Programme family',[['all','All families'],...branches],f.branch):'')+(institutePairs.length?select('institute','Institute',[['all','All institutes'],...institutePairs],f.institute):'');
  const secondary=kind==='opportunities'?field('query','Search programme or institute',f.query,'type="search" maxlength="160" placeholder="VLSI, NIT, city…"')+select('paper','GATE paper',[['all','Choose a paper'],...papers],f.paper)+select('degree','Exact qualifying degree',[['','Not selected · review eligibility'],...degrees],f.degree)+select('institute','Institute',[['all','All institutes'],...institutePairs],f.institute)+select('result','Evidence view',[['all','All source records'],['above','At / above historical reference'],['near','Within 30 score points'],['below','Below historical reference'],['missing','Missing score evidence'],['exact','Exact degree + paper listed'],['review','Eligibility needs review']],f.result):select('metric','Metric type',[['all','Every supplied metric'],...options(rows,'metric')],f.metric);
  const precision=['sourceDataset','sourceKind','sourceType',...(kind==='sources'?['kind']:[]),'level','season','unit'].filter(key=>options(rows,key).length).map(key=>select(key,{sourceDataset:'Imported collection',sourceKind:'Evidence kind',sourceType:'Document type',kind:'Document type',level:'Programme / institution scope',season:'Placement / offer season',unit:'Original unit'}[key],[['all','All supplied values'],...options(rows,key)],f[key])).join('');
  return '<form class="atlas-controls" data-atlas-form="'+route+'"><div class="atlas-controls-top"><span class="atlas-kicker">Your research context</span>'+button('reset','Reset context')+'</div><div class="atlas-primary-fields">'+primary+'</div><details class="atlas-refinements" '+(f.degree||f.query||f.result!=='all'||f.institute!=='all'?'open':'')+'><summary>'+(kind==='opportunities'?'Degree eligibility & precise filters':'Metric filters')+' <span>Keep units and source scope explicit</span></summary><div class="atlas-secondary-fields">'+secondary+precision+'</div></details><div class="atlas-controls-bottom"><p>'+(kind==='opportunities'?(f.scoreBasis==='model_approximation'?'Forwarded score is a model approximation. Replace it with your official GATE score for a direct comparison. ':f.rank&&!f.score?'AIR '+f.rank+' stays separate and was not converted into a score. ':'')+'Historical score clearance is not admission probability. Degree and GATE paper must be listed together.':'Salary, placed share, offers and headcounts retain their original metric and unit. Missing values remain missing.')+'</p><button class="button career-primary" type="submit">Update evidence '+icon('arrow-right')+'</button></div></form>';
 }
 const baseRows=route=>filterAtlasRows(rowsFor(route),eligibilityFilters(),ROUTES[route]);
 const matched=route=>route==='opportunities'?cutoffBandRows(baseRows(route),state.band,roundCutoff):baseRows(route);
 function collectionChart(route,rows){
  const axis=breakdownAxis(route,groupAxes[route]),selected=state.filters[axis];
  const peers=selected==='all'?rows:filterAtlasRows(rowsFor(route),{...state.filters,[axis]:'all'},ROUTES[route]);
  return evidenceBreakdown({route,axis,rows:peers,selected,expanded:expandedGroups[route],escape:E});
 }
 const collectionOutput=(route,rows)=>standardOverview(route,rows)+numericInsights(route,rows)+table(route,rows);
 function patchCollection(route,focus){
  const output=globalThis.document?.querySelector?.('[data-atlas-collection="'+route+'"]');
  const chart=globalThis.document?.querySelector?.('[data-atlas-breakdown="'+route+'"]');
  if(!output||!chart)return false;
  const rows=baseRows(route);
  chart.innerHTML=collectionChart(route,rows);
  output.innerHTML=collectionOutput(route,rows);
  if(focus){
   const controls=chart.querySelectorAll('[data-atlas-action]');
   const next=[...controls].find(button=>button.dataset.atlasAction===focus.atlasAction&&button.dataset.axis===focus.axis&&button.dataset.value===focus.value);
   (next||chart.querySelector('[data-atlas-action="group-axis"][aria-pressed="true"]'))?.focus({preventScroll:true});
  }
  return true;
 }
 function programmeSpectrum(rows,unavailable=''){
  const f=state.filters;
  return cutoffSpectrum({rows,readScore:roundCutoff,band:state.band,score:f.category==='all'?null:atlasScoreValue(f.score),approximate:f.scoreBasis==='model_approximation',kind:'round',route:'opportunities',unavailable});
 }
 function opportunityOverview(rows){
  const f=state.filters,comparisons=rows.map(row=>atlasScoreComparison(row,f)),above=comparisons.filter(row=>row.state==='above').length,near=comparisons.filter(row=>row.state==='near').length,comparable=comparisons.filter(row=>row.gap!==null).length,unique=new Set(rows.map(row=>text(row.instituteId||row.institute)+'|'+text(row.programme))),exact=f.degree?rows.filter(row=>atlasEligibility(row,eligibilityFilters()).state==='exact').length:null;
  return '<section class="atlas-overview">'+(f.scoreBasis==='model_approximation'?'<p class="atlas-model-note" role="note">Model approximation · '+E(f.score)+' / 1000. This is a scenario output, not an official score or admission probability.</p>':'')+'<div><span class="atlas-kicker">One place for the imported evidence</span><h2>'+(comparable?number(above)+' of '+number(comparable)+' comparable reference rows are at or below your score.':'Find the evidence around your next move.')+'</h2><p>'+(comparable?'These are historical numeric references for the selected category; application minimum, shortlist and admission stages remain distinct. Several rows may describe the same programme in different rounds or years.':'Enter an official score, then inspect the programme, round, category and exact degree / paper rules. No score-to-rank conversion is inferred.')+'</p></div><div class="atlas-overview-stats"><span><b>'+number(unique.size)+'</b>named programme / institute pairs</span><span><b>'+number(rows.length)+'</b>matching source rows</span><span><b>'+number(near)+'</b>within 30 score points</span><span><b>'+(exact===null?'—':number(exact))+'</b>'+(exact===null?'select a degree to check the mapping':'rows with exact degree + paper listed')+'</span></div></section>';
 }
 const standardOverview=(route,rows)=>'<section class="atlas-overview atlas-overview-compact"><div><span class="atlas-kicker">'+E(route==='companies'?'Company observations':route==='gate-reports'?'Examination report evidence':route==='career-sources'?'Immutable import provenance':'Programme and institute outcomes')+'</span><h2>'+number(rows.length)+' matching '+(route==='companies'?'observations':route==='career-sources'?'sources':'records')+'</h2><p>'+E(route==='companies'?'A company may appear in several institutes and seasons. Observation counts are not unique employer or live vacancy counts.':route==='placements'?'Compare like-for-like programme, season and metric. Institutional NIRF figures and programme salary observations are not interchangeable.':route==='gate-reports'?'Examination participation and qualifying figures are historical report observations, not candidate admission predictions.':'Imports preserve original document links and acquisition provenance. Inclusion does not certify every transcription.')+'</p></div></section>';
 function numericInsights(route,rows){
  if(!['placements','companies'].includes(route))return '';
  const numeric=rows.filter(row=>finite(route==='companies'?(row.ctcLpa??row.value):row.value)),groups=new Set(numeric.map(row=>text(row.metric)+'|'+text(row.unit)+'|'+text(row.level))),values=numeric.map(row=>route==='companies'?(row.ctcLpa??row.value):row.value),range=route==='placements'&&groups.size===1&&values.length?number(Math.min(...values),2)+'–'+number(Math.max(...values),2):'Separate metrics';
  return '<section class="atlas-numeric-insights" aria-label="Filtered evidence summary"><div><b>'+number(new Set(rows.map(row=>row.instituteId||row.institute).filter(Boolean)).size)+'</b><span>institutes represented</span></div><div><b>'+number(numeric.length)+'</b><span>numeric '+(route==='companies'?'salary observations':'metric observations')+'</span></div><div><b>'+E(range)+'</b><span>'+(route==='placements'&&groups.size===1&&values.length?E(numeric[0].metric)+' · '+E(numeric[0].unit)+' · observed range':route==='companies'?'Pay definitions stay observation-specific; no combined salary range':'Choose the same metric, unit and scope to compare ranges')+'</span></div>'+(route==='companies'?'<div><b>'+number(new Set(rows.map(row=>text(row.name).trim().toLowerCase()).filter(Boolean)).size)+'</b><span>distinct company names in this filter</span></div>':'')+'</section>';
 }
 function eligibilityHtml(row){const match=atlasEligibility(row,eligibilityFilters());return badge(match.label,match.state==='exact'?'positive':match.state==='not_listed'?'negative':'warning');}
 function gapHtml(row){const result=atlasScoreComparison(row,state.filters);return '<span class="atlas-comparison atlas-tone-'+(result.state==='above'?'positive':result.state==='near'?'warning':result.state==='below'?'negative':'neutral')+'"><strong>'+(result.gap===null?'—':(result.gap>=0?'+':'')+number(result.gap,2))+'</strong><small>'+E(result.label)+'</small></span>';}
 function provenance(row){return '<span class="atlas-provenance">'+E(row.evidenceLabel||row.sourceDataset||'Imported evidence')+'</span>'+sourceLink(row,'Source');}
 const pager=(route,total)=>{const page=state.pages[route]||0;return '<div class="atlas-pagination"><span>'+(total?number(page*25+1):0)+'–'+number(Math.min((page+1)*25,total))+' of '+number(total)+' records</span><div>'+button('previous','Previous','data-atlas-route="'+route+'" '+(!page?'disabled':''))+button('next','Next','data-atlas-route="'+route+'" '+((page+1)*25>=total?'disabled':''))+'</div></div>';};
 function detail(row,kind){
  const source=sourceFor(row),rules=row.eligibility||{},eligibility=atlasEligibility(row,eligibilityFilters()),rounds=list(row.rounds);
  const records=[['Institute',row.institute],['Programme',row.programme],['Source dataset',row.sourceDataset],['Evidence type',row.evidenceLabel||row.metric],['Selection stage',row.stage||row.round],['Role',row.role],['Offer type',row.offerType],['Printed pay',row.ctcText],['Evidence kind',row.sourceKind||row.sourceType],['Source page',row.sourcePage],['Programme group',row.group],['Eligibility mapping year',rules.ruleYear],['Seat matrix year',row.seatsYear],['Notes',row.notes||row.note||rules.notes]];
  const bands=(name,values)=>{if(!values||(!Array.isArray(values)&&typeof values!=='object'))return '';const entries=Array.isArray(values)?values:Object.entries(values).map(([key,value])=>({band:key,...(value&&typeof value==='object'?value:{value})}));if(!entries.length)return '';const records=entries.map(value=>value&&typeof value==='object'&&!Array.isArray(value)?value:Array.isArray(value)?Object.fromEntries(value.map((v,i)=>['field_'+(i+1),v])):{value}),keys=[...new Set(records.flatMap(value=>Object.keys(value)))].slice(0,8);return '<h4>'+E(name)+'</h4><div class="table-scroll"><table class="data-table"><thead><tr>'+keys.map(key=>'<th>'+E(key.replaceAll('_',' '))+'</th>').join('')+'</tr></thead><tbody>'+records.slice(0,80).map(record=>'<tr>'+keys.map(key=>'<td>'+E(record[key]===null||record[key]===undefined?'—':typeof record[key]==='object'?JSON.stringify(record[key]):record[key])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="atlas-note">Original report field names and values. Showing '+Math.min(80,records.length)+' of '+records.length+' supplied rows.</p>';};
  function distributionDetails(){
   const all=list(row.distributions),normalized=value=>({'GEN-EWS':'GEN_EWS','OBC-NCL':'OBC_NCL',OPEN:'GEN',ALL:'all'}[text(value).toUpperCase()]||text(value).toUpperCase()),selected=state.filters.category;
   const shown=all.filter(distribution=>!distribution.cat||selected==='all'||normalized(distribution.cat)===selected||normalized(distribution.cat)==='all');
   if(!all.some(distribution=>Array.isArray(distribution.bins)))return bands('Reported distribution',row.distributions);
   return '<h4>Reported distributions</h4><p class="atlas-note">'+shown.length+' of '+all.length+' supplied distributions match the selected category or an all-category population. Populations remain separate.</p>'+shown.map(distribution=>{
    const bins=list(distribution.bins),maximum=bins.reduce((highest,bin)=>Math.max(highest,finite(bin[3])?bin[3]:0),0);
    return '<section class="atlas-distribution"><h5>'+E(distribution.pop||'Population not supplied')+' · '+E(distribution.cat||'Category not supplied')+' · '+E(distribution.m||'Measure not supplied')+'</h5><div class="table-scroll"><table class="data-table"><thead><tr><th>Printed bin</th><th>Lower bound</th><th>Upper bound</th><th>Count</th><th aria-label="Relative count"></th></tr></thead><tbody>'+bins.map(bin=>'<tr><td>'+E(bin[0])+'</td><td>'+number(bin[1],2)+'</td><td>'+number(bin[2],2)+'</td><td>'+number(bin[3])+'</td><td><span class="atlas-bin-track" aria-hidden="true"><i style="width:'+(maximum&&finite(bin[3])?Math.max(0,Math.min(100,bin[3]/maximum*100)):0)+'%"></i></span></td></tr>').join('')+'</tbody></table></div>'+sourceLink(distribution,'Distribution source')+(distribution.note?'<p class="atlas-note">'+E(distribution.note)+'</p>':'')+'</section>';
   }).join('');
  }
  function rankBandDetails(){
   const supplied=list(row.rankBands);if(!supplied.length)return '';
   if(!supplied.some(Array.isArray))return bands('Reported rank bands',supplied);
   return '<h4>Reported rank bands</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>Printed score band</th><th>Score minimum</th><th>Score maximum</th><th>AIR minimum</th><th>AIR maximum</th><th>Source note</th></tr></thead><tbody>'+supplied.map(band=>'<tr><td>'+E(band[0])+'</td><td>'+number(band[1],2)+'</td><td>'+number(band[2],2)+'</td><td>'+number(band[3])+'</td><td>'+number(band[4])+'</td><td>'+E(band[5])+'</td></tr>').join('')+'</tbody></table></div><p class="atlas-note">Source-reported score-to-rank bands for this examination year and paper. They do not convert an admission cutoff into AIR.</p>';
  }
  const qualificationDetails=kind==='gateReports'&&row.qualifyingMarks&&typeof row.qualifyingMarks==='object'?'<h4>Printed qualifying groups</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>Source category group</th><th>Qualifying marks / 100</th><th>Qualifying GATE score</th></tr></thead><tbody>'+Object.entries(row.qualifyingMarks).map(([group,value])=>'<tr><td>'+E(group)+'</td><td>'+number(value,2)+'</td><td>'+number(row.qualifyingScores?.[group],2)+'</td></tr>').join('')+'</tbody></table></div>':'';
  const placementMeasures=[['Registered','registered','people'],['Eligible','eligible','people'],['Placed','placed','people'],['Offers','offers','offers'],['Placed share','pct','%'],['Highest reported pay','highestLpa','LPA'],['Average reported pay','averageLpa','LPA'],['Median reported pay','medianLpa','LPA'],['Lowest reported pay','lowestLpa','LPA'],['Graduating','graduating','people'],['Higher studies','higherStudies','people']].filter(([,key])=>finite(row[key]));
  const placementDetails=kind==='placements'&&placementMeasures.length?'<h4>Other observations in the same source row</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>Metric</th><th>Supplied value</th><th>Unit</th></tr></thead><tbody>'+placementMeasures.map(([label,key,unit])=>'<tr><td>'+E(label)+'</td><td>'+number(row[key],2)+'</td><td>'+E(unit)+'</td></tr>').join('')+'</tbody></table></div><p class="atlas-note">Figures retain the original programme / institution scope and season. Different salary definitions are not merged.</p>':'';
  const reportDetails=kind==='gateReports'?qualificationDetails+distributionDetails()+rankBandDetails():placementDetails;
  return '<section class="atlas-detail" aria-label="Source record detail"><div class="atlas-detail-heading"><div><span class="atlas-kicker">Source record / '+E(row.id)+'</span><h3>'+E(row.programme||row.name||row.title||row.institute||'Evidence details')+'</h3></div>'+button('close-detail','Close','aria-label="Close source details"')+'</div>'+(kind==='opportunities'?'<div class="atlas-eligibility-detail">'+eligibilityHtml(row)+'<p>'+E(eligibility.reason)+'</p></div>':'')+'<dl>'+records.filter(([,value])=>value!==null&&value!==undefined&&value!=='').map(([label,value])=>'<dt>'+E(label)+'</dt><dd>'+E(value)+'</dd>').join('')+'</dl>'+(rounds.length?'<h4>Round history supplied with this record</h4><div class="table-scroll"><table class="data-table"><thead><tr><th>Round</th><th>Opening score</th><th>Closing score</th></tr></thead><tbody>'+rounds.map(round=>'<tr><td>'+E(round.round)+'</td><td>'+number(round.opening??round.openingScore,2)+'</td><td>'+number(round.closing??round.closingScore,2)+'</td></tr>').join('')+'</tbody></table></div><p class="atlas-note">These rounds share the source row’s year, category and programme context. A missing score is not zero.</p>':'')+reportDetails+(row.conflict?'<p class="atlas-notice">Overlapping sources contain conflicting references. Both observations are retained; no silent winner was selected.</p>':'')+'<div class="atlas-detail-source">'+sourceLink(row,'Open original document')+list(row.evidence).map(evidence=>sourceLink(typeof evidence==='string'?{sourceId:evidence}:evidence,(evidence.evidenceLabel||evidence.sourceDataset||'Additional evidence'))).join('')+(source?.title?'<span>'+E(source.title)+'</span>':'')+'</div></section>';
 }
 function table(route,rows){
  const kind=ROUTES[route],start=(state.pages[route]||0)*25,shown=rows.slice(start,start+25),chosen=state.details[route],columns=kind==='opportunities'?['Compare','Programme / institute','Year · category · round','Reference / opening','Your score gap','Degree + paper rule','Evidence']:['placements','psuRecords','bitsOffers'].includes(kind)?[kind==='psuRecords'?'Recruiter / role':'Programme / institute','Year','Metric','Value / unit','Evidence','']:kind==='companies'?['Company','Institute / programme','Season','Offer observations','Reported pay / definition','Evidence','']:kind==='gateReports'?['Year · paper','Appeared','Qualified','Qualifying marks','Evidence','']:['Source document','Type / dataset','Notes','Original'];
  function rowHtml(row){
   const id=E(row.id),detailsButton=button('detail','Details','data-atlas-id="'+id+'" aria-expanded="'+(chosen===row.id)+'"','text-link');
   let cells;
   if(kind==='opportunities')cells='<td><input type="checkbox" data-atlas-compare="'+id+'" aria-label="Compare '+E(row.programme)+' '+E(row.institute)+' '+E(row.year)+' '+E(row.round)+'" '+(state.selected.has(row.id)?'checked':'')+'></td><td><strong>'+E(row.programme||'Programme not supplied')+'</strong><small>'+E(row.institute)+'</small>'+badge(row.branchLabel||row.branch||'Family not supplied')+(row.conflict?badge('Conflicting source references','warning'):'')+'</td><td>'+E(row.year)+'<small>'+E(row.category)+' · '+E(row.round||row.stage||'Stage not supplied')+'</small></td><td class="atlas-score-cell"><strong>'+number(row.closingScore,2)+'</strong><small>'+E(row.metric||'Unit not supplied')+' · Opening '+number(row.openingScore,2)+(finite(row.seats)?' · '+number(row.seats)+' seats'+(row.seatsYear?' ('+E(row.seatsYear)+')':''):'')+'</small></td><td>'+gapHtml(row)+'</td><td>'+eligibilityHtml(row)+'</td><td>'+provenance(row)+detailsButton+'</td>';
   else if(['placements','psuRecords','bitsOffers'].includes(kind))cells='<td><strong>'+E(row.programme||row.post||row.name||'Institution-level observation')+'</strong><small>'+E(row.institute||row.organization)+'</small></td><td>'+E(row.year)+(row.category?'<small>'+E(row.category)+'</small>':'')+'</td><td>'+E(row.metric||'Not supplied')+'</td><td><strong>'+number(row.value??row.closingScore,2)+'</strong><small>'+E(row.unit||'Unit not supplied')+'</small></td><td>'+provenance(row)+'</td><td>'+detailsButton+'</td>';
   else if(kind==='companies')cells='<td><strong>'+E(row.name||'Company not supplied')+'</strong></td><td>'+E(row.institute)+'<small>'+E(row.programme||row.branch)+'</small></td><td>'+E(row.year)+'</td><td>'+number(row.offers)+'</td><td>'+number(row.ctcLpa??row.value,2)+'<small>'+E(row.metric||'Reported pay · inspect definition')+' · '+E(row.unit||(finite(row.ctcLpa)?'LPA':'unit not supplied'))+'</small>'+(row.note?'<small class="atlas-pay-note">'+E(text(row.note).slice(0,130))+'</small>':'')+'</td><td>'+provenance(row)+'</td><td>'+detailsButton+'</td>';
   else if(kind==='gateReports')cells='<td><strong>'+E(row.year)+'</strong><small>'+E(row.paper)+'</small></td><td>'+number(row.appeared)+'</td><td>'+number(row.qualified)+'</td><td>'+number(gateQualifyingMark(row,state.filters.category).value,2)+'<small>'+E(gateQualifyingMark(row,state.filters.category).label)+'</small></td><td>'+provenance(row)+'</td><td>'+detailsButton+'</td>';
   else cells='<td><strong>'+E(row.title||row.id)+'</strong><small>'+E(row.id)+'</small></td><td>'+E(row.kind||row.sourceDataset||'Source reference')+'</td><td>'+E(row.notes||'No additional notes supplied')+'</td><td>'+sourceLink(row,'Open source')+'</td>';
   return '<tr>'+cells+'</tr>'+(chosen===row.id?'<tr class="atlas-detail-row"><td colspan="'+columns.length+'">'+detail(row,kind)+'</td></tr>':'');
  }
  return '<section class="atlas-results"><div class="atlas-results-heading"><div><span class="atlas-kicker">'+E(tabLabels[route])+'</span><h2>'+number(rows.length)+' evidence records</h2></div>'+button('export','Export filtered CSV','data-atlas-route="'+route+'" '+(!rows.length?'disabled':''))+'</div>'+(!rows.length?'<div class="atlas-empty"><h3>No records match this context.</h3><p>Broaden the year, category, institute or search. Empty results do not imply that a programme or route does not exist.</p></div>':'<div class="table-scroll atlas-table-scroll"><table class="data-table"><thead><tr>'+columns.map(label=>'<th>'+E(label)+'</th>').join('')+'</tr></thead><tbody>'+shown.map(rowHtml).join('')+'</tbody></table></div>')+pager(route,rows.length)+'</section>';
 }
 function comparison(){
  if(!state.selected.size)return '';
  const rows=rowsFor('opportunities').filter(row=>state.selected.has(row.id));if(!rows.length)return '';
  return '<section class="atlas-comparison-panel"><div class="atlas-results-heading"><div><span class="atlas-kicker">Pinned evidence / '+rows.length+' of 4</span><h2>Compare the source contexts</h2></div>'+button('clear-comparison','Clear comparison')+'</div><div class="atlas-comparison-cards">'+rows.map(row=>'<article><span class="atlas-kicker">'+E(row.institute)+'</span><h3>'+E(row.programme)+'</h3><p>'+E(row.year)+' · '+E(row.category)+' · '+E(row.round||row.stage)+'</p><strong class="atlas-pinned-score">'+number(row.closingScore,2)+'</strong><small>'+E(row.metric||'gate_score')+' · '+E(row.unit||'original source unit')+'</small>'+gapHtml(row)+eligibilityHtml(row)+sourceLink(row,'Original source')+'</article>').join('')+'</div></section>';
 }
 function statusNote(){
  const manifest=state.data.manifest||{},date=state.data.importedAt||manifest.importedAt;
  return '<details class="atlas-provenance-note"><summary>About this combined snapshot'+(date?' · '+E(text(date).slice(0,10)):'')+'</summary><p>Score Line and GATE Seat Map are imported reference collections. Their original documents remain the evidence of record. Overlap, source stages and missing values are preserved; imported coverage is not a nationwide completeness certification.</p><p>'+E(manifest.notes||'Review exact programme eligibility and the current official notice before acting on historical evidence.')+'</p><a href="#career-sources">Open source library '+icon('arrow-up-right')+'</a></details>';
 }
 function programmeOutput(base){
  const rows=cutoffBandRows(base,state.band,roundCutoff);
  return opportunityOverview(rows)+comparison()+table('opportunities',rows);
 }
 function patchProgrammes(){
  const root=globalThis.document?.querySelector?.('[data-atlas-route="opportunities"].atlas-workspace');
  const output=root?.querySelector('[data-atlas-programmes]');
  if(!output)return false;
  const base=baseRows('opportunities');
  patchCutoffSpectrum(root.querySelector('[data-cutoff-spectrum]'),programmeSpectrum(base));
  root.querySelector('[data-admissions-explorer]')?.setAttribute('href','#admissions?'+comparisonParams(state.filters));
  output.innerHTML=programmeOutput(base);
  for(const link of root.querySelectorAll('.atlas-navigation a')){
   const route=link.hash.slice(1).split('?')[0];
   if(Object.hasOwn(ROUTES,route))link.hash=route+contextQuery(route);
  }
  return true;
 }
 function render(route){
  readContext(route);
  const key=ROUTES[route],loaded=state.loaded.has(key),failed=state.errors.has(key),rows=loaded?baseRows(route):[],programme=route==='opportunities';
  let body;
  if(failed)body='<section class="atlas-error" role="alert"><h2>Evidence snapshot could not be loaded</h2><p>'+E(state.errors.get(key))+'</p>'+button('retry','Retry snapshot','data-atlas-route="'+route+'"')+'</section>';
  else if(!loaded)body=C.LoadingSkeleton({label:'Loading imported '+tabLabels[route].toLowerCase()+' evidence'});
  else body=controls(route)+(state.notice?'<p class="atlas-notice" role="status">'+E(state.notice)+'</p>':'')+(programme?'<div class="atlas-programme-output" data-atlas-programmes>'+programmeOutput(rows)+'</div>':'<div class="atlas-collection-output" data-atlas-collection="'+route+'">'+collectionOutput(route,rows)+'</div>')+statusNote();
  const masthead=programme?'<section class="atlas-admissions-masthead" aria-labelledby="atlasAdmissionsTitle"><div><h2 id="atlasAdmissionsTitle">Find a programme</h2><p>Browse historical rounds from Score Line and GATE Seat Map. Each bar counts closing scores in a 50-point range.</p><a data-admissions-explorer href="#admissions?'+E(comparisonParams(state.filters).toString())+'">Open Admissions Explorer '+icon('arrow-up-right')+'</a></div>'+programmeSpectrum(rows,failed?'Score references could not be loaded.':loaded?'':'Loading historical closing scores…')+'</section>':'';
  const graph=loaded&&!failed&&!programme?'<div data-atlas-breakdown="'+route+'">'+collectionChart(route,rows)+'</div>':'';
  return '<div class="atlas-workspace" data-atlas-route="'+route+'">'+masthead+navigation(route)+graph+body+'</div>';
 }
 async function load(route=current(),force=false){
  if(!Object.hasOwn(ROUTES,route))return;const key=ROUTES[route];if(!force&&state.loaded.has(key))return;if(state.loading.has(key))return state.loading.get(key);
  state.errors.delete(key);const task=(async()=>{try{const payload=await loadData(route);if(!payload||!Array.isArray(payload[key]))throw Error('The imported snapshot has no '+key+' dataset. No sample records were substituted.');state.data={...state.data,...payload};if(Array.isArray(payload.degrees))state.degreeIndex=new Map(payload.degrees.map(row=>[text(row.code),row]));for(const [name,value]of Object.entries(payload))if(Array.isArray(value))state.loaded.add(name);}catch(error){state.errors.set(key,error.message||'Snapshot unavailable.');}})();state.loading.set(key,task);try{await task;}finally{state.loading.delete(key);}
 }
 function handleInput(event){
  const target=event.target,fieldName=target?.dataset?.atlasField;
  if(!Object.hasOwn(DEFAULTS,fieldName))return false;
  state.filters[fieldName]=text(target.value).slice(0,254);
  if(fieldName==='score'){
   const wasModel=state.filters.scoreBasis==='model_approximation';
   if(wasModel)state.filters.rank='';
   state.filters.scoreBasis='entered';
   if(wasModel){
    const label=target.closest?.('label')?.querySelector('span'),note=target.form?.querySelector('.atlas-controls-bottom p');
    if(label)label.textContent='Your GATE score / 1000';
    if(note)note.textContent='Historical score clearance is not admission probability. Degree and GATE paper must be listed together.';
   }
  }else state.band=null;
  if(['score','query'].includes(fieldName)&&current()==='opportunities'){
   state.pages.opportunities=0;delete state.details.opportunities;patchProgrammes();
  }else if(fieldName==='query'){
   const route=current();state.pages[route]=0;delete state.details[route];patchCollection(route);
  }
  return true;
 }
 function handleChange(event){
  const target=event.target;if(target?.dataset?.atlasCompare!==undefined){const id=target.dataset.atlasCompare;if(!rowsFor('opportunities').some(row=>row.id===id))return false;if(target.checked){if(state.selected.size>=4){state.notice='Compare up to four source records. Remove a selection before adding another.';}else state.selected.add(id);}else state.selected.delete(id);bridge.render();return true;}
  if(!handleInput(event))return false;
  if(current()==='opportunities'&&['score','query'].includes(target.dataset.atlasField))return true;
  if(current()!=='opportunities'&&target.dataset.atlasField==='query')return true;
  state.pages={};state.details={};
  if(current()!=='opportunities'||!patchProgrammes())bridge.render();
  return true;
 }
 function handleSubmit(event){if(!event.target?.dataset?.atlasForm)return false;event.preventDefault?.();const previousScore=state.filters.score,values=new FormData(event.target);for(const [key,value] of values)if(Object.hasOwn(DEFAULTS,key))state.filters[key]=text(value).slice(0,254);if(state.filters.score!==previousScore)state.filters.scoreBasis='entered';state.pages={};state.details={};state.notice='';bridge.render();return true;}
 async function handleClick(event){
  const target=event.target.closest?.('[data-atlas-action]');if(!target)return false;event.preventDefault?.();const action=target.dataset.atlasAction,route=target.dataset.atlasRoute||current();
  if(route!=='opportunities'&&['group-axis','group-value','group-more','group-clear'].includes(action)){
   const axis=breakdownAxis(route,groupAxes[route]);
   if(action==='group-more')expandedGroups[route]=!expandedGroups[route];
   else if(action==='group-axis'){
    groupAxes[route]=breakdownAxis(route,target.dataset.axis);
    expandedGroups[route]=false;
   }else{
    const value=target.dataset.value;
    state.filters[axis]=action==='group-clear'||state.filters[axis]===value?'all':value;
    state.pages[route]=0;delete state.details[route];
    const field=globalThis.document?.querySelector?.('[data-atlas-form="'+route+'"] [data-atlas-field="'+axis+'"]');
    if(field)field.value=state.filters[axis];
    const navigation=globalThis.document?.querySelector?.('.atlas-navigation');
    if(navigation)for(const link of navigation.querySelectorAll('a')){
     const destination=link.hash.slice(1).split('?')[0];link.hash=destination+contextQuery(destination);
    }
   }
   if(!patchCollection(route,target.dataset))bridge.render();
   return true;
  }
  if(action==='retry'){await load(route,true);bridge.render();return true;}
  if(action==='band'&&route==='opportunities'&&/^[0-4]$/.test(target.dataset.cutoffBand)){
   const band=Number(target.dataset.cutoffBand);
   state.band=state.band===band?null:band;state.pages.opportunities=0;delete state.details.opportunities;
   if(!patchProgrammes())bridge.render();
   return true;
  }
  if(action==='reset'){state.band=null;state.filters={...DEFAULTS};state.pages={};state.details={};state.notice='';bridge.render();return true;}
  if(action==='next'||action==='previous'){const maximum=Math.max(0,Math.ceil(matched(route).length/25)-1);state.pages[route]=Math.max(0,Math.min(maximum,(state.pages[route]||0)+(action==='next'?1:-1)));state.details[route]=null;}
  else if(action==='detail'){const id=target.dataset.atlasId;if(!rowsFor(route).some(row=>row.id===id))return false;state.details[route]=state.details[route]===id?null:id;}
  else if(action==='close-detail')state.details[route]=null;
  else if(action==='clear-comparison')state.selected.clear();
  else if(action==='export'){
   const kind=ROUTES[route],columns=kind==='opportunities'?['id','institute','programme','branch','paper','category','year','round','metric','openingScore','closingScore','seats','seatsYear','group','stage','rounds','sourceDataset','sourceUrl']:['placements','psuRecords','bitsOffers'].includes(kind)?['id','institute','organization','programme','post','branch','category','year','metric','value','closingScore','median','high','count','round','isOverlappingAggregate','unit','sourceDataset','sourceUrl']:kind==='companies'?['id','name','institute','programme','branch','year','offers','metric','ctcLpa','value','unit','sourceDataset','sourceUrl']:kind==='gateReports'?['id','year','paper','category','appeared','qualified','qualifyingMarks','sourceDataset','sourceUrl']:['id','title','kind','notes','url'];
   download({filename:'gate-'+route+'-filtered.csv',text:atlasCsv(matched(route),columns.map(key=>({key,label:key}))) });state.notice='Exported '+matched(route).length+' filtered source records. Spreadsheet formula prefixes are escaped.';
  }else return false;
  bridge.render();return true;
 }
 return {renderers:Object.fromEntries(Object.keys(ROUTES).map(route=>[route,()=>render(route)])),names:NAMES,descriptions:DESCRIPTIONS,load,handleInput,handleChange,handleSubmit,handleClick,getSnapshot:()=>({filters:{...state.filters},loaded:[...state.loaded],selected:[...state.selected],details:{...state.details},pages:{...state.pages},notice:state.notice}),resetUser(){/* Public filter context contains no private account rows. */}};
}

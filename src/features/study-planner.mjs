import {buildStudyPriorities} from '../domains/study-priorities.mjs';

const E=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const pct=value=>Number(value).toFixed(1)+'%';
export const STUDY_VIEW_KEY='gate-primary-view';
export const LAB_TERMS=Object.freeze([
 ['IRT','Item response theory fits question difficulty to real candidate answers. These data do not contain a calibrated IRT model.'],
 ['RCAI','This acronym is not defined in the supplied question dataset. It is not a verified score here; check a source definition before using it.'],
 ['Ambiguous tags','A question may fit more than one subject or topic. The review filter can exclude these records; the original tags remain in the data.'],
 ['Data dictionary','The field-by-field guide to what each value means, its source and its limits.'],
 ['Bootstrap','Repeatedly resample the annual papers to explore how much a summary can vary.'],
 ['IQR','Interquartile range: the spread of the middle half of the observed values.'],
 ['Confidence interval','A range produced by a statistical method under its assumptions; it is not a guaranteed future exam range.'],
 ['Exact trend test','Compares the observed trend with all permitted rearrangements of the annual observations.']
]);
export function studyEvidenceHref(subject,model){return '#lab?'+new URLSearchParams({subject,from:String(model.years[0]),to:String(model.years.at(-1)),quality:'all',studyEvidence:'1'});}
function trend(row){
 if(row.trendPp===null)return 'Not enough years to compare';
 if(Math.abs(row.trendPp)<1e-9)return 'Steady at '+pct(row.recentShare);
 return (row.trendPp>0?'More':'Less')+' common: '+pct(row.recentShare)+' vs '+pct(row.earlierShare);
}
export function studyPlannerHtml(model){
 if(!model.topSubject)return '<div class="study-empty"><h2>Study priorities are unavailable</h2><p>The question dataset could not provide a valid subject list.</p><a class="button" href="study-priorities.csv" download>Download the priority list</a></div>';
 const top=model.topSubject;
 return '<div class="study-priorities"><section class="study-hero" aria-labelledby="studyInsight"><div><span class="study-kicker">A clear place to start</span><h2 id="studyInsight">Start with '+E(top.subject)+'.</h2><p>It appeared in <strong>'+top.questionCount+' of '+model.totalQuestions+' questions ('+pct(top.share)+')</strong> across '+model.years[0]+'–'+model.years.at(-1)+'.</p><p class="study-hero-note">The three most frequent subjects account for '+pct(model.topThreeShare)+' of these questions. Use this as a starting order, then adjust for what you already know.</p></div><a class="button study-download" href="study-priorities.csv" download>Download priority list (CSV)</a></section>'+
 '<section class="study-list-section" aria-labelledby="studyListTitle"><div class="study-list-heading"><div><h2 id="studyListTitle">What should I study first?</h2><p>Subjects are ordered by how often they appeared. The bar shows each subject’s share of all '+model.totalQuestions+' questions.</p></div><span>'+model.yearCount+' papers · '+model.subjectCount+' subjects</span></div><p class="study-trend-note">Recent years: '+model.recentPeriod.label+'. Earlier years: '+model.earlierPeriod.label+'. Changes compare the average share of questions per paper.</p><ol class="study-priority-list">'+model.rows.map(row=>'<li data-study-subject="'+E(row.subject)+'"><div class="study-row-title"><span class="study-rank" aria-hidden="true">'+row.rank+'</span><div><h3>'+E(row.subject)+'</h3><p>'+row.questionCount+' questions · <strong>'+pct(row.share)+'</strong> of all questions</p></div></div><div class="study-row-evidence"><div class="study-share-bar" aria-hidden="true"><span style="width:'+row.barPercent+'%"></span></div><p class="study-trend '+(row.trendPp>0?'is-up':row.trendPp<0?'is-down':'')+'">'+E(trend(row))+'</p></div><a class="study-evidence-link" data-study-evidence href="'+E(studyEvidenceHref(row.subject,model))+'" aria-label="See the evidence for '+E(row.subject)+'">See the evidence</a></li>').join('')+'</ol></section><p class="study-limits">This order describes past questions, not a prediction or a personal diagnosis. It counts questions, not marks. Your weak areas and the full syllabus still matter. <a href="#study-plan">Build your own dated schedule</a></p></div>';
}
export function createStudyPlannerFeature(bridge){
 let model=null,lastScopeHash=null,pendingTab=null;
 const getModel=()=>model??=buildStudyPriorities(bridge.questions());
 const remember=value=>{try{globalThis.localStorage?.setItem(STUDY_VIEW_KEY,value);}catch{}};
 const params=()=>bridge.params?.()??new URLSearchParams(globalThis.location?.hash?.split('?')[1]||'');
 function modeHtml(route){
  const planner=route==='planner';
  return '<div class="study-mode-bar"><div class="study-mode-tabs" role="tablist" aria-label="Choose your view"><a role="tab" id="studyPlannerTab" data-study-mode="planner" href="#planner" aria-controls="content" aria-selected="'+planner+'" tabindex="'+(planner?'0':'-1')+'">Study Planner</a><a role="tab" id="researchLabTab" data-study-mode="lab" href="#lab" aria-controls="content" aria-selected="'+!planner+'" tabindex="'+(planner?'-1':'0')+'">Research Lab</a></div>'+(!planner?'<a class="study-method-link" href="#evidence">Methodology</a>':'')+'</div>';
 }
 function beforeRender(route){
  if(route==='planner'||route==='lab')remember(route);
  const hash=globalThis.location?.hash||'',p=params();
  if(['lab','questions'].includes(route)&&p.get('studyEvidence')==='1'&&hash!==lastScopeHash){bridge.applyResearchParams?.(p);lastScopeHash=hash;}
 }
 function evidenceHtml(route){
  if(route!=='lab'||params().get('studyEvidence')!=='1')return '';
  const m=getModel(),subject=params().get('subject'),row=m.rows.find(x=>x.subject===subject);
  if(!row)return '';
  return '<aside class="study-evidence-summary" aria-label="Study Planner evidence"><strong>'+E(subject)+': '+row.questionCount+' of '+m.totalQuestions+' questions ('+pct(row.share)+')</strong><p>Same full '+m.years[0]+'–'+m.years.at(-1)+' dataset as the Study Planner. Matching subject and years are applied below; these research controls remain available for further exploration.</p><a href="#questions?'+E(new URLSearchParams({subject,from:String(m.years[0]),to:String(m.years.at(-1)),quality:'all',studyEvidence:'1'}))+'">Inspect the question records</a></aside>';
 }
 function helpHtml(route){
  if(route==='planner')return '';
  let dismissed=false;try{dismissed=globalThis.localStorage?.getItem('gate-lab-help-dismissed')==='true';}catch{}
  return '<details class="study-lab-help" '+(dismissed?'':'open')+'><summary>Quick definitions for the Research Lab</summary><div><p>Hover, focus or tap a term for its meaning. The methodology page has the formulas and limitations.</p><div class="study-term-list">'+LAB_TERMS.map(([name,definition],i)=>'<span class="study-term"><button type="button" data-study-term aria-describedby="studyTerm'+i+'">'+E(name)+'</button><span role="tooltip" id="studyTerm'+i+'">'+E(definition)+'</span></span>').join('')+'</div><button type="button" class="text-link" data-study-dismiss-help>Hide first-use help</button></div></details>';
 }
 function afterShellRender(){
  if(!pendingTab)return;
  globalThis.document?.getElementById(pendingTab==='planner'?'studyPlannerTab':'researchLabTab')?.focus();pendingTab=null;
 }
 function handleClick(event){
  const mode=event.target.closest?.('[data-study-mode]');
  if(mode){event.preventDefault();pendingTab=mode.dataset.studyMode;remember(pendingTab);bridge.navigate(pendingTab);return true;}
  const evidence=event.target.closest?.('[data-study-evidence]');
  if(evidence){lastScopeHash=null;return false;}
  if(event.target.closest?.('[data-study-dismiss-help]')){try{globalThis.localStorage?.setItem('gate-lab-help-dismissed','true');}catch{}const detail=event.target.closest('details');if(detail)detail.open=false;return true;}
  const term=event.target.closest?.('[data-study-term]');if(term){const item=term.closest('.study-term');item?.classList.toggle('is-open');return true;}
  return false;
 }
 function handleKeyDown(event){
  const tab=event.target.closest?.('[data-study-mode]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return false;
  event.preventDefault();pendingTab=event.key==='Home'?'planner':event.key==='End'?'lab':tab.dataset.studyMode==='planner'?'lab':'planner';remember(pendingTab);bridge.navigate(pendingTab);return true;
 }
 return {renderers:{planner:()=>studyPlannerHtml(getModel())},names:{planner:'What should you study first?'},descriptions:{planner:'A practical starting order from past GATE EC questions. No account or filters needed.'},modeHtml,beforeRender,evidenceHtml,helpHtml,afterShellRender,handleClick,handleKeyDown,getModel};
}

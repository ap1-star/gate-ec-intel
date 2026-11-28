import {buildMarksStudyPriorities} from '../domains/study-priorities.mjs';
import {studyHeroSummary,studyTrendText,studyNumber,studyPercent} from '../domains/study-presentation.mjs';
import {studyTopicsHtml} from './study-planner-topics.mjs';
import {applyStudyPreferences,normalizeStudyPreferences,STUDY_STRENGTH_FACTORS} from '../domains/study-personalization.mjs';
import {marksStudyPrioritiesCsv} from '../domains/study-export.mjs';
import {studyMethodologyHtml} from './study-methodology.mjs';

const E=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const pct=studyPercent;
export const STUDY_VIEW_KEY='gate-primary-view';
export const STUDY_PREFERENCES_KEY='gate-study-preferences-v1';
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
function annualHtml(row,model){const marksBased=model.basis==='marks';return '<div class="study-annual" aria-label="Annual '+(marksBased?'marks':'question counts')+' for '+E(row.subject)+'"><span>'+(marksBased?'Marks':'Questions')+' by year</span><dl>'+row.annual.map(item=>'<div><dt>'+item.year+'</dt><dd>'+studyNumber(marksBased?item.marks:item.questionCount)+'</dd></div>').join('')+'</dl></div>';}
function shareHtml(row,model){return (model.basis==='marks'?studyNumber(row.marks)+' marks':row.questionCount+' questions')+' · <strong>'+pct(row.share)+'</strong> of all '+(model.basis==='marks'?'marks':'questions');}
const strengthId=subject=>'studyStrength-'+encodeURIComponent(subject);
function strengthHtml(row){const value=row.userStrength??'Average',id=strengthId(row.subject);return '<label class="study-strength" for="'+E(id)+'">Your strength<select id="'+E(id)+'" data-study-strength="'+E(row.subject)+'" aria-label="Your strength in '+E(row.subject)+'">'+Object.keys(STUDY_STRENGTH_FACTORS).map(strength=>'<option value="'+strength+'"'+(value===strength?' selected':'')+'>'+strength+'</option>').join('')+'</select></label>';}
function orderStatusText(model){const weeks=model.preferences?.weeksAvailable??null;return (model.personalized?'Order adjusted using your core-subject strengths.':'Default order: recorded '+(model.basis==='marks'?'marks':'question')+' share.')+(weeks!==null?' '+weeks+' '+(weeks===1?'week':'weeks')+' saved as planning context.':'');}
function adjustmentsHtml(model,notice){const weeks=model.preferences?.weeksAvailable??null;return '<section class="study-adjustments" aria-labelledby="studyAdjustTitle"><div><h2 id="studyAdjustTitle">Adjust your study order</h2><p>Mark your strength in each subject below. Core-subject choices can change the order; common sections stay alongside.</p></div><div class="study-planning-controls"><label for="studyWeeksAvailable">Weeks until your exam <span>(optional)</span><input id="studyWeeksAvailable" data-study-weeks type="number" min="1" step="1" inputmode="numeric" value="'+(weeks??'')+'" aria-describedby="studyWeeksHint studyWeeksError"></label><button type="button" class="button" id="studyPreferencesReset" data-study-reset>Reset choices</button></div><p id="studyWeeksHint">Weeks are saved as planning context. They do not estimate study effort or change this order.</p><p id="studyWeeksError" class="study-input-error" role="status"></p><p id="studyOrderStatus" class="study-order-status" role="status" aria-live="polite" aria-atomic="true">'+orderStatusText(model)+'</p><p id="studyStorageNotice" class="study-storage-note">'+E(notice)+'</p></section>';}
function secondaryHtml(rows,model,kind){if(!rows.length)return '';const common=kind==='common';return '<section class="study-common-sections" aria-labelledby="'+(common?'studyCommonTitle':'studyOtherTitle')+'"><h2 id="'+(common?'studyCommonTitle':'studyOtherTitle')+'">'+(common?'Common sections':'Other recorded subjects')+'</h2><p>'+(common?'Fixed sections: prepare alongside, not as a first priority. Their allocated marks can still vary by year.':'These subjects are retained separately; they are not classified as core EC subjects.')+'</p><ul class="study-common-list">'+rows.map(row=>'<li data-study-'+kind+'="'+E(row.subject)+'"><h3>'+E(row.subject)+'</h3><p>'+shareHtml(row,model)+'</p>'+strengthHtml(row)+'<p class="study-trend">'+E(studyTrendText(row))+'</p><a class="study-evidence-link" data-study-evidence href="'+E(studyEvidenceHref(row.subject,model))+'" aria-label="See the evidence for '+E(row.subject)+'">See the evidence</a></li>').join('')+'</ul></section>';}
export function studyPlannerHtml(model,{storageNotice=''}={}){
 if(!model.rows.length)return '<div class="study-empty"><h2>Study priorities are unavailable</h2><p>The question dataset could not provide a valid subject list.</p><a class="button" href="study-priorities.csv" download>Download the priority list</a></div>';
 const hero=studyHeroSummary(model),marksBased=model.basis==='marks',unit=marksBased?'marks':'questions';
 return '<div class="study-priorities">'+(model.fallbackNote?'<p class="study-fallback-note" role="status">'+E(model.fallbackNote)+'</p>':'')+'<section class="study-hero" aria-labelledby="studyInsight"><div><span class="study-kicker">A clear place to start</span><h2 id="studyInsight">'+E(hero.title)+'</h2><p><strong>'+E(hero.subjects)+'</strong></p><p>'+E(hero.allocation)+'</p>'+(hero.rising?'<p class="study-hero-note">'+E(hero.rising)+'</p>':'')+'<p class="study-hero-note">'+E(hero.caveat)+'</p></div><a class="button study-download" href="study-priorities.csv" download data-study-download>Download priority list (CSV)</a></section>'+adjustmentsHtml(model,storageNotice)+
 '<section class="study-list-section" aria-labelledby="studyListTitle"><div class="study-list-heading"><div><h2 id="studyListTitle">Core EC study priorities</h2><p>'+(model.personalized?'Your order combines recorded '+unit+' share, recent change and your stated strengths. The bars still show the recorded '+unit+' shares.':'Subjects are ordered by share of the '+studyNumber(marksBased?model.totalMarks:model.totalQuestions)+' recorded '+unit+'.')+' Common sections are kept separate below.</p></div><span>'+model.yearCount+' papers · '+model.totalQuestions+' questions</span></div><p class="study-trend-note">Recent years: '+model.recentPeriod.label+'. Earlier years: '+model.earlierPeriod.label+'. Changes compare '+unit+' shares in percentage points.</p><ol class="study-priority-list">'+model.coreRows.map(row=>'<li data-study-subject="'+E(row.subject)+'"><div class="study-row-title"><span class="study-rank" aria-hidden="true">'+row.rank+'</span><div><h3>'+E(row.subject)+'</h3><p>'+shareHtml(row,model)+'</p>'+strengthHtml(row)+(model.personalized?'<p class="study-priority-score">Study priority score: '+studyNumber(row.priorityScore)+'</p>':'')+'</div></div><div class="study-row-evidence"><div class="study-share-bar" aria-hidden="true"><span style="width:'+row.barPercent+'%"></span></div><p class="study-trend '+(row.trendPp>0?'is-up':row.trendPp<0?'is-down':'')+'">'+E(studyTrendText(row))+'</p></div><a class="study-evidence-link" data-study-evidence href="'+E(studyEvidenceHref(row.subject,model))+'" aria-label="See the evidence for '+E(row.subject)+'">See the evidence</a>'+annualHtml(row,model)+studyTopicsHtml(row,model)+'</li>').join('')+'</ol></section>'+secondaryHtml(model.commonRows,model,'common')+secondaryHtml(model.otherRows,model,'other')+'<p class="study-limits">This order describes recorded '+unit+', not a prediction or a personal diagnosis. Your weak areas and the full syllabus still matter. <a class="study-how-link" href="#evidence">How this is calculated</a> · <a href="#study-plan">Build your own dated schedule</a></p></div>';
}
export function createStudyPlannerFeature(bridge){
 let baseline=null,model=null,lastScopeHash=null,pendingTab=null,pendingControl=null,preferencesLoaded=false,preferenceInput={},storageNotice='';
 function loadPreferences(){if(preferencesLoaded)return;preferencesLoaded=true;let raw;try{const storage=globalThis.localStorage;if(!storage||typeof storage.getItem!=='function')throw Error('Unavailable');raw=storage.getItem(STUDY_PREFERENCES_KEY);}catch{storageNotice='Browser storage is unavailable. Changes work for this visit only.';return;}if(raw)try{preferenceInput=JSON.parse(raw);}catch{preferenceInput={};storageNotice='Saved choices could not be read. Using the default order.';}}
 const getModel=()=>{baseline??=buildMarksStudyPriorities(bridge.questions());loadPreferences();return model??=applyStudyPreferences(baseline,preferenceInput);};
 function savePreferences(reset=false){try{const storage=globalThis.localStorage;if(!storage)throw Error('Unavailable');if(reset)storage.removeItem(STUDY_PREFERENCES_KEY);else storage.setItem(STUDY_PREFERENCES_KEY,JSON.stringify(getModel().preferences));storageNotice='';}catch{storageNotice='Browser storage is unavailable. Changes work for this visit only.';}}
 function updatePreferences(input,focusId,rerender=true){preferenceInput=normalizeStudyPreferences(input,getModel().rows.map(row=>row.subject));model=null;savePreferences();if(rerender){pendingControl=focusId;bridge.render();}else{const status=globalThis.document?.getElementById('studyOrderStatus'),notice=globalThis.document?.getElementById('studyStorageNotice');if(status)status.textContent=orderStatusText(getModel());if(notice)notice.textContent=storageNotice;}}
 const remember=value=>{try{globalThis.localStorage?.setItem(STUDY_VIEW_KEY,value);}catch{}};
 const params=()=>bridge.params?.()??new URLSearchParams(globalThis.location?.hash?.split('?')[1]||'');
 function modeHtml(route){
  const planner=route==='planner';
  return '<div class="study-mode-bar"><div class="study-mode-tabs" role="tablist" aria-label="Choose your view"><a role="tab" id="studyPlannerTab" data-study-mode="planner" href="#planner" aria-controls="content" aria-selected="'+planner+'" tabindex="'+(planner?'0':'-1')+'">Study Planner</a><a role="tab" id="researchLabTab" data-study-mode="lab" href="#lab" aria-controls="content" aria-selected="'+!planner+'" tabindex="'+(planner?'-1':'0')+'">Research Lab</a></div>'+(!planner?'<a class="study-method-link" href="#evidence">Methodology</a>':'')+'</div>';
 }
 function beforeRender(route){
  if(route==='planner'||route==='lab')remember(route);
  if(route==='planner')getModel();
  const hash=globalThis.location?.hash||'',p=params();
  if(['lab','questions'].includes(route)&&p.get('studyEvidence')==='1'&&hash!==lastScopeHash){bridge.applyResearchParams?.(p);lastScopeHash=hash;}
 }
 function evidenceHtml(route){
  if(route!=='lab'||params().get('studyEvidence')!=='1')return '';
  const m=getModel(),subject=params().get('subject'),row=m.rows.find(x=>x.subject===subject);
  if(!row)return '';
  return '<aside class="study-evidence-summary" aria-label="Study Planner evidence"><strong>'+E(subject)+': '+(m.basis==='marks'?studyNumber(row.marks)+' of '+studyNumber(m.totalMarks)+' marks ('+pct(row.share)+')':row.questionCount+' of '+m.totalQuestions+' questions ('+pct(row.share)+')')+'</strong>'+(m.basis==='marks'?'<p>'+row.questionCount+' of '+m.totalQuestions+' question records.</p>':'')+(m.fallbackNote?'<p>'+E(m.fallbackNote)+'</p>':'')+'<p>Same full '+m.years[0]+'–'+m.years.at(-1)+' dataset as the Study Planner. Matching subject and years are applied below; these research controls remain available for further exploration.</p><a href="#questions?'+E(new URLSearchParams({subject,from:String(m.years[0]),to:String(m.years.at(-1)),quality:'all',studyEvidence:'1'}))+'">Inspect the question records</a></aside>';
 }
 function helpHtml(route){
  if(route==='planner')return '';
  let dismissed=false;try{dismissed=globalThis.localStorage?.getItem('gate-lab-help-dismissed')==='true';}catch{}
  return '<details class="study-lab-help" '+(dismissed?'':'open')+'><summary>Quick definitions for the Research Lab</summary><div><p>Hover, focus or tap a term for its meaning. The methodology page has the formulas and limitations.</p><div class="study-term-list">'+LAB_TERMS.map(([name,definition],i)=>'<span class="study-term"><button type="button" data-study-term aria-describedby="studyTerm'+i+'">'+E(name)+'</button><span role="tooltip" id="studyTerm'+i+'">'+E(definition)+'</span></span>').join('')+'</div><button type="button" class="text-link" data-study-dismiss-help>Hide first-use help</button></div></details>';
 }
 function afterShellRender(){
  if(pendingTab){globalThis.document?.getElementById(pendingTab==='planner'?'studyPlannerTab':'researchLabTab')?.focus();pendingTab=null;return;}
  if(pendingControl){globalThis.document?.getElementById(pendingControl)?.focus();pendingControl=null;}
 }
 function handleClick(event){
  if(event.target.closest?.('[data-study-download]')){
   event.preventDefault();
   const file={filename:'gate-ec-study-priorities.csv',text:marksStudyPrioritiesCsv(getModel()),mime:'text/csv;charset=utf-8'};
   if(bridge.download){bridge.download(file);return true;}
   try{const url=URL.createObjectURL(new Blob([file.text],{type:file.mime})),anchor=document.createElement('a');anchor.href=url;anchor.download=file.filename;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
   catch{bridge.toast?.('The CSV could not be prepared. Please try downloading again.');}
   return true;
  }
  if(event.target.closest?.('[data-study-reset]')){getModel();preferenceInput={};model=null;savePreferences(true);pendingControl='studyPreferencesReset';bridge.render();return true;}
  const mode=event.target.closest?.('[data-study-mode]');
  if(mode){event.preventDefault();pendingTab=mode.dataset.studyMode;remember(pendingTab);bridge.navigate(pendingTab);return true;}
  const evidence=event.target.closest?.('[data-study-evidence]');
  if(evidence){lastScopeHash=null;return false;}
  if(event.target.closest?.('[data-study-dismiss-help]')){try{globalThis.localStorage?.setItem('gate-lab-help-dismissed','true');}catch{}const detail=event.target.closest('details');if(detail)detail.open=false;return true;}
  const term=event.target.closest?.('[data-study-term]');if(term){const item=term.closest('.study-term');item?.classList.toggle('is-open');return true;}
  return false;
 }
 function handleChange(event){
  const target=event.target,strength=target.closest?.('[data-study-strength]');
  if(strength){const current=getModel(),subject=strength.dataset.studyStrength;if(!Object.hasOwn(current.preferences.strengths,subject)||!Object.hasOwn(STUDY_STRENGTH_FACTORS,strength.value))return false;updatePreferences({...current.preferences,strengths:{...current.preferences.strengths,[subject]:strength.value}},strengthId(subject));return true;}
  const weeks=target.closest?.('[data-study-weeks]');if(!weeks)return false;
  const raw=String(weeks.value??'').trim(),value=raw===''?null:Number(raw),valid=value===null||Number.isSafeInteger(value)&&value>0;
  const error=valid?'':'Enter a whole number greater than zero, or leave this blank.';weeks.setCustomValidity?.(error);const message=globalThis.document?.getElementById('studyWeeksError');if(message)message.textContent=error;
  if(!valid){weeks.reportValidity?.();return true;}
  // Weeks do not change the order. Update in place so blur cannot remove a CSV/Reset click target.
  updatePreferences({...getModel().preferences,weeksAvailable:value},null,false);return true;
 }
 function handleKeyDown(event){
  const tab=event.target.closest?.('[data-study-mode]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return false;
  event.preventDefault();pendingTab=event.key==='Home'?'planner':event.key==='End'?'lab':tab.dataset.studyMode==='planner'?'lab':'planner';remember(pendingTab);bridge.navigate(pendingTab);return true;
 }
 return {renderers:{planner:()=>studyPlannerHtml(getModel(),{storageNotice})},names:{planner:'What should you study first?'},descriptions:{planner:'Marks, topic patterns and your strengths in one study order. No account needed.'},modeHtml,beforeRender,evidenceHtml,helpHtml,methodologyHtml:()=>studyMethodologyHtml(getModel()),afterShellRender,handleClick,handleChange,handleKeyDown,getModel};
}

import {studyNumber,studyPercent} from '../domains/study-presentation.mjs';
import {mostRepeatedCoreTopics,REPEATED_TOPIC_MIN_YEARS} from '../domains/study-priorities.mjs';
import {preparationQuestionsHref,preparationScheduleHref} from './preparation-workflow.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const countLabel=(count,singular,plural=singular+'s')=>studyNumber(count)+' '+(count===1?singular:plural);
export function studyTopicEvidenceHref(subject,topic,model){
 return '#lab?'+new URLSearchParams({subject,topic:typeof topic==='string'?topic:topic.topic,topicField:typeof topic==='string'?'topic_family':topic.granularity,from:String(model.years[0]),to:String(model.years.at(-1)),quality:'all',studyEvidence:'1'});
}
function topicActionsHtml(subject,topic,model){
 const suffix=' for '+escape(topic.topic)+' in '+escape(subject);
 const scope={subject,topic:topic.topic,topicField:topic.granularity};
 const questionLinks=topic.identifiableQuestionCount>0
  ?'<a class="study-evidence-link" data-study-evidence href="'+escape(studyTopicEvidenceHref(subject,topic,model))+'" aria-label="See questions'+suffix+'">See questions</a><a class="text-link" href="'+escape(preparationQuestionsHref(scope))+'" aria-label="Practice PYQs'+suffix+'">Practice PYQs</a>'
  :'';
 return '<div class="prep-inline-actions">'+questionLinks+'<a class="text-link" href="'+escape(preparationScheduleHref(subject,topic.topic))+'" aria-label="Schedule study'+suffix+'">Schedule study</a></div>';
}

/** Native details also works in the generated no-JavaScript document. */
export function studyTopicsHtml(row,model,{snapshot=false}={}){
 if(!row.topicsAvailable||!row.topics?.length)return '<p class="study-topics-unavailable">Topic data not available yet</p>';
 const marksBased=model.basis==='marks',unit=marksBased?'marks':'questions',recentYears=model.years.slice(-3),period=model.topicRecentPeriod?.label??(recentYears.length>1?recentYears[0]+'–'+recentYears.at(-1):String(recentYears[0]??'unavailable'));
 const missing=row.missingTopicQuestionCount>0?'<p class="study-topic-coverage">Topic data is missing for '+countLabel(row.missingTopicQuestionCount,'question record')+(marksBased&&row.missingTopicMarks!==null?' ('+countLabel(row.missingTopicMarks,'mark')+')':'')+'. Shares still use the full subject total.</p>':'';
 const basisLabel=marksBased?'Marks share':'Question share',sortControl=snapshot?'<p>Both ranks are shown; ordered by '+basisLabel.toLowerCase()+'.</p>':'<label class="study-topic-sort-control">Sort topics<select data-study-topic-sort aria-label="Sort topics in '+escape(row.subject)+'"><option value="marks">'+basisLabel+'</option><option value="years">Years appeared</option></select></label><p data-study-topic-sort-status role="status" aria-live="polite">Ordered by '+basisLabel.toLowerCase()+'.</p>';
 return '<details class="study-topics'+(snapshot?' snapshot-topics':'')+'" data-study-topics="'+escape(row.subject)+'"><summary>All topics in '+escape(row.subject)+'</summary><div><p>All '+countLabel(row.topics.length,'tagged topic')+'. Shares below are of '+escape(row.subject)+' '+unit+', not the whole paper. Repetition counts distinct observed years. Recent frequency covers '+escape(period)+'.</p>'+missing+sortControl+'<dl class="study-topic-list">'+row.topics.map(topic=>'<div data-study-topic="'+escape(topic.topic)+'" data-study-topic-marks-rank="'+topic.marksRank+'" data-study-topic-repeat-rank="'+topic.repeatRank+'"><dt>'+escape(topic.topic)+(topic.granularity!=='topic_family'?'<small> '+escape(topic.granularityLabel)+'</small>':'')+'</dt><dd><span class="study-topic-share">'+countLabel(marksBased?topic.marks:topic.questionCount,marksBased?'mark':'question')+' · '+studyPercent(topic.subjectShare)+' of this subject</span><span>'+basisLabel+' rank #'+topic.marksRank+' · Years-appeared rank #'+topic.repeatRank+'</span><span>Appeared in '+topic.yearsAppeared+' of '+countLabel(topic.totalObservedYears,'observed year')+' ('+studyPercent(topic.yearCoveragePercent)+')</span><span>Recent: '+countLabel(topic.recentQuestionCount,'question')+' in '+topic.recentPaperCount+' of '+countLabel(topic.totalRecentPapers,topic.recentUnit==='papers'?'paper':'observed year')+' ('+studyPercent(topic.recentFrequencyPercent)+')</span>'+(snapshot?'':topicActionsHtml(row.subject,topic,model))+'</dd></div>').join('')+'</dl></div></details>';
}

/** Reorder existing rows only: preserve disclosure state, controls and focus. */
export function handleStudyTopicSort(event){
 const control=event.target.closest?.('[data-study-topic-sort]');
 if(!control||!['marks','years'].includes(control.value))return false;
 const root=control.closest('.study-topics'),list=root?.querySelector('.study-topic-list');if(!list)return false;
 const key=control.value==='years'?'studyTopicRepeatRank':'studyTopicMarksRank';
 for(const node of [...list.children].sort((a,b)=>Number(a.dataset[key])-Number(b.dataset[key])))list.appendChild(node);
 const status=root.querySelector('[data-study-topic-sort-status]');if(status)status.textContent='Ordered by '+(control.value==='years'?'years appeared':control.options?.[0]?.textContent?.toLowerCase()||'recorded share')+'.';
 return true;
}

/** A compact native disclosure, shared by the live and no-JavaScript views. */
export function studyRepeatedTopicsHtml(model,{snapshot=false}={}){
 const topics=mostRepeatedCoreTopics(model),marksBased=model.basis==='marks',unit=marksBased?'marks':'questions',titleId=snapshot?'snapshotRepeatedTitle':'studyRepeatedTitle';
 const content=topics.length?'<details class="study-repeated-topics"><summary>Explore '+countLabel(topics.length,'recurring core topic')+'</summary><ol class="study-repeat-list">'+topics.map(topic=>'<li data-study-repeated-topic="'+escape(topic.topic)+'" data-study-repeated-subject="'+escape(topic.subject)+'"><div><strong>'+escape(topic.topic)+'</strong><span>'+escape(topic.subject)+'</span>'+(topic.granularity!=='topic_family'?'<small>'+escape(topic.granularityLabel)+'</small>':'')+'</div><div><span>'+topic.yearsAppeared+' of '+countLabel(topic.totalObservedYears,'observed year')+' · '+studyPercent(topic.yearCoveragePercent)+'</span><span>'+countLabel(marksBased?topic.marks:topic.questionCount,marksBased?'mark':'question')+' · '+studyPercent(topic.shareOfTotal)+' of all '+unit+'</span></div>'+(!snapshot&&topic.identifiableQuestionCount>0?'<a class="study-evidence-link" data-study-evidence href="'+escape(studyTopicEvidenceHref(topic.subject,topic,model))+'" aria-label="See questions for '+escape(topic.topic)+' in '+escape(topic.subject)+'">See questions</a>':'')+'</li>').join('')+'</ol></details>':'<p class="study-topics-unavailable">No tagged core topic meets the three-year threshold in this collection. Missing topic labels can limit coverage.</p>';
 return '<section class="study-repeated-section" aria-labelledby="'+titleId+'"><h2 id="'+titleId+'">Most repeated concepts</h2><p>Core EC topics recorded in at least '+REPEATED_TOPIC_MIN_YEARS+' distinct observed years, ordered by years appeared, then recorded '+unit+'. Common sections stay separate. Past recurrence does not guarantee the next paper.</p>'+content+'</section>';
}

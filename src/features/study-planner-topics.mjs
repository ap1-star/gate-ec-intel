import {studyNumber,studyPercent} from '../domains/study-presentation.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const countLabel=(count,singular,plural=singular+'s')=>studyNumber(count)+' '+(count===1?singular:plural);
export function studyTopicEvidenceHref(subject,topic,model){
 return '#questions?'+new URLSearchParams({subject,topic:typeof topic==='string'?topic:topic.topic,from:String(model.years[0]),to:String(model.years.at(-1)),quality:'all',studyEvidence:'1'});
}

/** Native details also works in the generated no-JavaScript document. */
export function studyTopicsHtml(row,model,{snapshot=false}={}){
 if(!row.topicsAvailable||!row.topics?.length)return '<p class="study-topics-unavailable">Topic data not available yet</p>';
 const marksBased=model.basis==='marks',unit=marksBased?'marks':'questions',recentYears=model.years.slice(-3),period=model.topicRecentPeriod?.label??(recentYears.length>1?recentYears[0]+'–'+recentYears.at(-1):String(recentYears[0]??'unavailable'));
 const missing=row.missingTopicQuestionCount>0?'<p class="study-topic-coverage">Topic data is missing for '+countLabel(row.missingTopicQuestionCount,'question record')+(marksBased&&row.missingTopicMarks!==null?' ('+countLabel(row.missingTopicMarks,'mark')+')':'')+'. Shares still use the full subject total.</p>':'';
 const basisLabel=marksBased?'Marks share':'Question share',sortControl=snapshot?'<p>Both ranks are shown; ordered by '+basisLabel.toLowerCase()+'.</p>':'<label class="study-topic-sort-control">Sort topics<select data-study-topic-sort aria-label="Sort topics in '+escape(row.subject)+'"><option value="marks">'+basisLabel+'</option><option value="years">Years appeared</option></select></label><p data-study-topic-sort-status role="status" aria-live="polite">Ordered by '+basisLabel.toLowerCase()+'.</p>';
 return '<details class="study-topics'+(snapshot?' snapshot-topics':'')+'" data-study-topics="'+escape(row.subject)+'"><summary>All topics in '+escape(row.subject)+'</summary><div><p>All '+countLabel(row.topics.length,'tagged topic')+'. Shares below are of '+escape(row.subject)+' '+unit+', not the whole paper. Repetition counts distinct observed years. Recent frequency covers '+escape(period)+'.</p>'+missing+sortControl+'<dl class="study-topic-list">'+row.topics.map(topic=>'<div data-study-topic="'+escape(topic.topic)+'" data-study-topic-marks-rank="'+topic.marksRank+'" data-study-topic-repeat-rank="'+topic.repeatRank+'"><dt>'+escape(topic.topic)+(topic.granularity!=='topic_family'?'<small> '+escape(topic.granularityLabel)+'</small>':'')+'</dt><dd><span class="study-topic-share">'+countLabel(marksBased?topic.marks:topic.questionCount,marksBased?'mark':'question')+' · '+studyPercent(topic.subjectShare)+' of this subject</span><span>'+basisLabel+' rank #'+topic.marksRank+' · Years-appeared rank #'+topic.repeatRank+'</span><span>Appeared in '+topic.yearsAppeared+' of '+countLabel(topic.totalObservedYears,'observed year')+' ('+studyPercent(topic.yearCoveragePercent)+')</span><span>Recent: '+countLabel(topic.recentQuestionCount,'question')+' in '+topic.recentPaperCount+' of '+countLabel(topic.totalRecentPapers,topic.recentUnit==='papers'?'paper':'observed year')+' ('+studyPercent(topic.recentFrequencyPercent)+')</span>'+(!snapshot&&topic.granularity==='topic_family'?'<a class="study-evidence-link" data-study-evidence href="'+escape(studyTopicEvidenceHref(row.subject,topic,model))+'" aria-label="Inspect question records for '+escape(topic.topic)+' in '+escape(row.subject)+'">Inspect topic questions</a>':'')+'</dd></div>').join('')+'</dl></div></details>';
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

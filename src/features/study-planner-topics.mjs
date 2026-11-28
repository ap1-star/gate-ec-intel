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
 return '<details class="study-topics'+(snapshot?' snapshot-topics':'')+'" data-study-topics="'+escape(row.subject)+'"><summary>Top topics in '+escape(row.subject)+'</summary><div><p>Up to five topics, ordered by recorded '+unit+'. Shares below are of '+escape(row.subject)+' '+unit+', not the whole paper. Recent frequency covers '+escape(period)+'.</p>'+missing+'<dl class="study-topic-list">'+row.topics.slice(0,5).map(topic=>'<div data-study-topic="'+escape(topic.topic)+'"><dt>'+escape(topic.topic)+'</dt><dd><span class="study-topic-share">'+countLabel(marksBased?topic.marks:topic.questionCount,marksBased?'mark':'question')+' · '+studyPercent(topic.subjectShare)+' of this subject</span><span>Recent: '+countLabel(topic.recentQuestionCount,'question')+' in '+topic.recentPaperCount+' of '+countLabel(topic.totalRecentPapers,topic.recentUnit==='papers'?'paper':'observed year')+' ('+studyPercent(topic.recentFrequencyPercent)+')</span>'+(!snapshot&&topic.granularity==='topic_family'?'<a class="study-evidence-link" data-study-evidence href="'+escape(studyTopicEvidenceHref(row.subject,topic,model))+'" aria-label="Inspect question records for '+escape(topic.topic)+' in '+escape(row.subject)+'">Inspect topic questions</a>':'')+'</dd></div>').join('')+'</dl></div></details>';
}

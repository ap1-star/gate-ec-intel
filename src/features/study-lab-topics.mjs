import {studyNumber,studyPercent} from '../domains/study-presentation.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const wordingFields=['stem','question','text','question_text','questionText','full_text','fullText'];
const sourceNotice=/^Official question \d+ \/ .+\. Read the full wording, equations and visual choices in the linked official paper\.$/;

function hasWording(question){
 return wordingFields.some(field=>typeof question[field]==='string'&&question[field].trim()&&!sourceNotice.test(question[field].trim()));
}

export function labTopicHtml(context,model){
 if(!context)return '';
 const {subject,topic,field,rows,options,scope}=context;
 const href=option=>'#lab?'+new URLSearchParams({...scope,subject,...(option?{topic:option.topic,topicField:option.field}:{})});
 const select='<label for="studyLabTopic">Topic</label><select id="studyLabTopic" data-study-lab-topic><option value="'+escape(href(null))+'">All topics</option>'+options.map(option=>'<option value="'+escape(href(option))+'"'+(option.topic===topic&&option.field===field?' selected':'')+'>'+escape(option.topic)+(option.field==='reviewed_topic'?' (reviewed topic)':'')+'</option>').join('')+'</select>';
 const controls='<div class="study-lab-topic-controls">'+select+(topic?'<a class="button" href="'+escape(href(null))+'">Clear topic</a>':'')+'</div>';
 if(!topic)return controls;
 const identified=rows.filter(question=>typeof question.id==='string'&&question.id.trim());
 const subjectRow=model.rows.find(row=>row.subject===subject);
 const historical=subjectRow?.topics.find(row=>row.topic===topic&&row.granularity===field);
 const marks=rows.reduce((sum,row)=>sum+(row.marks===1||row.marks===2?row.marks:0),0);
 const complete=rows.every(row=>row.marks===1||row.marks===2);
 const coverage=identified.filter(hasWording).length;
 const note=coverage===identified.length?'':coverage===0?'Question wording data is not available here. Open the official paper from a question record.':'Some question wording data is unavailable. Open the official paper for the full wording.';
 const comparison=historical?'<p>Across the full collection: '+(model.marksAvailable?studyNumber(historical.marks)+' marks':historical.questionCount+' questions')+' · '+studyPercent(historical.subjectShare)+' of '+escape(subject)+' '+(model.marksAvailable?'marks':'questions')+' · '+historical.yearsAppeared+' recorded years.</p>':'';
 const records=identified.length?'<ul class="study-lab-records">'+identified.map(question=>'<li><button type="button" class="button" data-question="'+escape(question.id)+'">'+escape(question.id)+'</button><span>'+question.year+' · '+escape(question.type||'Type data unavailable')+' · '+([1,2].includes(question.marks)?question.marks+' mark'+(question.marks===1?'':'s'):'Marks data unavailable')+'</span></li>').join('')+'</ul>':'<p>Question record data is not available in this scope.</p>';
 return '<section class="panel study-lab-topic" aria-labelledby="studyLabTopicHeading"><div class="panel-head"><h2 id="studyLabTopicHeading">'+escape(topic)+'</h2></div><div class="panel-content">'+controls+'<p>'+rows.length+' question records'+(complete?' · '+marks+' allocated marks':' · Marks data unavailable')+' in the active scope.</p>'+comparison+'<details open><summary>Question records</summary>'+(note?'<p>'+note+'</p>':'')+records+'</details></div></section>';
}

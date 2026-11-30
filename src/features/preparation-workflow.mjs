const clean=value=>typeof value==='string'?value.trim():'';
const normalized=value=>clean(value).toLowerCase();
const href=(route,values)=>{
 const params=new URLSearchParams(Object.entries(values).filter(([,value])=>value));
 return '#'+route+(params.size?'?'+params:'');
};

export function preparationScheduleHref(subject,topic){
 return href('study-plan',{subject:clean(subject),topic:clean(topic)});
}

/** Resolve exact public labels before creating a PYQ link from a personal note. */
export function preparationQuestionScope(rows,subject,topic){
 const requested=normalized(subject),label=normalized(topic);
 if(!requested)return null;
 const cohort=(rows||[]).filter(row=>normalized(row.subject)===requested);
 if(!cohort.length)return null;
 const canonicalSubject=cohort[0].subject;
 if(!label)return {subject:canonicalSubject};
 const family=cohort.find(row=>normalized(row.topic_family)===label);
 if(family)return {subject:canonicalSubject,topic:family.topic_family};
 const microtopics=cohort.filter(row=>normalized(row.microtopic)===label);
 if(microtopics.length){
  const families=new Set(microtopics.map(row=>row.topic_family));
  return {subject:canonicalSubject,...(families.size===1&&microtopics[0].topic_family?{topic:microtopics[0].topic_family}:{}),subtopic:microtopics[0].microtopic};
 }
 // The reviewed topic is the same explicit fallback used by the Study Planner.
 const reviewed=cohort.find(row=>!clean(row.topic_family)&&normalized(row.topic)===label);
 if(reviewed)return {subject:canonicalSubject,topic:clean(reviewed.topic),topicField:'reviewed_topic'};
 return {subject:canonicalSubject,unmatchedTopic:true};
}

export function preparationQuestionsHref(scope={}){
 const {subject,topic,subtopic,topicField}=scope||{};
 return href('questions',{prep:'1',subject,topic,subtopic,topicField});
}

export function preparationHandoffHtml(escape,{title,description,links}){
 return '<aside class="prep-handoff" aria-label="'+escape(title)+'"><div><strong>'+escape(title)+'</strong><p>'+escape(description)+'</p></div><div class="prep-handoff-actions">'+links.map(({href,label})=>'<a class="button" href="'+escape(href)+'">'+escape(label)+'</a>').join('')+'</div></aside>';
}

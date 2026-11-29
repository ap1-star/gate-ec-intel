/** Descriptive study priorities from the same canonical question records used by the Lab. */
const percent=(count,total)=>total?count/total*100:0;
const periodLabel=years=>years.length?(years.length===1?String(years[0]):years[0]+'–'+years.at(-1)):'No years';

export function buildStudyPriorities(questions=[]){
 if(!Array.isArray(questions))throw new TypeError('Study priorities require an array of question records.');
 const records=questions.filter(question=>question&&typeof question.subject==='string'&&question.subject.trim()&&question.year!==null&&question.year!==''&&Number.isInteger(Number(question.year))&&Number(question.year)>0);
 const years=[...new Set(records.map(question=>Number(question.year)))].sort((a,b)=>a-b);
 const totals=new Map(years.map(year=>[year,0]));
 const subjects=new Map();
 for(const question of records){
  const year=Number(question.year),subject=question.subject.trim();
  totals.set(year,totals.get(year)+1);
  if(!subjects.has(subject))subjects.set(subject,new Map(years.map(value=>[value,0])));
  const counts=subjects.get(subject);counts.set(year,counts.get(year)+1);
 }
 // Split available years, rather than inventing observations for missing years.
 const middle=Math.floor(years.length/2),earlierYears=years.slice(0,middle),recentYears=years.slice(middle);
 const period=values=>({years:values,yearCount:values.length,questionCount:values.reduce((total,year)=>total+totals.get(year),0),label:periodLabel(values)});
 const earlierPeriod=period(earlierYears),recentPeriod=period(recentYears);
 const rows=[...subjects].map(([subject,counts])=>{
  const annual=years.map(year=>({year,questionCount:counts.get(year),totalQuestions:totals.get(year),share:percent(counts.get(year),totals.get(year))}));
  const questionCount=annual.reduce((total,item)=>total+item.questionCount,0);
  const countIn=values=>values.reduce((total,year)=>total+counts.get(year),0);
  const meanShare=values=>values.length?values.reduce((total,year)=>total+percent(counts.get(year),totals.get(year)),0)/values.length:null;
  const earlierShare=meanShare(earlierYears),recentShare=meanShare(recentYears),share=percent(questionCount,records.length);
  return {subject,questionCount,share,barPercent:share,earlierQuestionCount:countIn(earlierYears),recentQuestionCount:countIn(recentYears),earlierShare,recentShare,trendPp:earlierShare===null||recentShare===null?null:recentShare-earlierShare,annual};
 }).sort((a,b)=>b.questionCount-a.questionCount||a.subject.localeCompare(b.subject,'en')).map((row,index)=>({...row,rank:index+1}));
 const topThreeQuestionCount=rows.slice(0,3).reduce((total,row)=>total+row.questionCount,0);
 return {inputQuestions:questions.length,totalQuestions:records.length,excludedQuestions:questions.length-records.length,years,yearCount:years.length,subjectCount:rows.length,earlierPeriod,recentPeriod,rows,topSubject:rows[0]??null,topThreeQuestionCount,topThreeShare:percent(topThreeQuestionCount,records.length),rankingBasis:'historical_question_count',trendBasis:'difference_of_mean_annual_question_shares'};
}

export function studyPrioritiesCsv(model){
 const cell=value=>{
  if(value===null||value===undefined)return '""';
  let text=String(value);
  if(typeof value==='string'&&/^\s*[=+@-]/.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
 };
 const header=['priority','subject','question_count','total_questions','share_percent','earlier_years','earlier_question_count','earlier_mean_annual_share_percent','recent_years','recent_question_count','recent_mean_annual_share_percent','change_percentage_points'];
 const rows=model.rows.map(row=>[row.rank,row.subject,row.questionCount,model.totalQuestions,row.share,model.earlierPeriod.years.join(';'),row.earlierQuestionCount,row.earlierShare,model.recentPeriod.years.join(';'),row.recentQuestionCount,row.recentShare,row.trendPp]);
 return [header,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}

export const CORE_EC_SUBJECTS=Object.freeze(['Networks','Signals and Systems','Analog Circuits','Digital Circuits','Electronic Devices','Control Systems','Communications','Electromagnetics']);
export const COMMON_SECTIONS=Object.freeze(['General Aptitude','Engineering Mathematics']);
const studyGroup=subject=>CORE_EC_SUBJECTS.includes(subject)?'core':COMMON_SECTIONS.includes(subject)?'common':'other';
const groupNames={core:'Core EC subjects',common:'Common sections',other:'Other subjects'};
const validMark=question=>question.marks===1||question.marks===2;
const sumValues=(rows,key)=>rows.reduce((total,row)=>total+row[key],0);
function topicLabel(question){
 if(typeof question.topic_family==='string'&&question.topic_family.trim())return {topic:question.topic_family.trim(),granularity:'topic_family',granularityLabel:'Topic family'};
 if(typeof question.topic==='string'&&question.topic.trim())return {topic:question.topic.trim(),granularity:'reviewed_topic',granularityLabel:'Reviewed topic; family unavailable'};
 return null;
}
function sourcePaperUrl(question){
 try{const url=new URL(question.source?.url);if(!['https:','http:'].includes(url.protocol))return null;url.hash='';return url.href;}catch{return null;}
}
function subjectTopics(records,{marksAvailable,totalQuestions,totalMarks,observedYears,recentYears,recentRecords,totalRecentPapers,recentUnit,paperKey}){
 const groups=new Map(),missing=[];let familyQuestionCount=0,fallbackQuestionCount=0;
 for(const question of records){
  const label=topicLabel(question);
  if(!label){missing.push(question);continue;}
  if(label.granularity==='topic_family')familyQuestionCount++;else fallbackQuestionCount++;
  // Never silently combine a fallback fine-grained label with a canonical family.
  const key=JSON.stringify([label.granularity,label.topic]);
  if(!groups.has(key))groups.set(key,{...label,records:[]});groups.get(key).records.push(question);
 }
 const knownMarks=rows=>rows.reduce((total,question)=>total+(validMark(question)?question.marks:0),0);
 const subjectMarks=knownMarks(records),recentSubject=records.filter(question=>recentYears.includes(Number(question.year))),recentSubjectMarks=knownMarks(recentSubject),recentTotalMarks=knownMarks(recentRecords);
 const share=(count,marks,totalCount,totalMarks)=>percent(marksAvailable?marks:count,marksAvailable?totalMarks:totalCount);
 const topics=[...groups.values()].map(group=>{
  const recent=group.records.filter(question=>recentYears.includes(Number(question.year))),marks=knownMarks(group.records),recentMarks=knownMarks(recent),recentPaperCount=new Set(recent.map(paperKey)).size;
  // Repetition counts distinct observed years, never questions or paper sets.
  const appearanceYears=[...new Set(group.records.map(question=>Number(question.year)))].sort((a,b)=>a-b),identifiableQuestionCount=group.records.filter(question=>typeof question.id==='string'&&question.id.trim()).length;
  return {topic:group.topic,granularity:group.granularity,granularityLabel:group.granularityLabel,questionCount:group.records.length,identifiableQuestionCount,appearanceYears,yearsAppeared:appearanceYears.length,totalObservedYears:observedYears.length,yearCoveragePercent:percent(appearanceYears.length,observedYears.length),marks:marksAvailable?marks:null,knownMarks:marks,subjectShare:share(group.records.length,marks,records.length,subjectMarks),shareOfTotal:share(group.records.length,marks,totalQuestions,totalMarks),recentQuestionCount:recent.length,recentMarks:marksAvailable?recentMarks:null,recentKnownMarks:recentMarks,recentPaperCount,totalRecentPapers,recentUnit,recentFrequencyPercent:percent(recentPaperCount,totalRecentPapers),recentSubjectShare:recentSubject.length?share(recent.length,recentMarks,recentSubject.length,recentSubjectMarks):null,recentShareOfTotal:share(recent.length,recentMarks,recentRecords.length,recentTotalMarks)};
 }).sort((a,b)=>(marksAvailable?b.marks-a.marks:b.questionCount-a.questionCount)||a.topic.localeCompare(b.topic,'en')||Number(a.granularity!=='topic_family')-Number(b.granularity!=='topic_family')).map((topic,index)=>({...topic,rank:index+1}));
 const repetitionOrder=[...topics].sort((a,b)=>b.yearsAppeared-a.yearsAppeared||(marksAvailable?b.marks-a.marks:b.questionCount-a.questionCount)||a.topic.localeCompare(b.topic,'en')||Number(a.granularity!=='topic_family')-Number(b.granularity!=='topic_family'));
 // Store ranks on the existing topic objects, not a second serialized topic list.
 for(const [index,topic] of repetitionOrder.entries())topic.repeatRank=index+1;
 for(const topic of topics)topic.marksRank=topic.rank;
 const taggedQuestionCount=records.length-missing.length,knownMissingMarks=knownMarks(missing);
 return {topics,topicsAvailable:topics.length>0,topicGranularity:familyQuestionCount&&fallbackQuestionCount?'mixed':familyQuestionCount?'topic_family':fallbackQuestionCount?'reviewed_topic':'unavailable',topicCoveragePercent:percent(taggedQuestionCount,records.length),missingTopicQuestionCount:missing.length,missingTopicMarks:marksAvailable?knownMissingMarks:null,topicCoverage:{familyQuestionCount,fallbackQuestionCount,taggedQuestionCount,missingQuestionCount:missing.length,taggedMarks:marksAvailable?subjectMarks-knownMissingMarks:null,missingMarks:marksAvailable?knownMissingMarks:null,knownTaggedMarks:subjectMarks-knownMissingMarks,knownMissingMarks}};
}

/**
 * Marks-first descriptive planner; no effort or forecast parameters are estimated.
 * A subject's marks share is 100 * allocated subject marks / all allocated marks,
 * including the common sections and marks-to-all allocations in the denominator.
 * A trend is the pooled marks share in the latest three observed years minus the
 * earliest three observed years, in percentage points. At least six distinct years
 * are required so the periods cannot overlap; missing calendar years are not added.
 * If ANY retained question lacks a numeric 1/2 mark value, every ranking/share uses
 * question counts instead. Partial known marks are reported, never mixed into ranks.
 * The previous count model remains exported while existing UI consumers migrate.
 */
export function buildMarksStudyPriorities(questions=[]){
 if(!Array.isArray(questions))throw new TypeError('Study priorities require an array of question records.');
 const records=questions.filter(question=>question&&typeof question.subject==='string'&&question.subject.trim()&&question.year!==null&&question.year!==''&&Number.isInteger(Number(question.year))&&Number(question.year)>0);
 const years=[...new Set(records.map(question=>Number(question.year)))].sort((a,b)=>a-b);
 const validMarksQuestions=records.filter(validMark).length,invalidMarksQuestions=records.length-validMarksQuestions;
 const marksAvailable=records.length>0&&invalidMarksQuestions===0,basis=marksAvailable?'marks':'question_count';
 const totals=new Map(years.map(year=>[year,{questionCount:0,knownMarks:0}])),subjects=new Map();
 for(const question of records){
  const year=Number(question.year),subject=question.subject.trim(),marks=validMark(question)?question.marks:0;
  const total=totals.get(year);total.questionCount++;total.knownMarks+=marks;
  if(!subjects.has(subject))subjects.set(subject,new Map(years.map(value=>[value,{questionCount:0,knownMarks:0}])));
  const row=subjects.get(subject).get(year);row.questionCount++;row.knownMarks+=marks;
 }
 const knownMarks=[...totals.values()].reduce((total,row)=>total+row.knownMarks,0),totalMarks=marksAvailable?knownMarks:null;
 const trendAvailable=years.length>=6,earlierYears=trendAvailable?years.slice(0,3):[],recentYears=trendAvailable?years.slice(-3):[];
 const period=values=>{
  const observations=values.map(year=>totals.get(year)),questionCount=sumValues(observations,'questionCount'),knownMarks=sumValues(observations,'knownMarks');
  return {years:values,yearCount:values.length,questionCount,knownMarks,marks:marksAvailable?knownMarks:null,label:values.length?periodLabel(values):'Not enough years'};
 };
 const earlierPeriod=period(earlierYears),recentPeriod=period(recentYears);
 // Topic frequency uses up to the latest three observed years even when there are
 // too few years for a non-overlapping trend. A paper is year + source PDF URL.
 // If any source identity is missing, use observed years globally, explicitly,
 // rather than mixing inferred year identities with known PDFs and double-counting.
 const topicRecentYears=years.slice(-3),sourceUrls=new Map(records.map(question=>[question,sourcePaperUrl(question)])),paperIdentityAvailable=records.length>0&&[...sourceUrls.values()].every(Boolean);
 const recentUnit=paperIdentityAvailable?'papers':'observed_years',paperKey=question=>paperIdentityAvailable?Number(question.year)+'|'+sourceUrls.get(question):String(Number(question.year));
 const recentRecords=records.filter(question=>topicRecentYears.includes(Number(question.year))),totalRecentPapers=new Set(recentRecords.map(paperKey)).size;
 const topicRecentPeriod={years:topicRecentYears,label:periodLabel(topicRecentYears),totalRecentPapers,recentUnit,paperCountBasis:paperIdentityAvailable?'distinct_year_and_source_pdf':'distinct_observed_years',frequencyNote:paperIdentityAvailable?null:'Paper source identities are incomplete; recent frequency counts observed years instead of papers.'};
 const shareFor=(questionCount,marks,totalQuestionCount,totalMarks)=>percent(marksAvailable?marks:questionCount,marksAvailable?totalMarks:totalQuestionCount);
 const rows=[...subjects].map(([subject,observations])=>{
  const annual=years.map(year=>{
   const row=observations.get(year),total=totals.get(year),questionShare=percent(row.questionCount,total.questionCount),marksShare=marksAvailable?percent(row.knownMarks,total.knownMarks):null;
   return {year,questionCount:row.questionCount,totalQuestions:total.questionCount,marks:marksAvailable?row.knownMarks:null,knownMarks:row.knownMarks,totalMarks:marksAvailable?total.knownMarks:null,marksShare,questionShare,share:marksAvailable?marksShare:questionShare};
  });
  const questionCount=sumValues(annual,'questionCount'),knownMarks=sumValues(annual,'knownMarks');
  const inPeriod=values=>{const rows=values.map(year=>observations.get(year));return {questionCount:sumValues(rows,'questionCount'),knownMarks:sumValues(rows,'knownMarks')};};
  const earlier=inPeriod(earlierYears),recent=inPeriod(recentYears);
  const earlierShare=trendAvailable?shareFor(earlier.questionCount,earlier.knownMarks,earlierPeriod.questionCount,earlierPeriod.knownMarks):null;
  const recentShare=trendAvailable?shareFor(recent.questionCount,recent.knownMarks,recentPeriod.questionCount,recentPeriod.knownMarks):null;
  const groupKey=studyGroup(subject),marksShare=marksAvailable?percent(knownMarks,totalMarks):null,questionShare=percent(questionCount,records.length),share=marksAvailable?marksShare:questionShare;
  const topics=subjectTopics(records.filter(question=>question.subject.trim()===subject),{marksAvailable,totalQuestions:records.length,totalMarks,observedYears:years,recentYears:topicRecentYears,recentRecords,totalRecentPapers,recentUnit,paperKey});
  return {subject,groupKey,group:groupNames[groupKey],rank:null,questionCount,marks:marksAvailable?knownMarks:null,knownMarks,marksShare,questionShare,share,barPercent:share,earlierQuestionCount:trendAvailable?earlier.questionCount:null,recentQuestionCount:trendAvailable?recent.questionCount:null,earlierMarks:marksAvailable&&trendAvailable?earlier.knownMarks:null,recentMarks:marksAvailable&&trendAvailable?recent.knownMarks:null,earlierShare,recentShare,trendPp:trendAvailable?recentShare-earlierShare:null,annual,...topics};
 });
 const sortedGroup=groupKey=>rows.filter(row=>row.groupKey===groupKey).sort((a,b)=>b.share-a.share||a.subject.localeCompare(b.subject,'en')).map((row,index)=>({...row,rank:groupKey==='core'?index+1:null}));
 const coreRows=sortedGroup('core'),commonRows=sortedGroup('common'),otherRows=sortedGroup('other'),orderedRows=[...coreRows,...commonRows,...otherRows],topCoreSubjects=coreRows.slice(0,3);
 const topThreeCoreQuestionCount=sumValues(topCoreSubjects,'questionCount'),topThreeCoreKnownMarks=sumValues(topCoreSubjects,'knownMarks');
 const rising=coreRows.filter(row=>row.trendPp!==null&&row.trendPp>1e-9).sort((a,b)=>b.trendPp-a.trendPp||a.subject.localeCompare(b.subject,'en'));
 const biggestRisingSubjects=rising.length?rising.filter(row=>Math.abs(row.trendPp-rising[0].trendPp)<1e-9).sort((a,b)=>a.subject.localeCompare(b.subject,'en')):[];
 const fallbackNote=marksAvailable?null:records.length?'Marks data unavailable for '+invalidMarksQuestions+' of '+records.length+' questions. Priorities and trends use question counts for the entire collection; partial known marks are not used to rank subjects.':'No usable question records are available.';
 return {inputQuestions:questions.length,totalQuestions:records.length,excludedQuestions:questions.length-records.length,totalMarks,knownMarks,validMarksQuestions,invalidMarksQuestions,marksCoveragePercent:percent(validMarksQuestions,records.length),marksAvailable,basis,fallbackNote,years,yearCount:years.length,subjectCount:orderedRows.length,earlierPeriod,recentPeriod,topicRecentPeriod,trendAvailable,trendUnavailableReason:trendAvailable?null:'At least six distinct years are needed for two separate three-year comparisons.',rows:orderedRows,coreRows,commonRows,otherRows,topSubject:coreRows[0]??null,topCoreSubjects,topThreeCoreQuestionCount,topThreeCoreMarks:marksAvailable?topThreeCoreKnownMarks:null,topThreeCoreShare:shareFor(topThreeCoreQuestionCount,topThreeCoreKnownMarks,records.length,knownMarks),biggestRisingSubject:biggestRisingSubjects[0]??null,biggestRisingSubjects,rankingBasis:marksAvailable?'historical_marks_share':'historical_question_count',trendBasis:marksAvailable?'latest_three_years_minus_earliest_three_years_marks_share':'latest_three_years_minus_earliest_three_years_question_share'};
}

export const REPEATED_TOPIC_MIN_YEARS=3;
/** Derived on demand; no duplicate question or topic collection is persisted. */
export function mostRepeatedCoreTopics(model){
 const marksBased=model.basis==='marks';
 return model.coreRows.flatMap(row=>row.topics.filter(topic=>topic.yearsAppeared>=REPEATED_TOPIC_MIN_YEARS).map(topic=>({subject:row.subject,topic:topic.topic,granularity:topic.granularity,granularityLabel:topic.granularityLabel,marks:topic.marks,questionCount:topic.questionCount,subjectShare:topic.subjectShare,shareOfTotal:topic.shareOfTotal,appearanceYears:topic.appearanceYears,yearsAppeared:topic.yearsAppeared,totalObservedYears:topic.totalObservedYears,yearCoveragePercent:topic.yearCoveragePercent,identifiableQuestionCount:topic.identifiableQuestionCount})))
  .sort((a,b)=>b.yearsAppeared-a.yearsAppeared||(marksBased?b.marks-a.marks:b.questionCount-a.questionCount)||a.subject.localeCompare(b.subject,'en')||a.topic.localeCompare(b.topic,'en')||Number(a.granularity!=='topic_family')-Number(b.granularity!=='topic_family')).map((topic,index)=>({...topic,rank:index+1}));
}

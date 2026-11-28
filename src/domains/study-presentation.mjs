/** Shared plain-language copy for the interactive and no-JavaScript study views. */
export const studyNumber=value=>Number(value).toLocaleString('en',{maximumFractionDigits:1});
export const studyPercent=value=>studyNumber(value)+'%';
export const STUDY_COMMON_NOTE='Fixed sections: prepare alongside the core subjects.';
const names=values=>values.length<2?values.join(''):values.length===2?values.join(' and '):values.slice(0,-1).join(', ')+' and '+values.at(-1);

export function studyHeroSummary(model){
 const picks=(model.coreRows??[]).slice(0,3),marksBased=model.basis==='marks',unit=marksBased?'marks':'questions';
 if(!picks.length)return {title:'No core study priorities are available.',subjects:'',allocation:'The question collection has no usable core-subject records.',rising:'',caveat:'Future papers can differ.'};
 // Sum the displayed first three rows, so later personalization cannot leave a stale hero.
 const share=picks.reduce((total,row)=>total+row.share,0),amount=picks.reduce((total,row)=>total+(marksBased?row.marks:row.questionCount),0),total=marksBased?model.totalMarks:model.totalQuestions;
 const rising=model.biggestRisingSubjects??[],rise=rising[0]?.trendPp;
 return {title:(model.personalized?'Your first ':'The top ')+picks.length+' core subjects carry '+studyPercent(share)+' of '+unit+'.',subjects:names(picks.map(row=>row.subject)),allocation:studyNumber(amount)+' of '+studyNumber(total)+' recorded '+unit+' across '+model.years[0]+'–'+model.years.at(-1)+'.',rising:rising.length?names(rising.map(row=>row.subject))+(rising.length===1?' shows':' show')+' the biggest rise: +'+studyNumber(rise)+' percentage points'+(rising.length>1?' each':'')+'.':'',caveat:'Future papers can differ.'};
}

export function studyTrendText(row){
 if(row.trendPp===null||!Number.isFinite(row.trendPp))return 'Trend unavailable: not enough years to compare';
 const flat=Math.abs(row.trendPp)<1e-9,value=flat?0:row.trendPp;
 return (flat?'→ ':value>0?'↑ +':'↓ ')+studyNumber(value)+' percentage points ('+studyPercent(row.recentShare)+' vs '+studyPercent(row.earlierShare)+')';
}

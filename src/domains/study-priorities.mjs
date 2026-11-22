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

import {studyPercent} from '../domains/study-presentation.mjs';

export function annualShareMaximum(model){
 return Math.max(1,...model.coreRows.flatMap(row=>row.annual.map(item=>item.share)));
}

/** Every subject uses the same zero-based scale. X positions retain calendar gaps. */
export function studySparklineHtml(row,model,maximum){
 const observations=row.annual.filter(item=>Number.isFinite(item.share));
 if(observations.length<2)return '<p class="study-sparkline-note">Annual trend data not available yet.</p>';
 const first=observations[0].year,last=observations.at(-1).year;
 const points=observations.map(({year,share})=>{
  const x=4+152*(year-first)/(last-first);
  const y=30-26*share/maximum;
  return x.toFixed(2)+','+y.toFixed(2);
 }).join(' ');
 const label=(model.marksAvailable?'Annual marks share':'Annual question share')+
  '. '+observations.map(({year,share})=>year+' '+studyPercent(share)).join('. ')+'.';
 return '<figure class="study-sparkline"><svg viewBox="0 0 160 34" width="160" height="34" role="img" aria-label="'+label+'"><line x1="4" x2="156" y1="30" y2="30"/><polyline points="'+points+'"/></svg><figcaption>'+first+'–'+last+' '+(model.marksAvailable?'marks share':'question share')+'</figcaption></figure>';
}

/** Chosen planning weights, not fitted effort, difficulty or exam forecasts. */
export const STUDY_STRENGTH_FACTORS=Object.freeze({Strong:0.7,Average:1,Weak:1.3});
export const STUDY_TREND_FACTOR_LIMITS=Object.freeze({min:0.8,max:1.2});

export function normalizeStudyPreferences(input,subjects=[]){
 const value=input&&typeof input==='object'&&!Array.isArray(input)?input:{};
 const supplied=value.strengths&&typeof value.strengths==='object'&&!Array.isArray(value.strengths)?value.strengths:{};
 const strengths=Object.fromEntries(subjects.map(subject=>{const selected=supplied[subject];return [subject,typeof selected==='string'&&Object.hasOwn(STUDY_STRENGTH_FACTORS,selected)?selected:'Average'];}));
 const weeks=typeof value.weeksAvailable==='number'?value.weeksAvailable:null;
 return {strengths,weeksAvailable:Number.isSafeInteger(weeks)&&weeks>0?weeks:null};
}

/**
 * Default order is strictly historical marks share (whole-corpus counts on fallback).
 * A non-Average CORE strength activates personalization. Common-section choices and
 * weeks alone never reorder core subjects. Active priority = share * trend * weakness.
 * trend = clamp(1 + trend percentage-point change / 100, 0.8, 1.2); unknown trend = 1.
 * Weak/Average/Strong = 1.3/1/0.7. Weeks are saved context only: no effort is inferred.
 * Shares, allocations, topic data and trend observations are never modified.
 */
export function applyStudyPreferences(model,input={}){
 const preferences=normalizeStudyPreferences(input,model.rows.map(row=>row.subject));
 const personalized=model.coreRows.some(row=>preferences.strengths[row.subject]!=='Average');
 const decorate=row=>{
  const userStrength=preferences.strengths[row.subject],weaknessFactor=STUDY_STRENGTH_FACTORS[userStrength];
  const trendFactor=personalized&&Number.isFinite(row.trendPp)?Math.max(STUDY_TREND_FACTOR_LIMITS.min,Math.min(STUDY_TREND_FACTOR_LIMITS.max,1+row.trendPp/100)):1;
  return {...row,baseRank:row.baseRank??row.rank,userStrength,weaknessFactor,trendFactor,priorityScore:row.groupKey==='core'?row.share*(personalized?weaknessFactor*trendFactor:1):null,suggestedOrder:null};
 };
 const coreRows=model.coreRows.map(decorate).sort((a,b)=>b.priorityScore-a.priorityScore||b.share-a.share||a.subject.localeCompare(b.subject,'en')).map((row,index)=>({...row,rank:index+1,suggestedOrder:index+1}));
 const commonRows=model.commonRows.map(decorate),otherRows=model.otherRows.map(decorate),topCoreSubjects=coreRows.slice(0,3);
 return {...model,preferences,personalized,coreRows,commonRows,otherRows,rows:[...coreRows,...commonRows,...otherRows],topSubject:coreRows[0]??null,topCoreSubjects,topThreeCoreShare:topCoreSubjects.reduce((sum,row)=>sum+row.share,0),topThreeCoreMarks:model.marksAvailable?topCoreSubjects.reduce((sum,row)=>sum+row.marks,0):null,topThreeCoreQuestionCount:topCoreSubjects.reduce((sum,row)=>sum+row.questionCount,0)};
}

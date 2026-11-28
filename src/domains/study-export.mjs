/**
 * Export the same subject rows shown by the Planner, in their displayed order.
 * Shares and changes retain full numeric precision; shares use the 0–100 scale.
 * ranking_basis identifies allocated marks or the explicit whole-count fallback.
 * On fallback, marks/marks_share stay blank. A count-based priority score is the
 * documented planning heuristic, never an estimate of the missing marks.
 * Common/other sections retain observations but have no rank, score or order.
 */
import {applyStudyPreferences} from './study-personalization.mjs';

export const STUDY_PRIORITY_CSV_COLUMNS=Object.freeze(['rank','subject','group','marks','marks_share','trend_pp_change','user_strength','priority_score','suggested_order','ranking_basis','question_count','question_share']);
const finite=value=>typeof value==='number'&&Number.isFinite(value)?value:null;
function cell(value){
 if(value===null||value===undefined)return '""';
 let text=String(value);
 // Neutralize formula-leading text without altering numeric negative trends.
 if(typeof value==='string'&&/^\s*[=+@-]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
export function marksStudyPrioritiesCsv(model){
 if(!model||!['coreRows','commonRows','otherRows'].every(key=>Array.isArray(model[key])))throw new TypeError('The study CSV requires a study-priority model.');
 const current=model.preferences?model:applyStudyPreferences(model,{});
 const rows=[...current.coreRows,...current.commonRows,...current.otherRows].map(row=>{
  const core=row.groupKey==='core',marksBased=current.basis==='marks';
  return [core?finite(row.rank):null,row.subject,row.group,marksBased?finite(row.marks):null,marksBased?finite(row.marksShare):null,finite(row.trendPp),row.userStrength,core?finite(row.priorityScore):null,core?finite(row.suggestedOrder):null,current.rankingBasis,finite(row.questionCount),finite(row.questionShare)];
 });
 return [STUDY_PRIORITY_CSV_COLUMNS,...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}

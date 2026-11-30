import test from 'node:test';
import assert from 'node:assert/strict';
import {createResearchHost} from '../scripts/research-render-fixture.mjs';
import {buildMarksStudyPriorities} from '../src/domains/study-priorities.mjs';
import {studyMethodologyHtml} from '../src/features/study-methodology.mjs';
import {STUDY_STRENGTH_FACTORS} from '../src/domains/study-personalization.mjs';

test('plain methodology derives coverage and explains chosen rules without claiming calibration',()=>{
 const host=createResearchHost(),model=buildMarksStudyPriorities(host.run('R.questions')),html=studyMethodologyHtml(model);
 for(const value of [model.totalQuestions,model.totalMarks,model.recentPeriod.label,model.earlierPeriod.label])assert(html.includes(String(value)));
 for(const [name,value]of Object.entries(STUDY_STRENGTH_FACTORS)){assert(html.includes(name));assert(html.includes('× '+value.toFixed(1)));}
 for(const phrase of ['subject marks ÷ all marks × 100','priority score = share × trend factor × strength factor','0.8–1.2','marks-to-all','one appearance per distinct year','Future papers can differ','Paper and set IDs are unavailable','full precision'])assert(html.includes(phrase),phrase);
 const fallback=studyMethodologyHtml(buildMarksStudyPriorities([{subject:'Networks',year:2026}]));assert(fallback.includes('Marks data unavailable'));assert(!fallback.includes('Every retained record currently has a numeric'));
});

test('Planner and Lab link to methodology and every original evidence export remains in its page',()=>{
 const host=createResearchHost(),planner=host.render('planner');host.render('lab');const labModes=host.element('#audienceModes').innerHTML,methods=host.render('evidence');
 assert(planner.includes('How this is calculated'));assert(labModes.includes('Methodology'));assert(methods.includes('id="studyMethodology"'));assert(methods.includes('How this is calculated'));
 for(const file of ['question-audit.csv','question-audit.json','statistics.json'])assert(methods.includes('href="'+file+'"'),file);
 assert(methods.includes('Item Response Theory')||methods.includes('item response')||methods.includes('IRT'));
});

test('no-JavaScript methodology uses a native disclosure and retains the actual CSV source link',()=>{
 const model=buildMarksStudyPriorities(createResearchHost().run('R.questions')),html=studyMethodologyHtml(model,{snapshot:true});
 assert.match(html,/^<details class="study-static-methodology"><summary>How this is calculated<\/summary>/);assert(html.includes('href="question-audit.csv" download'));assert(!html.includes('<script'));
});

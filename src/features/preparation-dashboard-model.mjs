import {summarizeMockAttempts} from './personal.mjs';
import {preparationQuestionScope} from './preparation-workflow.mjs';

const action=(route,label,params={})=>({route,label,params});
const countOrNull=value=>Number.isInteger(value)&&value>=0?value:null;
const scopeKey=(subject,topic)=>JSON.stringify([subject,topic]);

function practiceAction(questions,subject,topic){
 const scope=preparationQuestionScope(questions,subject,topic);
 if(!scope)return action('mocks','Review mock notes');
 const {unmatchedTopic,...params}=scope;
 return action('questions',topic&&!unmatchedTopic?'Practice this topic':'Practice '+scope.subject,{prep:'1',...params});
}

function revisionFromMocks(summary,questions){
 const attemptsByTopic=new Map();
 for(const attempt of summary.attempts){
  const topics=new Set(attempt.topicNotes.filter(note=>Number.isInteger(note.errors)&&note.errors>0).map(note=>scopeKey(note.subject,note.topic)));
  for(const key of topics)attemptsByTopic.set(key,(attemptsByTopic.get(key)||0)+1);
 }
 return summary.recordedErrors.map(({subject,topic,errors})=>({subject,topic,errors,attemptCount:attemptsByTopic.get(scopeKey(subject,topic)),action:practiceAction(questions,subject,topic)}))
  .sort((a,b)=>b.errors-a.errors||b.attemptCount-a.attemptCount||a.subject.localeCompare(b.subject,'en')||a.topic.localeCompare(b.topic,'en'))
  .slice(0,4);
}

function nextStep({targets,upcomingTasks,asOfDate,overdueTaskCount,mockPerformance,revisionPriorities}){
 const task=upcomingTasks[0],revision=revisionPriorities[0];
 const schedule=action('study-plan','Open Study Schedule');
 const taskStep=()=>({title:'Continue your Study Schedule',detail:task.subject+' · '+task.topic+' is your next saved assignment.',action:schedule});
 if(task&&task.date===asOfDate)return taskStep();
 if(revision)return {title:'Review '+revision.topic,detail:revision.errors+' recorded '+(revision.errors===1?'error':'errors')+' from your recent mock notes.',action:revision.action};
 if(overdueTaskCount>0)return {title:'Review your pending assignments',detail:overdueTaskCount+' open '+(overdueTaskCount===1?'assignment is':'assignments are')+' past the scheduled date.',action:schedule};
 if(task)return taskStep();
 if(targets.marks===null||targets.rank===null)return {title:'Set your preparation targets',detail:'Add a target mark out of 100 and a target All India Rank to define your goals.',action:action('profile','Set targets')};
 if(mockPerformance.attemptCount===0)return {title:'Record your first mock',detail:'Save a result you achieved to see your baseline and review actual mistakes.',action:action('mocks','Record a mock')};
 return {title:'Choose a topic to practice next',detail:'Use the Study Planner to turn historical marks and topic recurrence into your next assignment.',action:action('planner','Open Study Planner')};
}

/** Summaries use account records only; historical topic-family coverage is not whole-syllabus mastery. */
export function buildPreparationDashboard({session,dashboard,questions=[]}={}){
 const targets={marks:null,rank:null},mockPerformance={attemptCount:null,latest:null,mean:null,change:null,recentAttemptCount:null};
 const empty={targets,syllabusProgress:null,upcomingTasks:[],asOfDate:null,overdueTaskCount:null,mockPerformance,revisionPriorities:[],recommendation:null};
 if(session?.status==='loading')return {mode:'loading',...empty};
 if(session?.status!=='authenticated')return {mode:'guest',...empty,recommendation:{title:'Choose what to study first',detail:'Start with the Study Planner, then practice questions from the topics you choose.',action:action('planner','Open Study Planner')}};
 if(!dashboard)return {mode:'authenticated',...empty};

 const {profile,counts,preparation,mocks}=dashboard;
 if(Number.isFinite(profile?.targetMarks)&&profile.targetMarks>=0&&profile.targetMarks<=100)targets.marks=profile.targetMarks;
 if(Number.isInteger(profile?.targetRank)&&profile.targetRank>0)targets.rank=profile.targetRank;
 const upcomingTasks=Array.isArray(preparation?.upcomingTasks)?preparation.upcomingTasks:[],asOfDate=preparation?.asOfDate??null;
 const overdueTaskCount=countOrNull(preparation?.overdueTaskCount);
 const coverage=preparation?.syllabusProgress;
 const syllabusProgress=coverage?.basis==='historical_topic_families'&&countOrNull(coverage.completedTopics)!==null&&Number.isInteger(coverage.totalTopics)&&coverage.totalTopics>0&&coverage.completedTopics<=coverage.totalTopics?coverage:null;
 let revisionPriorities=[];
 mockPerformance.attemptCount=countOrNull(counts?.mocks);
 if(Array.isArray(mocks)){
  const actualAttempts=mocks.filter(Boolean).map(row=>({...row,topicNotes:Array.isArray(row.topicNotes)?row.topicNotes.filter(note=>note?.subject&&note?.topic):[]}));
  const summary=summarizeMockAttempts(actualAttempts);
  Object.assign(mockPerformance,{latest:summary.latest,mean:summary.mean,change:summary.change,recentAttemptCount:summary.n});
  revisionPriorities=revisionFromMocks(summary,questions);
 }
 const model={mode:'authenticated',targets,syllabusProgress,upcomingTasks,asOfDate,overdueTaskCount,mockPerformance,revisionPriorities};
 return {...model,recommendation:nextStep(model)};
}

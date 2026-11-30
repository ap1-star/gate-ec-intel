import assert from 'node:assert/strict';
import test from 'node:test';
import {buildPreparationDashboard} from '../src/features/preparation-dashboard-model.mjs';
import {backendFixture} from './backend-fixture.mjs';

const authenticated={status:'authenticated'};
const subject='Networks',topic='Two-Port Networks';
const questions=[{subject,topic_family:topic,microtopic:'Y parameters'}];

test('guest and unavailable dashboard data never produce personal progress',()=>{
 const guest=buildPreparationDashboard({session:{status:'anonymous'},dashboard:{profile:{targetMarks:95,targetRank:12},counts:{mocks:4}},questions});
 assert.equal(guest.mode,'guest');
 assert.deepEqual(guest.targets,{marks:null,rank:null});
 assert.equal(guest.mockPerformance.attemptCount,null);
 assert.equal(guest.syllabusProgress,null);
 assert.deepEqual(guest.revisionPriorities,[]);
 assert.equal(guest.recommendation.action.route,'planner');
 const unavailable=buildPreparationDashboard({session:authenticated});
 assert.equal(unavailable.syllabusProgress,null);
 assert.equal(unavailable.mockPerformance.recentAttemptCount,null);
 assert.equal(unavailable.recommendation,null);
});

test('recorded mock evidence drives revision priorities and matching question links',()=>{
 const attempt=(title,takenAt,score,errors)=>({title,takenAt,score,total:50,topicNotes:[{subject,topic,errors}]});
 const old=attempt('First mock','2026-11-10T12:00:00Z',25,2),recent=attempt('Latest mock','2026-11-28T12:00:00Z',35,3);
 recent.topicNotes.push({subject,topic,errors:1});
 const dashboard={profile:{targetMarks:72,targetRank:1000},counts:{mocks:10},mocks:[recent,old]};
 const model=buildPreparationDashboard({session:authenticated,dashboard,questions});
 assert.deepEqual(model.targets,{marks:72,rank:1000});
 assert.equal(model.mockPerformance.latest.percentage,70);
 assert.equal(model.mockPerformance.mean,60);
 assert.equal(model.mockPerformance.change,20);
 assert.equal(model.mockPerformance.attemptCount,10);
 assert.equal(model.mockPerformance.recentAttemptCount,2);
 assert.deepEqual(model.revisionPriorities,[{subject,topic,errors:6,attemptCount:2,action:{route:'questions',label:'Practice this topic',params:{prep:'1',subject,topic}}}]);
 assert.equal(model.recommendation.action.route,'questions');
 const noNotes=buildPreparationDashboard({session:authenticated,dashboard:{mocks:[]},questions});
 assert.deepEqual(noNotes.revisionPriorities,[]);
});

test('profile goals are nullable, independently editable, and account-owned',async()=>{
 const fixture=await backendFixture();
 try{
  const candidate=fixture.client(),other=fixture.client();
  await candidate.register('goal-candidate');await other.register('other-candidate');
  const read=async(client)=>(await client.request('/api/profile')).data;
  const save=(body)=>candidate.request('/api/profile',{method:'PATCH',body});
  assert.equal((await read(candidate)).targetMarks,null);
  assert.equal((await read(candidate)).targetRank,null);
  for(const body of [{targetMarks:'72'},{targetMarks:101},{targetRank:0},{targetRank:2.5}])assert.equal((await save(body)).status,400);
  assert.equal((await save({targetMarks:72.5,targetRank:1600})).status,200);
  const patched=(await save({dailyMinutes:80})).data;
  assert.equal(patched.targetMarks,72.5);assert.equal(patched.targetRank,1600);
  assert.equal((await read(other)).targetRank,null);
  const dashboard=(await candidate.request('/api/dashboard')).data;
  assert.equal(dashboard.profile.targetMarks,72.5);assert.equal(dashboard.profile.targetRank,1600);
  const nulled=(await save({targetMarks:null,targetRank:75})).data;
  assert.equal(nulled.targetMarks,null);assert.equal(nulled.targetRank,75);
  assert.equal((await save({targetMarks:0})).data.targetMarks,0);
 }finally{fixture.close();}
});

test('preparation coverage deduplicates completed catalogue topics and upcoming dates ignore uncapped overdue work',async()=>{
 const fixture=await backendFixture();
 try{
  const candidate=fixture.client(),other=fixture.client();
  await candidate.register('preparation-candidate');await other.register('preparation-other');
  const [firstTopic,secondTopic]=fixture.catalogue.topicsBySubject[subject];
  const tasks=[...Array.from({length:11},(_,index)=>({date:'2026-11-'+String(index+1).padStart(2,'0'),subject,topic:firstTopic,minutes:30})),{date:'2026-11-14',subject,topic:secondTopic,minutes:30},{date:'2026-11-15',subject,topic:firstTopic,minutes:30},{date:'2026-11-16',subject,topic:secondTopic,minutes:30}];
  const plan=await candidate.request('/api/planner',{method:'POST',body:{title:'Study assignments',mode:'daily',startDate:tasks[0].date,endDate:tasks.at(-1).date,dailyMinutes:30,tasks}});
  assert.equal(plan.status,201,JSON.stringify(plan.json));
  for(const index of [0,1,11])assert.equal((await candidate.request('/api/planner/'+plan.data.tasks[index].id,{method:'PATCH',body:{completed:true}})).status,200);
  assert.equal((await candidate.request('/api/dashboard?date=2026-02-30')).status,400);
  const {data}=await candidate.request('/api/dashboard?date=2026-11-15');
  const totalTopics=Object.values(fixture.catalogue.topicsBySubject).flat().length;
  assert.equal(data.tasks.length,8,'legacy task slice preserved');
  assert.equal(data.counts.completedTasks,3);
  assert.deepEqual(data.preparation,{asOfDate:'2026-11-15',overdueTaskCount:9,upcomingTasks:plan.data.tasks.slice(-2),syllabusProgress:{completedTopics:2,totalTopics,basis:'historical_topic_families'}});
  assert.equal((await other.request('/api/dashboard')).data.preparation.syllabusProgress.completedTopics,0);
  assert.equal((await fixture.client().request('/api/dashboard')).status,401);
  const model=buildPreparationDashboard({session:authenticated,dashboard:data,questions});
  assert.equal(model.recommendation.action.route,'study-plan');
  assert.equal(model.mockPerformance.attemptCount,0);
 }finally{fixture.close();}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {careerNavigation} from '../src/features/career-navigation.mjs';
import {createCareerFeature} from '../src/features/career.mjs';
import {predictRank} from '../src/domains/career/index.mjs';
test('career task navigation carries labeled score context without sharing private or unrelated parameters',()=>{
 const params=new URLSearchParams({metric:'gate_score',score:'750',scoreBasis:'model_approximation',category:'OBC_NCL',year:'2026',token:'private',record:'local-selection'});
 const html=careerNavigation({C:{escape:value=>String(value).replaceAll('&','&amp;')},params:()=>params},'admissions');
 const links=[...html.matchAll(/href="([^"]+)"/g)].map(match=>match[1].replaceAll('&amp;','&'));
 assert.equal(links.length,4);
 for(const link of links){const context=new URLSearchParams(link.split('?')[1]);assert.equal(context.get('score'),'750');assert.equal(context.get('scoreBasis'),'model_approximation');assert.equal(context.get('category'),'OBC_NCL');assert.equal(context.has('token'),false);assert.equal(context.has('record'),false);}
 assert.match(html,/aria-current="page"/);
});

test('both programme links follow the active rank scenario and clear when marks become invalid',()=>{
 const params=new URLSearchParams({marks:'55',year:'2025',category:'GEN',scenarioB:'65'});
 const bridge={C:{escape:value=>String(value).replaceAll('&','&amp;')},icon:()=>'',params:()=>params,session:()=>({status:'anonymous'}),render(){}};
 const career=createCareerFeature(bridge);
 function programmeLinks(){
  const html=career.renderers.rank();
  const destinations=[...html.matchAll(/href="(#(?:admissions|opportunities)\b[^"]*)"/g)].map(match=>match[1].replaceAll('&amp;','&'));
  assert.deepEqual(destinations.map(href=>href.split('?')[0]),['#admissions','#opportunities']);
  return destinations.map(href=>new URLSearchParams(href.split('?')[1]));
 }
 function assertScenario(marks){
  const result=predictRank({marks,year:2025,category:'GEN'});
  for(const link of programmeLinks()){
   assert.equal(link.get('score'),String(result.score));
   assert.equal(link.get('rank'),String(result.rank));
   assert.equal(link.get('scoreBasis'),'model_approximation');
   assert.equal(link.get('category'),'GEN');
   assert.equal(link.get('year'),'2025');
  }
 }
 assertScenario(55);
 const button={dataset:{rankAction:'activate',rankId:'B'},hasAttribute:()=>false};
 career.handleClick({target:{closest:()=>button}});
 assertScenario(65);
 career.handleInput({target:{value:'',dataset:{rankField:'marks'}}});
 for(const link of programmeLinks())assert.equal(link.size,0);
});

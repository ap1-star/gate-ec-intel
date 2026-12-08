import * as Recruitment from '../domains/recruitment/index.mjs';
import {careerNavigation} from './career-navigation.mjs';

const PUBLIC_ROUTES=new Set(['recruitment','technical-exams','recruiters','recruitment-detail']);
const PRIVATE_ROUTES=new Set(['recruitment-preferences','recruitment-saved','recruitment-notifications']);
const CHANNELS=['in_app','email','push','whatsapp','sms'];
const CHANNEL_NAMES={in_app:'In-app notifications',email:'Email',push:'Browser push',whatsapp:'WhatsApp',sms:'SMS'};
const ROUTE_NAMES={gate:'GATE-based',independent_exam:'Independent exam',direct:'Direct technical recruitment',mixed:'GATE / independent routes'};
const NOTICE_GROUPS={open:'Advertised',future:'Future notice',closed:'Closed / previous cycle',cancelled:'Cancelled / withdrawn'};
const noticeGroup=notice=>{const status=recruitmentNoticeStatus(notice);return ({historical:'closed',withdrawn:'cancelled'})[status]||status;};
const sectorLabel=value=>({national:'National technical examinations',scientific:'Scientific & R&D',defence:'Defence research & electronics',space:'Space & aerospace',telecom:'Telecom & computing',psu:'PSU',state:'State technical recruitment',private:'Private engineering'}[value]||String(value||'Technical sector').replaceAll('_',' '));
const branchLabel=value=>value==='post_specific'?'Post-specific branch review':String(value);
const DEFAULT_FILTERS={query:'',sector:'all',routeType:'all',branch:'all',state:'all',status:'all',verification:'all',eligibility:'all'};
const DEFAULT_PROFILE={degree:null,branch:null,graduationYear:null,gatePaper:null,gateYear:null,gateScore:null,percentage:null,cgpa:null,cgpaScale:null,birthDate:null,category:null,experienceYears:null};
const DEFAULT_PREFERENCES={organizationIds:[],examinationIds:[],states:[],routeTypes:[],channels:{in_app:false,email:false,push:false,whatsapp:false,sms:false},digest:'instant',reminderDays:[7,3,1],quietHours:null,language:'en'};
const list=value=>Array.isArray(value)?value:[];
const count=value=>Number.isFinite(value)?value.toLocaleString('en-IN'):'—';
const deep=value=>JSON.parse(JSON.stringify(value));
const safeUrl=value=>{try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}};
const labelName=entry=>entry?.name||entry?.examination||entry?.pathwayTitle||entry?.title||'Unnamed technical record';
const orgName=entry=>entry?.name||entry?.organization||'Organization';

export function isRecruitmentTechnical(entry){
 const name=String(entry?.examination||entry?.name||entry?.pathwayTitle||'');
 if(/SSC\s*(CHSL|CGL)|RRB\s*NTPC|bank(?:ing)?\s*(PO|clerk)|general\s*(administrative|clerical)/i.test(name))return false;
 if(typeof Recruitment.isTechnicalPathway==='function')return Recruitment.isTechnicalPathway(entry);
 return entry?.technical===true;
}
export function recruitmentFallbackCatalog(){
 const examinations=list(Recruitment.TECHNICAL_PATHWAYS||Recruitment.EXAMINATIONS).filter(isRecruitmentTechnical);
 const organizations=list(Recruitment.ORGANIZATIONS).length?list(Recruitment.ORGANIZATIONS):[...new Map(examinations.map(pathway=>[pathway.organizationId,{id:pathway.organizationId,name:pathway.organization,sector:pathway.sector,sourceUrl:pathway.sourceUrl,states:list(pathway.states),verification:pathway.verification}])).values()];
 return {organizations,examinations,notices:list(Recruitment.RECRUITMENT_NOTICES),sourceHealth:list(Recruitment.RECRUITMENT_SOURCES),capabilities:{},transport:'bundled_directory'};
}
export function recruitmentNoticeStatus(notice,{now=new Date()}={}){
 const status=String(notice?.status||'unverified');
 if(['cancelled','withdrawn','closed','historical','previous_cycle'].includes(status))return status==='previous_cycle'?'historical':status;
 const deadline=Date.parse(notice?.deadlineAt||'');
 if(['open','advertised','active'].includes(status)&&Number.isFinite(deadline)&&deadline<new Date(now).getTime())return 'closed';
 return {active:'open',advertised:'open',official_future:'future',future_notice:'future',upcoming:'future'}[status]||status;
}
function matchesPostAssessment(posts,assessment,profile){
 if(!assessment||assessment==='all')return true;
 if(!posts.length)return assessment==='insufficient';
 return posts.some(post=>{try{return Recruitment.evaluatePostEligibility(post,profile).status===assessment;}catch{return assessment==='insufficient';}});
}
export function filterRecruitmentDirectory(entries,filters={},profile={}){
 return list(entries).filter(entry=>{
  if(!isRecruitmentTechnical(entry)||(filters.sector&&filters.sector!=='all'&&entry.sector!==filters.sector)||(filters.routeType&&filters.routeType!=='all'&&entry.routeType!==filters.routeType)||(filters.branch&&filters.branch!=='all'&&!list(entry.branches).some(branch=>String(branch).toLowerCase()===String(filters.branch).toLowerCase()))||(filters.state&&filters.state!=='all'&&!list(entry.states).includes(filters.state))||(filters.verification&&filters.verification!=='all'&&entry.verification?.status!==filters.verification)||(filters.query&&![entry.id,entry.organizationId,labelName(entry),entry.organization,entry.recruitingBody,entry.pathwayTitle,...list(entry.branches)].join(' ').toLowerCase().includes(filters.query.toLowerCase())))return false;
  if(!filters.eligibility||filters.eligibility==='all')return true;
  const posts=list(Recruitment.RECRUITMENT_POSTS).filter(post=>post.pathwayId===entry.id||post.examinationId===entry.id);
  return matchesPostAssessment(posts,filters.eligibility,profile);
 });
}
export function recruitmentPreferencesInput(values,{organizationIds=[],examinationIds=[],states=[],routeTypes=[],reminderDays=[]}={}){
 const profile={...DEFAULT_PROFILE};
 for(const key of Object.keys(profile)){
  const raw=values['profile.'+key];if(raw===undefined||raw===null||String(raw).trim()===''){profile[key]=null;continue;}
  if(['graduationYear','gateYear','gateScore','percentage','cgpa','cgpaScale','experienceYears'].includes(key)){
   const numeric=Number(raw),limits={graduationYear:[1950,2100],gateYear:[2000,2100],gateScore:[0,1000],percentage:[0,100],cgpa:[0,10],cgpaScale:[1,100],experienceYears:[0,80]}[key];
   if(!Number.isFinite(numeric)||numeric<limits[0]||numeric>limits[1]||(['graduationYear','gateYear'].includes(key)&&!Number.isInteger(numeric)))throw Error('Check the '+key.replace(/([A-Z])/g,' $1').toLowerCase()+' value.');profile[key]=numeric;
  }else profile[key]=String(raw).trim();
 }
 const quietHours=values.quietEnabled==='on'||values.quietEnabled===true?{start:values.quietStart||'22:00',end:values.quietEnd||'07:00',timezone:values.timezone||'Asia/Kolkata'}:null;
 if(quietHours){for(const time of [quietHours.start,quietHours.end])if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Quiet hours must use a valid 24-hour time.');if(quietHours.start===quietHours.end)throw Error('Quiet-hour start and end times must differ.');try{new Intl.DateTimeFormat('en',{timeZone:quietHours.timezone});}catch{throw Error('Choose a valid IANA time zone.');}}
 return {profile,preferences:{organizationIds:[...new Set(organizationIds)],examinationIds:[...new Set(examinationIds)],states:[...new Set(states)],routeTypes:[...new Set(routeTypes)],digest:['instant','daily','weekly'].includes(values.digest)?values.digest:'instant',reminderDays:[...new Set(reminderDays.map(Number).filter(day=>[14,7,3,1,0].includes(day)))].sort((a,b)=>b-a),quietHours,language:'en'}};
}
export function decodeRecruitmentPushKey(value){
 const padded=String(value).replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-String(value).length%4)%4);
 return Uint8Array.from(atob(padded),character=>character.charCodeAt(0));
}
export async function subscribeRecruitmentPush(bridge,{navigator=globalThis.navigator,Notification=globalThis.Notification}={}){
 const identity=bridge.session?.()?.user?.id,unchanged=()=>identity&&bridge.session?.()?.status==='authenticated'&&bridge.session?.()?.user?.id===identity;
 if(!unchanged())throw Error('Sign in before subscribing this browser.');
 if(!navigator?.serviceWorker||!Notification)throw Error('This browser does not support web push.');
 const config=await bridge.api('/api/recruitment/push/config');if(!config.configured||!config.publicKey)throw Error('Browser push is not configured on this deployment.');
 if(!unchanged())throw Error('Your account changed. Review the active account before subscribing.');
 const permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Browser notification permission was not granted. No push subscription was saved.');
 if(!unchanged())throw Error('Your account changed. Review the active account before subscribing.');
 const registration=await navigator.serviceWorker.register('/recruitment-sw.js',{scope:'/'});
 const existing=await registration.pushManager.getSubscription(),subscription=existing||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeRecruitmentPushKey(config.publicKey)});
 try{
  if(!unchanged())throw Error('Your account changed. Review the active account before subscribing.');
  await bridge.api('/api/recruitment/push/subscription',{method:'POST',body:{subscription:subscription.toJSON()}});
  if(!unchanged())throw Error('Your account changed before notification consent was recorded.');
  return await bridge.api('/api/recruitment/consent',{method:'PUT',body:{channel:'push',enabled:true}});
 }catch(error){if(!existing)await subscription.unsubscribe().catch(()=>{});throw error;}
}

export function createRecruitmentFeature(bridge){
 const {C,icon}=bridge,E=C.escape;
 const state={catalog:recruitmentFallbackCatalog(),catalogStatus:'idle',catalogError:'',filters:{...DEFAULT_FILTERS},signature:null,selected:[],page:0,publicLoading:null,privateLoading:null,privateStatus:'idle',privateError:'',profile:{...DEFAULT_PROFILE},preferences:deep(DEFAULT_PREFERENCES),capabilities:{},saved:[],notifications:{items:[],unread:0,total:0},draft:null,identity:null,deletedIdentity:null,generation:0,busy:false,message:'',error:'',detail:null,contactMessage:'',noticeCache:new Map()};
 let searchTimer=null,distribution='routeType';
 const current=()=>bridge.currentRoute?.()||'recruitment';
 const session=()=>bridge.session?.()||{status:'unavailable'};
 const signed=()=>session().status==='authenticated';
 const api=(path,options)=>bridge.api(path,options);
 const date=(value,time=false,timezone)=>{if(!value)return 'Not supplied';const calendarOnly=/^\d{4}-\d{2}-\d{2}$/.test(String(value));try{return new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',...(time&&!calendarOnly?{timeStyle:'short'}:{}),...(calendarOnly?{timeZone:'UTC'}:timezone?{timeZone:timezone}:{})}).format(new Date(value));}catch{return 'Date unavailable';}};
 const source=(url,label='Official source')=>{const safe=safeUrl(url);return safe?'<a class="text-link" href="'+E(safe)+'" target="_blank" rel="noopener noreferrer">'+E(label)+' '+icon('external-link')+'</a>':'<span class="muted">Official link not supplied</span>';};
 const button=(action,text,attrs='',className='button')=>'<button type="button" class="'+className+'" data-recruitment-action="'+action+'" '+attrs+'>'+text+'</button>';
 const link=(route,text,params={})=>'<a class="button" href="#'+route+(Object.keys(params).length?'?'+E(new URLSearchParams(params).toString()):'')+'">'+text+'</a>';
 function sync(){
  const identity=signed()?session().user?.id:null;
  if(!identity&&session().status!=='loading')state.deletedIdentity=null;
  if(identity!==state.identity){state.identity=identity;if(identity!==state.deletedIdentity)state.deletedIdentity=null;state.generation++;state.privateStatus='idle';state.privateLoading=null;state.profile={...DEFAULT_PROFILE};state.preferences=deep(DEFAULT_PREFERENCES);state.capabilities={};state.saved=[];state.notifications={items:[],unread:0,total:0};state.draft=null;state.error='';state.message='';state.contactMessage='';state.busy=false;}
  return state.generation;
 }
 function readParams(){
  const params=bridge.params(),signature=current()+'?'+params.toString();if(signature===state.signature)return;
  state.signature=signature;state.page=0;
  if(Object.keys(DEFAULT_FILTERS).some(key=>params.has(key))){state.filters={...DEFAULT_FILTERS};for(const key of Object.keys(DEFAULT_FILTERS))if(params.has(key))state.filters[key]=params.get(key);}
 }
 const examinations=()=>list(state.catalog.examinations).filter(isRecruitmentTechnical);
 const matchingExaminations=(filters=state.filters)=>filterRecruitmentDirectory(examinations(),filters,signed()&&state.privateStatus==='ready'?state.profile:{});
 const organizations=()=>list(state.catalog.organizations);
 const examination=id=>examinations().find(entry=>entry.id===id);
 const organization=id=>organizations().find(entry=>entry.id===id);
 const notice=id=>list(state.catalog.notices).find(entry=>entry.id===id)||state.noticeCache.get(id);
 const verification=entry=>entry?.verification?.status||entry?.verificationStatus||'unverified';
 function verificationLabel(entry){return {official_page_checked:'Official page checked',official_search_reference:'Official reference · review needed',verified:'Notice verified',official_verified:'Notice verified',review_required:'Post rules need review',unverified:'Verification needed'}[verification(entry)]||String(verification(entry)).replaceAll('_',' ');}
 const verificationDate=entry=>entry?.verification?.checkedAt||entry?.verifiedAt||entry?.checkedAt;
 const channelCapability=channel=>state.capabilities[channel]||state.catalog.capabilities?.[channel]||state.catalog.capabilities?.channels?.[channel]||{configured:false,recipientVerified:false,consented:false,reason:'Provider status unavailable'};
 const platformSession=()=>session().user?.authProvider==='chatgpt'||session().capabilities?.platformAuth&&!session().capabilities?.credentialAuth;
 const authLink=()=>session().capabilities?.credentialAuth||!session().capabilities?.platformAuth?'<a class="button career-primary" href="#dashboard">Sign in or create an account '+icon('arrow-right')+'</a>':'<a class="button career-primary" target="_top" href="/signin-with-chatgpt?return_to='+E(encodeURIComponent('/#recruitment-preferences'))+'">Sign in with ChatGPT '+icon('arrow-right')+'</a>';
 function privateGate(){
  if(state.deletedIdentity&&state.deletedIdentity===session().user?.id)return '<section class="recruitment-account-gate"><span class="recruitment-kicker">Website candidate data deleted</span><h2>Your website records were removed.</h2><p>Your candidate records, saved data and alerts on this website have been deleted. '+(platformSession()?'Your ChatGPT account was not deleted.':'Public research remains available.')+'</p><div class="recruitment-inline-actions">'+(platformSession()?'<a class="button career-primary" href="/signout-with-chatgpt" target="_top">Sign out of this website</a>':button('finish-signout','Sign out of this website','','button career-primary'))+link('recruitment','Public technical directory')+'</div><p class="recruitment-note">Sign out to finish closing this website session. Private records will not be reloaded by this workspace.</p></section>';
  if(session().status==='loading')return C.LoadingSkeleton({label:'Checking your account session'});
  if(!signed())return '<section class="recruitment-account-gate"><span class="recruitment-kicker">Your technical career workspace</span><h2>Follow the work that matters to you.</h2><p>Public technical directories stay open. Sign in to store your qualification profile, follow recruiters, save notices and choose notification channels.</p><div class="recruitment-inline-actions">'+authLink()+link('recruitment','Browse public opportunities')+'</div><p class="recruitment-note">'+E(session().status==='unavailable'?'The account service is not connected in this deployment. Signing in alone does not imply that private storage or external delivery is available.':'No external messages are enabled without your explicit consent.')+'</p></section>';
  if(state.privateStatus==='idle'||state.privateStatus==='loading')return C.LoadingSkeleton({label:'Loading your saved recruitment preferences'});
  if(state.privateStatus==='error')return C.ErrorState({title:'Your recruitment workspace could not be loaded',description:state.privateError,actionHtml:button('retry-private','Try again')+link('recruitment','Public technical directory')});
  return null;
 }
 function noticePill(row){const status=recruitmentNoticeStatus(row);return '<span class="recruitment-status status-'+E(status)+'">'+E({open:'Applications advertised',closed:'Closed',cancelled:'Cancelled',withdrawn:'Withdrawn',historical:'Previous cycle',future:'Official future notice',unverified:'Unverified notice',historical_watch:'Historical route · monitor only'}[status]||status.replaceAll('_',' '))+'</span>';}
 function navigation(){return careerNavigation(bridge,'recruitment')+'<nav class="recruitment-navigation" aria-label="Technical recruitment workspaces">'+[['recruitment','Notice explorer'],['technical-exams','Technical examinations'],['recruiters','Organizations'],['recruitment-saved','Saved notices'],['recruitment-notifications','Notifications'],['recruitment-preferences','Your preferences']].map(([id,label])=>'<a href="#'+id+'" '+(current()===id?'aria-current="page"':'')+'>'+label+'</a>').join('')+'<a href="#psu">Historical PSU cutoffs</a></nav>';}
 function matchingNotices(filters=state.filters){
  const pathways=matchingExaminations({...filters,query:''});
  const allowed=new Set(pathways.map(entry=>entry.id));
  const orgs=new Set(pathways.map(entry=>entry.organizationId));
  const scoped=['sector','routeType','branch','state','verification','eligibility'].some(key=>filters[key]!=='all');
  const query=filters.query.toLowerCase();
  const profile=signed()&&state.privateStatus==='ready'?state.profile:{};
  return list(state.catalog.notices).filter(row=>{
   const pathId=row.examinationId||row.pathwayId;
   if(pathId?!allowed.has(pathId):scoped||!orgs.has(row.organizationId))return false;
   if(filters.status!=='all'&&noticeGroup(row)!==filters.status)return false;
   if(!matchesPostAssessment(list(row.posts),filters.eligibility,profile))return false;
   return !query||[row.title,row.summary,orgName(organization(row.organizationId)),labelName(examination(pathId))].join(' ').toLowerCase().includes(query);
  });
 }
 function lensData(){
  const notices=distribution==='status'&&current()==='recruitment',field=notices?'status':'routeType';
  const ready=!notices||state.catalogStatus==='ready';
  const rows=ready?(notices?matchingNotices({...state.filters,status:'all'}):matchingExaminations({...state.filters,routeType:'all'})):[];
  const names={...(notices?NOTICE_GROUPS:ROUTE_NAMES)},counts=new Map();
  for(const row of rows){
   const key=notices?noticeGroup(row):row.routeType;
   if(!key)continue;
   counts.set(key,(counts.get(key)||0)+1);
   if(!Object.hasOwn(names,key))names[key]=String(key).replaceAll('_',' ');
  }
  const selected=state.filters[field],visible=selected==='all'?rows.length:counts.get(selected)||0;
  const unit=notices?'notices':'pathways';
  const caption=!ready?'Notice feed unconfirmed':count(visible)+' of '+count(rows.length)+' '+unit+' in scope';
  return {field,rows,names,counts,selected,caption,ready};
 }
 function lensContents(model){
  const {field,rows,names,counts,selected,caption,ready}=model;
  const modeButton=(name,label)=>button('lens-mode',label,'data-lens-mode="'+name+'" aria-pressed="'+(field===name)+'"','recruitment-lens-mode');
  const switches=current()==='recruitment'?'<div class="recruitment-lens-modes" role="group" aria-label="Explore records">'+modeButton('routeType','Pathways')+modeButton('status','Notices')+'</div>':'';
  const options=Object.entries(names).map(([key,name],i)=>{
   const n=counts.get(key)||0,share=rows.length?n/rows.length:0;
   return '<button type="button" data-recruitment-action="lens-filter" data-lens-key="'+E(key)+'" aria-pressed="'+(selected===key)+'" '+(!ready?'disabled':'')+' style="--lens-color:var(--chart-series-'+(1+i%8)+');--share:'+share+'"><span>'+E(name)+'</span><i aria-hidden="true"></i><strong>'+(!ready?'—':count(n))+'</strong></button>';
  }).join('');
  return '<div class="recruitment-lens-heading"><h3>'+(field==='status'?'Indexed notice status':'Selection pathways')+'</h3>'+switches+'</div><div class="recruitment-lens-options" role="group" aria-label="Filter '+(field==='status'?'notice status':'selection pathways')+'">'+options+'</div><p class="recruitment-lens-count" role="status">'+E(caption)+'</p>';
 }
 function publicSummary(){
  const lens=lensData();
  const ready=state.catalogStatus==='ready',open=list(state.catalog.notices).filter(row=>recruitmentNoticeStatus(row)==='open'&&['verified','official_verified'].includes(verification(row))).length;
  return '<section class="recruitment-hero"><div><span class="recruitment-kicker">Technical careers / EC · ECE · ETC</span><h2>Explore technical recruitment</h2><p>Select a bar to narrow the directory. Browse selection routes, then check the official notice for the post and its exact qualification rules.</p><div class="recruitment-hero-actions">'+link('technical-exams','Browse technical examinations '+icon('arrow-right'))+link('recruitment-preferences','Set your qualification profile')+'</div></div><section class="recruitment-lens" data-recruitment-lens data-field="'+lens.field+'" aria-label="Recruitment distribution">'+lensContents(lens)+'</section></section><p class="recruitment-meaning-note">Catalogue coverage · '+count(examinations().length)+' pathways · '+count(organizations().length)+' organizations · '+(ready?count(open)+' verified advertised notices indexed':'Live notice feed not confirmed')+'. Check the individual post for eligibility.</p>';
 }
 function selectFilter(name,label,options){return '<label><span>'+E(label)+'</span><select data-recruitment-filter="'+name+'">'+options.map(item=>{const [value,text]=Array.isArray(item)?item:[item,item];return '<option value="'+E(value)+'" '+(String(state.filters[name])===String(value)?'selected':'')+'>'+E(text)+'</option>';}).join('')+'</select></label>';}
 function filters(){
  const entries=examinations(),unique=key=>[...new Set(entries.flatMap(entry=>Array.isArray(entry[key])?entry[key]:entry[key]?[entry[key]]:[]))].sort();
  const advanced=['sector','state','eligibility','verification','status'].some(key=>state.filters[key]!=='all');
  const extraStatuses=[...new Set(list(state.catalog.notices).map(noticeGroup))].filter(key=>!Object.hasOwn(NOTICE_GROUPS,key));
  return '<section class="recruitment-filter-rail"><form data-recruitment-form="filters"><div class="recruitment-filter-heading"><h3>Your discovery context</h3>'+button('clear-filters','Reset','','text-link')+'</div><div class="recruitment-primary-filters"><label><span>Search technical routes</span><input type="search" data-recruitment-filter="query" value="'+E(state.filters.query)+'" placeholder="Exam, recruiter or technical role" maxlength="160"></label>'+selectFilter('branch','Your branch context',[['all','All technical branches'],...unique('branches').map(value=>[value,branchLabel(value)])])+selectFilter('routeType','Selection pathway',[['all','All pathways'],...Object.entries(ROUTE_NAMES)])+'<button class="button career-primary" type="submit">Update explorer '+icon('arrow-right')+'</button></div><details class="recruitment-advanced-filters" '+(advanced?'open':'')+'><summary>More filters <span>Sector · location · post assessment · evidence</span></summary><div>'+selectFilter('sector','Technical sector',[['all','All sectors'],...unique('sector').map(value=>[value,sectorLabel(value)])])+selectFilter('state','State / authority',[['all','All states and national routes'],...unique('states')])+selectFilter('eligibility','Indexed post assessment',[['all','All post evidence'],['eligible','Eligible under verified criteria'],['potential','Potential · more verification'],['ineligible','Documented post mismatch'],['insufficient','Insufficient information']])+selectFilter('verification','Source review',[['all','All source states'],['official_page_checked','Official page checked'],['official_search_reference','Official reference found'],['unverified','Unverified potential source']])+(current()==='recruitment'?selectFilter('status','Notice lifecycle',[['all','All notice states'],...Object.entries(NOTICE_GROUPS),...extraStatuses.map(key=>[key,key.replaceAll('_',' ')])]):'')+'</div></details></form></section>';
 }
 function pathwayRow(entry){
  const selected=state.selected.includes(entry.id);
  return '<article class="recruitment-pathway"><div class="recruitment-pathway-index">'+E((entry.organization||labelName(entry)).replace(/[^A-Za-z]/g,'').slice(0,2).toUpperCase())+'</div><div class="recruitment-pathway-copy"><div class="recruitment-row-overline"><span>'+E(entry.organization||orgName(organization(entry.organizationId)))+'</span><span>'+E(ROUTE_NAMES[entry.routeType]||'Technical recruitment')+'</span></div><h3><a href="#technical-exams?examId='+E(entry.id)+'">'+E(labelName(entry))+'</a></h3><p>'+E(entry.eligibilityNote||'Eligibility must be checked against the exact technical post and published notice.')+'</p><div class="recruitment-row-meta"><span>'+E(sectorLabel(entry.sector))+'</span><span>'+E(list(entry.states).join(' · ')||'Location depends on the notice')+'</span><span>'+E(entry.status==='unverified_source'?'Potential source · review needed':'Historical route · monitor only')+'</span></div><div class="recruitment-source-line"><span>'+icon('file-text')+' '+E(verificationLabel(entry))+'</span><span>Checked '+E(date(verificationDate(entry)))+'</span>'+source(entry.sourceUrl)+'</div></div><div class="recruitment-pathway-actions">'+button('compare-exam',icon(selected?'circle-check':'plus')+(selected?' Selected':' Compare'),'data-recruitment-id="'+E(entry.id)+'" aria-pressed="'+selected+'"')+button('follow-exam','Follow route','data-recruitment-id="'+E(entry.id)+'"','text-link')+'</div></article>';
 }
 function comparison(){
  const rows=state.selected.map(examination).filter(Boolean);
  return '<section class="recruitment-comparison"><div class="recruitment-section-title"><div><span class="recruitment-kicker">Examination comparison</span><h3>Your technical route shortlist <small>'+rows.length+' / 3</small></h3></div>'+(rows.length?button('clear-comparison','Clear selection'):'')+'</div>'+(rows.length?'<div class="recruitment-compare-grid">'+rows.map(row=>'<article><span>'+E(row.organization)+'</span><h4>'+E(labelName(row))+'</h4><dl><dt>Selection route</dt><dd>'+E(ROUTE_NAMES[row.routeType]||row.routeType)+'</dd><dt>Branch context</dt><dd>'+E(list(row.branches).map(branchLabel).join(', ')||'Notice-specific')+'</dd><dt>State / location</dt><dd>'+E(list(row.states).join(', ')||'Notice-specific')+'</dd><dt>Current hiring</dt><dd>Not implied by this directory</dd><dt>Eligibility</dt><dd>'+E(row.eligibilityNote||'Check exact post criteria')+'</dd></dl>'+source(row.sourceUrl)+button('compare-exam','Remove','data-recruitment-id="'+E(row.id)+'"','text-link')+'</article>').join('')+'</div>':'<p class="recruitment-comparison-empty">Choose <strong>Compare</strong> on up to three technical examinations to inspect their selection route and source context side-by-side.</p>')+'</section>';
 }
 function examDetail(entry){
  if(!entry)return C.EmptyState({title:'Technical examination not found',description:'Return to the directory and choose an indexed technical route.'});
  const posts=list(Recruitment.RECRUITMENT_POSTS).filter(post=>[post.pathwayId,post.examinationId,post.routeId].includes(entry.id));
  return '<section class="recruitment-detail-heading"><span class="recruitment-kicker">Technical route / '+E(entry.organization)+'</span><h2>'+E(labelName(entry))+'</h2><p>'+E(entry.eligibilityNote||'A historical technical pathway, not an active vacancy or blanket eligibility claim.')+'</p><div class="recruitment-inline-actions">'+source(entry.sourceUrl)+button('follow-exam','Follow official announcements','data-recruitment-id="'+E(entry.id)+'"')+'</div><div class="recruitment-source-line"><span>'+E(verificationLabel(entry))+'</span><span>Last source check '+E(date(verificationDate(entry),true))+'</span><span>Notice publication: '+E(date(entry.verification?.publishedAt))+'</span></div></section><div class="recruitment-detail-facts"><div><span>Recruiting body</span><strong>'+E(entry.recruitingBody||entry.organization)+'</strong></div><div><span>Selection route</span><strong>'+E(ROUTE_NAMES[entry.routeType]||entry.routeType)+'</strong></div><div><span>Technical branch tags</span><strong>'+E(list(entry.branches).map(branchLabel).join(', ')||'Post-specific')+'</strong></div><div><span>Lifecycle</span><strong>'+E(entry.status==='unverified_source'?'Potential source; review pending':'Historical route to monitor')+'</strong></div></div><section class="recruitment-evidence-section"><div class="recruitment-section-title"><div><span class="recruitment-kicker">Post-level eligibility evidence</span><h3>Read the exact qualification rule</h3></div></div>'+(posts.length?posts.map(post=>postEligibility(post)).join(''):C.EmptyState({title:'No post criteria indexed for this route',description:'Branch tags do not establish eligibility. Follow the official notice and inspect the individual post before applying.'}))+'</section>';
 }
 function postEligibility(post){
  let result={label:'Insufficient information',status:'insufficient_information',reasons:[{message:'A verified post rule and complete candidate information are required.'}]};
  const cycle=post.cycle||post.year||notice(post.noticeId)?.title||post.noticeId||'Source cycle not supplied';
  if(typeof Recruitment.evaluatePostEligibility==='function')try{result=Recruitment.evaluatePostEligibility(post,signed()&&state.privateStatus==='ready'?state.profile:{});}catch{/* Missing rule structure remains unavailable. */}
  return '<article class="recruitment-eligibility"><div><span>'+E(cycle)+'</span><h4>'+E(post.title||post.postTitle||post.name||'Technical post')+'</h4><p>'+E(post.degreeNote||post.noticeTitle||post.note||'This post rule applies only to its published notice and cycle.')+'</p><p class="recruitment-note">'+E(post.eligibility?.sourceSection||'Source clause not mapped')+' · '+(post.eligibility?.complete===true?'Mapped published criteria':'Partial rule mapping; remaining conditions require review')+'</p>'+source(post.sourceUrl)+'</div><div><span class="recruitment-status">'+E(result.label||String(result.status).replaceAll('_',' '))+'</span><ul>'+list(result.reasons).map(reason=>'<li>'+E(reason.message||reason.reason||reason)+'</li>').join('')+'</ul>'+(!signed()?'<p>Sign in and provide optional profile details for a post-specific assessment.</p>':'')+'</div></article>';
 }
 function directoryOutput(){
  const rows=matchingExaminations(),params=bridge.params();
  if(params.has('examId'))return examDetail(examination(params.get('examId')));
  const shown=pageRows(rows);
  return comparison()+'<div class="recruitment-section-title"><div><span class="recruitment-kicker">Technical examination directory</span><h3>'+count(rows.length)+' pathways to investigate</h3><p>Public discovery does not require an account. Each route links to official source context. Assessment filters match indexed posts, not an entire examination.</p></div></div>'+(rows.length?'<div class="recruitment-pathways">'+shown.map(pathwayRow).join('')+'</div>'+pagination(rows.length):C.EmptyState({title:'No technical pathway matches',description:'Broaden the branch, sector or state filters. General nontechnical examinations are excluded.'}));
 }
 function pageRows(rows){state.page=Math.max(0,Math.min(state.page,Math.ceil(rows.length/12)-1));return rows.slice(state.page*12,(state.page+1)*12);}
 function pagination(total){return '<div class="pagination recruitment-pagination"><span>'+(total?state.page*12+1:0)+'–'+Math.min(total,(state.page+1)*12)+' of '+count(total)+' records</span><div>'+button('page','Previous','data-recruitment-delta="-1" '+(state.page===0?'disabled':''))+button('page','Next','data-recruitment-delta="1" '+((state.page+1)*12>=total?'disabled':''))+'</div></div>';}
 function organizationOutput(){
  const pathways=matchingExaminations(),matching=new Set(pathways.map(entry=>entry.organizationId)),rows=organizations().filter(entry=>matching.has(entry.id));
  return '<div class="recruitment-section-title"><div><span class="recruitment-kicker">Recruiter intelligence</span><h3>'+count(rows.length)+' technical organizations</h3><p>A directory listing is a monitoring target, never an assertion of current hiring.</p></div></div><div class="recruitment-organizations">'+rows.map(entry=>{const routes=pathways.filter(row=>row.organizationId===entry.id),open=state.catalogStatus==='ready'?list(state.catalog.notices).filter(row=>row.organizationId===entry.id&&recruitmentNoticeStatus(row)==='open').length:null;return '<article><div class="recruitment-organization-name"><span>'+E(orgName(entry).replace(/[^A-Za-z]/g,'').slice(0,2).toUpperCase())+'</span><div><h3>'+E(orgName(entry))+'</h3><p>'+E(sectorLabel(entry.sector||routes[0]?.sector))+'</p></div></div><div class="recruitment-organization-routes">'+routes.map(row=>'<a href="#technical-exams?examId='+E(row.id)+'">'+E(labelName(row))+' '+icon('arrow-up-right')+'</a>').join('')+'</div><div class="recruitment-organization-footer"><span>'+count(routes.length)+' technical routes · '+(open===null?'Notice feed unconfirmed':count(open)+' advertised notices indexed')+'</span>'+button('follow-organization','Follow recruiter','data-recruitment-id="'+E(entry.id)+'"')+'</div>'+source(entry.sourceUrl||routes[0]?.sourceUrl)+'</article>';}).join('')+'</div>';
 }
 function noticeCard(row,saved=false){
  const org=organization(row.organizationId),status=recruitmentNoticeStatus(row),deadline=row.deadlineVerified?date(row.deadlineAt,true,row.deadlineTimezone):row.deadlineDate?row.deadlineDate+' · time and zone not verified':'Verified deadline not supplied';
  return '<article class="recruitment-notice"><div class="recruitment-notice-date"><span>'+E(row.publishedAt?date(row.publishedAt):'Publication date not supplied')+'</span>'+noticePill(row)+'</div><div class="recruitment-notice-copy"><span class="recruitment-kicker">'+E(orgName(org)||row.organizationId)+'</span><h3><a href="#recruitment-detail?noticeId='+E(row.id)+'">'+E(row.title)+'</a></h3><p>'+E(row.summary||'Inspect the official notice, post-specific qualification and source verification before applying.')+'</p><div class="recruitment-row-meta"><span>'+list(row.posts).length+' indexed posts</span><span>'+E(verificationLabel(row))+'</span><span>Checked '+E(date(row.checkedAt,true))+'</span></div></div><div class="recruitment-notice-deadline"><span>Official closing time</span><strong>'+E(deadline)+'</strong><small>'+E(row.deadlineTimezone||'Timezone not supplied')+'</small>'+button(saved?'remove-saved':'save-notice',icon(saved?'circle-check':'plus')+(saved?' Saved':' Save notice'),'data-recruitment-id="'+E(row.id)+'" '+(state.busy?'disabled':''))+(status==='open'?source(row.applicationUrl,'Application link'):'')+'</div></article>';
 }
 function noticesOutput(){
  const rows=matchingNotices();
  const loading=state.catalogStatus==='idle'||state.catalogStatus==='loading',pending=state.catalog.discovery?.pendingReviewCount||0;
  const body=loading?C.LoadingSkeleton({label:'Loading the official notice catalogue'}):state.catalogStatus==='ready'?(rows.length?rows.map(row=>noticeCard(row,state.saved.some(item=>item.noticeId===row.id))).join(''):C.EmptyState({title:'No notices indexed in this scope',description:'This is the current database result, not a claim that no employer is hiring. Explore official technical routes below.'})):C.ErrorState({title:'Public directory available; live notices unavailable',description:state.catalogError||'The recruitment catalogue API has not returned a confirmed response. No vacancies, deadlines or activity counts are substituted.',actionHtml:button('refresh-catalog','Retry official feed')});
  return '<section class="recruitment-notice-ledger"><div class="recruitment-section-title"><div><span class="recruitment-kicker">Official notices / indexed evidence</span><h3>'+(loading?'Loading official notices…':state.catalogStatus==='ready'?count(rows.length)+' matching notices':'The notice feed is not confirmed')+'</h3><p>Publication dates, check timestamps and official deadlines are distinct. Missing dates do not generate reminders.</p></div>'+button('refresh-catalog',icon('rotate-ccw')+' Refresh')+'</div>'+(state.catalogStatus==='ready'&&pending?'<p class="recruitment-note">'+count(pending)+' source links await human review. They are excluded from recruitment notices until verified.</p>':'')+body+'</section><section class="recruitment-route-discovery"><div class="recruitment-section-title"><div><span class="recruitment-kicker">Keep useful sources on your radar</span><h3>Technical routes worth monitoring</h3><p>Historical pathways only. Notifications wait for an official new announcement.</p></div>'+link('technical-exams','All technical examinations '+icon('arrow-right'))+'</div>'+matchingExaminations().slice(0,6).map(pathwayRow).join('')+'</section>';
 }
 function noticeDetailOutput(){
  const id=bridge.params().get('noticeId')||bridge.params().get('notice'),row=notice(id);
  if(!row)return C.EmptyState({title:'Notice not available',description:'Choose an actual indexed notice from the explorer. No vacancy or deadline is generated for a missing identifier.',actionHtml:link('recruitment','Return to notice explorer')});
  return '<section class="recruitment-detail-heading"><div class="recruitment-inline-actions">'+noticePill(row)+'<span>'+E(verificationLabel(row))+'</span></div><h2>'+E(row.title)+'</h2><p>'+E(row.summary||'Read the official notice and each post rule before applying.')+'</p><div class="recruitment-inline-actions">'+source(row.sourceUrl,'Official notice')+(recruitmentNoticeStatus(row)==='open'?source(row.applicationUrl,'Official application link'):'')+button('save-notice','Save this opportunity','data-recruitment-id="'+E(row.id)+'"')+'</div></section><div class="recruitment-timeline">'+[['Published',date(row.publishedAt,true)],['Applications open',date(row.applicationOpensAt,true)],['Official deadline',row.deadlineVerified?date(row.deadlineAt,true,row.deadlineTimezone):row.deadlineDate?row.deadlineDate+' · date only / not scheduled':'Not verified / not scheduled'],['Examination',row.examAt?date(row.examAt,true):row.examDate?row.examDate+' · date only':'Not supplied'],['Last checked',date(row.checkedAt,true)]].map(([title,value])=>'<div><span>'+title+'</span><strong>'+E(value)+'</strong></div>').join('')+'</div>'+(row.dateNote?'<p class="recruitment-note">'+E(row.dateNote)+'</p>':'')+'<section class="recruitment-evidence-section"><div class="recruitment-section-title"><div><span class="recruitment-kicker">Eligibility is attached to the post</span><h3>'+list(row.posts).length+' indexed post rules</h3><p>Candidate-entered profile details are not documentary verification. Missing or ambiguous rules remain explicit.</p></div>'+link('recruitment-preferences','Review your qualification profile')+'</div>'+(list(row.posts).length?row.posts.map(postEligibility).join(''):C.EmptyState({title:'No post criteria indexed',description:'The official document remains the authority. An examination or organization label does not establish ECE eligibility.'}))+'</section>';
 }
 function publicOutput(route){if(route==='technical-exams')return directoryOutput();if(route==='recruiters')return organizationOutput();if(route==='recruitment-detail')return noticeDetailOutput();return noticesOutput();}
 function publicView(route){sync();readParams();const detail=route==='recruitment-detail'||route==='technical-exams'&&bridge.params().has('examId'),body=detail?'<div class="recruitment-detail-back">'+link(route==='recruitment-detail'?'recruitment':'technical-exams',icon('arrow-left')+' Back to '+(route==='recruitment-detail'?'notice explorer':'technical examinations'))+'</div><div class="recruitment-results" id="recruitmentResults">'+publicOutput(route)+'</div>':publicSummary()+'<div class="recruitment-layout">'+filters()+'<div class="recruitment-results" id="recruitmentResults">'+publicOutput(route)+'</div></div>';return '<div class="recruitment-workspace">'+navigation()+statusMessages()+body+'<p class="recruitment-source-disclosure">'+(state.catalogStatus==='ready'?'Server catalogue response received.':'Using the bundled technical-directory snapshot; live notice monitoring is not implied.')+' Source review status and published eligibility are separate checks.</p></div>';}
 function preferenceField(name,label,type='text',attributes=''){
  const draft=state.draft||{profile:state.profile,preferences:state.preferences},value=name.startsWith('profile.')?draft.profile[name.slice(8)]:draft.preferences[name];
  return '<label class="recruitment-field"><span>'+E(label)+'</span><input name="'+E(name)+'" data-recruitment-pref="'+E(name)+'" type="'+type+'" value="'+E(value??'')+'" '+attributes+'></label>';
 }
 function preferenceSelect(name,label,options,value){return '<label class="recruitment-field"><span>'+E(label)+'</span><select name="'+name+'" data-recruitment-pref="'+name+'">'+options.map(([id,text])=>'<option value="'+E(id)+'" '+(String(value)===String(id)?'selected':'')+'>'+E(text)+'</option>').join('')+'</select></label>';}
 function choiceList(name,options,selected){return '<div class="recruitment-choice-list">'+options.map(([id,text])=>'<label><input type="checkbox" name="'+name+'" value="'+E(id)+'" data-recruitment-pref-list="'+name+'" '+(selected.includes(id)?'checked':'')+'><span>'+E(text)+'</span></label>').join('')+'</div>';}
 function preferencesView(){
  const draft=state.draft||{profile:state.profile,preferences:state.preferences},p=draft.preferences,params=bridge.params(),suggestOrg=organization(params.get('followOrg')),suggestExam=examination(params.get('followExam'));
  return '<section class="recruitment-preference-intro"><div><span class="recruitment-kicker">Your technical career signal</span><h2>Choose what reaches you.</h2><p>Profile fields are optional. Recruiter follows and saved notices do not silently subscribe you to messages. Every delivery channel starts off.</p></div><div class="recruitment-private-status">'+icon('circle-check')+' Private authenticated workspace</div></section>'+(suggestOrg||suggestExam?'<div class="recruitment-suggestion"><p>Follow '+E(suggestOrg?orgName(suggestOrg):labelName(suggestExam))+' for official new announcements. This does not turn on any notification channel.</p>'+button(suggestOrg?'follow-organization':'follow-exam','Confirm follow','data-recruitment-id="'+E(suggestOrg?.id||suggestExam?.id)+'"')+'</div>':'')+
   '<form data-recruitment-form="preferences" class="recruitment-preference-form"><section class="recruitment-preference-section"><div class="recruitment-section-title"><div><span class="recruitment-kicker">01 / Qualification context</span><h3>Your exact qualification</h3><p>Used for individual-post eligibility checks. Candidate-entered details are not documentary verification.</p></div></div><div class="recruitment-profile-grid">'+preferenceField('profile.degree','Exact degree / diploma','text','maxlength="80" placeholder="e.g. B.Tech"')+preferenceField('profile.branch','Engineering branch','text','maxlength="100" placeholder="e.g. Electronics and Communication Engineering"')+preferenceField('profile.graduationYear','Graduation year','number','min="1950" max="2100" step="1"')+preferenceField('profile.gatePaper','GATE paper (if applicable)','text','maxlength="12" placeholder="e.g. EC"')+preferenceField('profile.gateYear','GATE examination year','number','min="2000" max="2100" step="1"')+preferenceField('profile.gateScore','Official GATE score / 1000','number','min="0" max="1000" step="any"')+preferenceField('profile.percentage','Qualifying percentage','number','min="0" max="100" step="any"')+preferenceField('profile.cgpa','Qualifying CGPA','number','min="0" max="10" step="any"')+preferenceField('profile.cgpaScale','CGPA scale','number','min="1" max="100" step="any" placeholder="e.g. 4 or 10"')+preferenceField('profile.birthDate','Date of birth (for age rules)','date')+preferenceSelect('profile.category','Category',[['','Not provided'],['GEN','General'],['GEN_EWS','EWS'],['OBC_NCL','OBC-NCL'],['SC','SC'],['ST','ST']],draft.profile.category??'')+preferenceField('profile.experienceYears','Relevant experience (years)','number','min="0" max="80" step="any"')+'</div><p class="recruitment-note">Raw marks, normalized marks, GATE score and AIR are distinct. This profile accepts GATE score; it does not convert marks into recruitment eligibility.</p></section>'+
   '<section class="recruitment-preference-section"><div class="recruitment-section-title"><div><span class="recruitment-kicker">02 / Your watchlist</span><h3>Follow technical pathways</h3><p>Only an official new notice can trigger an opportunity alert. Historical routes do not generate guessed dates.</p></div></div><div class="recruitment-watch-grid"><div><h4>Recruiters</h4>'+choiceList('organizationIds',organizations().map(row=>[row.id,orgName(row)]),p.organizationIds)+'</div><div><h4>Technical examinations</h4>'+choiceList('examinationIds',examinations().map(row=>[row.id,labelName(row)]),p.examinationIds)+'</div></div><div class="recruitment-watch-grid"><div><h4>Selection route</h4>'+choiceList('routeTypes',Object.entries(ROUTE_NAMES),p.routeTypes)+'</div><div><h4>Preferred state / location</h4>'+choiceList('states',[...new Set(examinations().flatMap(row=>list(row.states)))].sort().map(value=>[value,value]),p.states)+'</div></div></section>'+
   '<section class="recruitment-preference-section"><div class="recruitment-section-title"><div><span class="recruitment-kicker">03 / Timing and delivery preferences</span><h3>Your schedule, without speculation</h3><p>Reminders use only verified official deadlines and their time zones.</p></div></div><div class="recruitment-profile-grid">'+preferenceSelect('digest','Delivery cadence',[['instant','Each verified update'],['daily','Daily digest'],['weekly','Weekly digest']],p.digest)+'<label class="recruitment-check recruitment-quiet-toggle"><input type="checkbox" name="quietEnabled" data-recruitment-quiet '+(p.quietHours?'checked':'')+'><span>Use quiet hours</span></label><label class="recruitment-field"><span>Quiet hours start</span><input name="quietStart" data-recruitment-pref="quietStart" type="time" value="'+E(p.quietHours?.start||'22:00')+'" '+(p.quietHours?'':'disabled')+' required></label><label class="recruitment-field"><span>Quiet hours end</span><input name="quietEnd" data-recruitment-pref="quietEnd" type="time" value="'+E(p.quietHours?.end||'07:00')+'" '+(p.quietHours?'':'disabled')+' required></label><label class="recruitment-field"><span>Quiet hours time zone</span><input name="timezone" data-recruitment-pref="timezone" value="'+E(p.quietHours?.timezone||'Asia/Kolkata')+'" '+(p.quietHours?'':'disabled')+' required maxlength="80"></label>'+preferenceSelect('language','Available message language',[['en','English']],p.language||'en')+'</div><h4>Deadline reminder offsets</h4><div class="recruitment-reminder-options">'+[14,7,3,1,0].map(day=>'<label><input type="checkbox" name="reminderDays" value="'+day+'" data-recruitment-pref-list="reminderDays" '+(p.reminderDays.includes(day)?'checked':'')+'><span>'+(day===0?'On deadline day':day+' day'+(day===1?'':'s')+' before')+'</span></label>').join('')+'</div></section><div class="recruitment-save-footer"><p>Save profile and watchlist preferences. Delivery channels below require their own explicit opt-in.</p><button type="submit" class="button career-primary" '+(state.busy?'disabled':'')+'>'+(state.busy?'Saving…':'Save recruitment preferences')+'</button></div></form>'+channelSettings()+'<div class="recruitment-delete-preferences"><p>Delete your recruitment qualification profile and preferences, including channel choices.</p>'+button('delete-preferences','Delete recruitment preferences','','button')+'</div>'+deleteAccountForm();
 }
 const capabilityReason=capability=>({provider_not_configured:'The delivery provider is not connected.',recipient_verification_required:'Verify the recipient before enabling this channel.',explicit_consent_required:'This channel is off until you explicitly enable it.',database_not_configured:'Account storage must be connected before subscribing.'}[capability.reason]||capability.reason);
 function channelSettings(){
  return '<section class="recruitment-channel-section"><div class="recruitment-section-title"><div><span class="recruitment-kicker">04 / Explicit channel consent</span><h3>Choose how alerts are delivered</h3><p>Every channel starts off. Following a recruiter or saving a notice never switches a channel on.</p></div></div><div class="recruitment-channels">'+CHANNELS.map(channel=>{
   const capability=channelCapability(channel),enabled=state.preferences.channels?.[channel]===true,available=channel==='in_app'||capability.configured===true,canEnable=channel==='in_app'||channel==='push'?available:available&&capability.recipientVerified===true;
   return '<article><div class="recruitment-channel-icon">'+icon({in_app:'bell',email:'mail',push:'bell',whatsapp:'message-circle',sms:'message-circle'}[channel])+'</div><div><h4>'+CHANNEL_NAMES[channel]+'</h4><p>'+E(channel==='in_app'?'Messages appear in your authenticated notification centre.':capabilityReason(capability)||(capability.configured?(capability.recipientVerified?'Provider connected · recipient verified':'Verify the recipient before subscribing'):'Provider is not configured'))+'</p><div class="recruitment-channel-meta"><span>'+(enabled?'Opted in':'Off')+'</span><span>'+(channel==='in_app'?'Account storage':capability.configured?'Provider configured':'Provider unavailable')+'</span>'+(channel!=='in_app'?'<span>'+(capability.recipientVerified?'Recipient verified':'Recipient not verified')+'</span>':'')+'</div></div>'+button('channel',enabled?'Turn off':channel==='push'?'Subscribe to browser push':'Enable '+CHANNEL_NAMES[channel],'data-recruitment-channel="'+channel+'" data-recruitment-enabled="'+(!enabled)+'" aria-pressed="'+enabled+'" '+(!enabled&&!canEnable||state.busy?'disabled':''),'button '+(enabled?'':'career-primary'))+'</article>';
  }).join('')+'</div><div class="recruitment-contact-verification"><div><h4>Verify a delivery address</h4><p>Verification confirms the recipient. It does not subscribe you to recruitment messages.</p></div><form data-recruitment-form="verify-contact"><label class="recruitment-field"><span>Channel</span><select name="channel"><option value="email">Email verification link</option><option value="sms">SMS verification code</option><option value="whatsapp">WhatsApp verification code</option></select></label><label class="recruitment-field"><span>Email or E.164 mobile number</span><input name="recipient" autocomplete="off" required maxlength="254" placeholder="Your verified delivery address"></label><button class="button" type="submit" '+(state.busy?'disabled':'')+'>Send verification</button></form><details><summary>Confirm a mobile verification code</summary><form data-recruitment-form="check-contact"><label class="recruitment-field"><span>Channel</span><select name="channel"><option value="sms">SMS</option><option value="whatsapp">WhatsApp</option></select></label><label class="recruitment-field"><span>E.164 mobile number</span><input name="recipient" required maxlength="24" placeholder="+91…"></label><label class="recruitment-field"><span>Verification code</span><input name="code" required minlength="4" maxlength="10" autocomplete="one-time-code" inputmode="numeric"></label><button class="button" type="submit" '+(state.busy?'disabled':'')+'>Verify recipient</button></form></details><p class="recruitment-note">External delivery requires configured providers and sender/template approvals. Instagram messaging is unavailable unless an approved workflow is configured. No personal-account bots or speculative reminders are used.</p></div></section>';
 }
 function savedView(){
  return '<section class="recruitment-private-heading"><span class="recruitment-kicker">Your saved technical opportunities</span><h2>Keep the evidence close.</h2><p>Saved notices and official deadlines stay attached to their source. Channels remain off until you explicitly enable them.</p></section>'+(state.saved.length?state.saved.map(saved=>{
   const row=saved.notice||notice(saved.noticeId);if(!row)return '<article class="recruitment-missing-saved"><p>A saved notice is no longer available in the public index. Its vacancy or deadline is not substituted.</p>'+button('remove-saved','Remove saved reference','data-recruitment-id="'+E(saved.noticeId)+'"')+'</article>';
   return noticeCard(row,true)+'<form class="recruitment-saved-reminders" data-recruitment-form="saved-reminders" data-recruitment-id="'+E(saved.noticeId)+'"><span>Reminder offsets for this notice</span>'+[14,7,3,1,0].map(day=>'<label><input type="checkbox" name="reminderDays" value="'+day+'" '+(list(saved.reminderDays).includes(day)?'checked':'')+' '+(!row.deadlineVerified?'disabled':'')+'>'+E(day===0?'Deadline day':day+'d before')+'</label>').join('')+'<button class="button" type="submit" '+(!row.deadlineVerified||state.busy?'disabled':'')+'>Save reminder timing</button><small>'+E(row.deadlineVerified?'Uses the verified official closing time and timezone.':'No verified deadline; no date-based reminders are scheduled.')+'</small></form>';
  }).join(''):C.EmptyState({title:'No saved technical notices',description:'Save an actual indexed notice from the explorer. Historical organization watchlists are managed separately in preferences.',actionHtml:link('recruitment','Explore official notices')}));
 }
 function notificationsView(){
  const rows=list(state.notifications.items);
  return '<section class="recruitment-private-heading recruitment-notification-heading"><div><span class="recruitment-kicker">Notification centre</span><h2>Signals with a source.</h2><p>Only real server-created notifications appear here. Read status, source links and creation times stay explicit.</p></div><div class="recruitment-unread-total"><strong>'+count(state.notifications.unread)+'</strong><span>unread</span></div></section><div class="recruitment-notification-tools">'+link('recruitment-preferences','Alert preferences')+button('retry-private',icon('rotate-ccw')+' Refresh')+'</div>'+(rows.length?'<div class="recruitment-notifications">'+rows.map(row=>'<article class="'+(row.readAt?'is-read':'is-unread')+'"><div class="recruitment-notification-indicator" aria-hidden="true"></div><div><span class="recruitment-kicker">'+E(String(row.kind||'Recruitment notification').replaceAll('_',' '))+'</span><h3>'+E(row.title)+'</h3><p>'+E(row.body)+'</p><div class="recruitment-source-line"><span>'+E(date(row.createdAt,true))+'</span>'+source(row.officialUrl||row.sourceUrl,'Official notice')+(row.noticeId?link('recruitment-detail','Notice details',{noticeId:row.noticeId}):'')+'</div></div><div>'+(row.readAt?'<span class="recruitment-read-label">Read '+E(date(row.readAt))+'</span>':button('read-notification','Mark read','data-recruitment-id="'+E(row.id)+'"'))+'</div></article>').join('')+'</div>':C.EmptyState({title:'No in-app notifications yet',description:state.preferences.channels?.in_app?'Follow relevant technical recruiters or save an actual notice. A verified matching event is required before a notification is created.':'In-app notifications are off. You can explicitly enable them in alert preferences.',actionHtml:link('recruitment-preferences','Review alert preferences')}));
 }
 function privateView(route){
  sync();readParams();const gate=privateGate();
  return '<div class="recruitment-workspace">'+navigation()+statusMessages()+(gate||({ 'recruitment-preferences':preferencesView,'recruitment-saved':savedView,'recruitment-notifications':notificationsView}[route])())+'</div>';
 }
 function statusMessages(){return (state.error?'<div class="recruitment-error" role="alert">'+icon('circle-alert')+'<span>'+E(state.error)+'</span></div>':'')+(state.message?'<p class="recruitment-success" role="status">'+E(state.message)+'</p>':'');}
 function deleteAccountForm(){return '<section class="recruitment-account-delete"><span class="recruitment-kicker">Delete website candidate data</span><h3>Remove your website records</h3><p>This deletes your candidate records on this website, saved notices, preferences and alerts. It does not delete the public research corpus.</p><form data-recruitment-form="delete-account"><label class="recruitment-field"><span>Type DELETE to confirm website-data deletion</span><input name="confirmation" required pattern="DELETE" autocomplete="off" maxlength="6" placeholder="DELETE"></label><button type="submit" class="button recruitment-destructive" '+(state.busy?'disabled':'')+'>Delete all my website candidate data</button></form></section>';}
 function normalizePrivate(data){
  state.profile={...DEFAULT_PROFILE,...(data.profile||{})};state.preferences={...deep(DEFAULT_PREFERENCES),...(data.preferences||{}),channels:{...DEFAULT_PREFERENCES.channels,...(data.preferences?.channels||{})},quietHours:data.preferences?.quietHours?{start:'22:00',end:'07:00',timezone:'Asia/Kolkata',...data.preferences.quietHours}:null};
  for(const key of ['organizationIds','examinationIds','states','routeTypes','reminderDays'])state.preferences[key]=list(state.preferences[key]);
  state.capabilities=data.capabilities||{};state.draft={profile:deep(state.profile),preferences:deep(state.preferences)};
 }
 async function loadCatalog(force=false){
  if(state.publicLoading)return state.publicLoading;if(state.catalogStatus==='ready'&&!force)return;
  state.catalogStatus='loading';
  const task=(async()=>{try{const data=await api('/api/recruitment/catalog');if(!data||!Array.isArray(data.examinations)||!Array.isArray(data.organizations)||!Array.isArray(data.notices))throw Error('The recruitment API returned an incomplete catalogue.');const directory=Array.isArray(data.pathways)&&data.pathways.length?data.pathways:data.examinations.map(entry=>({...list(Recruitment.TECHNICAL_PATHWAYS).find(row=>row.id===entry.id),...entry,organization:entry.organization||data.organizations.find(row=>row.id===entry.organizationId)?.name}));state.catalog={...data,examinations:directory.filter(isRecruitmentTechnical),transport:data.transport||'server_catalog'};state.catalogStatus='ready';state.catalogError='';}catch(error){state.catalogStatus='unavailable';state.catalogError=error?.message||'The recruitment feed could not be loaded.';}})();
  state.publicLoading=task;try{await task;}finally{if(state.publicLoading===task)state.publicLoading=null;}
 }
 async function loadPrivate(force=false){
  const generation=sync(),identity=state.identity;if(!signed()||state.deletedIdentity===identity)return;
  if(state.privateLoading)return state.privateLoading;if(state.privateStatus==='ready'&&!force)return;
  state.privateStatus='loading';
  const task=(async()=>{try{
   const [prefs,saved,notifications]=await Promise.all([api('/api/recruitment/preferences'),api('/api/recruitment/saved'),api('/api/recruitment/notifications')]);
   if(generation!==state.generation||identity!==state.identity||session().user?.id!==identity||!signed())return;
   normalizePrivate(prefs);state.saved=list(saved.items);state.notifications={items:list(notifications.items),unread:notifications.unread??0,total:notifications.total??list(notifications.items).length};state.privateStatus='ready';state.privateError='';
  }catch(error){if(generation===state.generation&&identity===state.identity&&session().user?.id===identity){state.privateStatus='error';state.privateError=error?.message||'Your recruitment records could not be loaded.';}}})();
  state.privateLoading=task;try{await task;}finally{if(state.privateLoading===task)state.privateLoading=null;}
 }
 async function load(route){
  sync();await loadCatalog();
  if(PRIVATE_ROUTES.has(route)||PUBLIC_ROUTES.has(route)&&signed())await loadPrivate();
  if(route==='recruitment-detail'){const id=bridge.params().get('noticeId')||bridge.params().get('notice');if(id&&!notice(id))try{const row=await api('/api/recruitment/notices/'+encodeURIComponent(id));if(row?.id===id)state.noticeCache.set(id,row);}catch{/* No replacement notice or deadline is invented. */}}
 }
 function patchPublic(){
  if(!PUBLIC_ROUTES.has(current()))return;
  const root=typeof document==='undefined'?null:document.getElementById('recruitmentResults');
  if(!root){bridge.render();return;}
  root.innerHTML=statusMessages()+publicOutput(current());root.classList.remove('recruitment-updated');void root.offsetWidth;root.classList.add('recruitment-updated');
  const lens=document.querySelector?.('[data-recruitment-lens]');
  if(!lens)return;
  const data=lensData(),buttons=lens.querySelectorAll('[data-lens-key]');
  if(lens.dataset.field!==data.field||buttons.length!==Object.keys(data.names).length||[...buttons].some(button=>!Object.hasOwn(data.names,button.dataset.lensKey))){
   lens.innerHTML=lensContents(data);lens.dataset.field=data.field;
  }else{
   for(const button of buttons){
    const key=button.dataset.lensKey,n=data.counts.get(key)||0;
    button.style.setProperty('--share',data.rows.length?n/data.rows.length:0);
    button.querySelector('strong').textContent=data.ready?count(n):'—';
    button.setAttribute('aria-pressed',String(data.selected===key));button.disabled=!data.ready;
   }
   lens.querySelector('.recruitment-lens-count').textContent=data.caption;
  }
 }
 async function mutate(operation,message,{preserveDraft=false}={}){
  const generation=sync(),identity=state.identity;if(!signed()||state.deletedIdentity===identity){bridge.navigate('recruitment-preferences');return true;}if(state.busy)return true;
  const retained=preserveDraft&&state.draft?deep(state.draft):null;
  state.busy=true;state.error='';state.message='';bridge.render();
  try{const result=await operation();if(generation!==state.generation||identity!==state.identity||session().user?.id!==identity||!signed())return true;await loadPrivate(true);if(generation!==state.generation||identity!==state.identity||session().user?.id!==identity||!signed())return true;if(retained)state.draft={...retained,preferences:{...retained.preferences,channels:deep(state.preferences.channels)}};if(state.privateStatus==='error')state.error='The change completed, but the updated records could not be confirmed. '+state.privateError;else state.message=typeof message==='function'?message(result):message;}
  catch(error){if(generation===state.generation&&identity===state.identity&&session().user?.id===identity)state.error=error?.message||'The change could not be completed.';}
  finally{if(generation===state.generation&&identity===state.identity&&session().user?.id===identity){state.busy=false;bridge.render();}}
  return true;
 }
 async function follow(kind,id){
  const entry=kind==='organization'?organization(id):examination(id);if(!entry)return false;
  if(!signed()){bridge.navigate('recruitment-preferences',{[kind==='organization'?'followOrg':'followExam']:id});return true;}
  await loadPrivate();if(state.privateStatus!=='ready'){state.error=state.privateError||'Load your account preferences before following this route.';bridge.render();return true;}
  const key=kind==='organization'?'organizationIds':'examinationIds',preferences=deep(state.preferences);preferences[key]=[...new Set([...preferences[key],id])];
  return mutate(()=>api('/api/recruitment/preferences',{method:'PUT',body:{profile:state.profile,preferences}}),'Following '+(kind==='organization'?orgName(entry):labelName(entry))+'. Notification channels were not changed.',{preserveDraft:true});
 }
 function handleInput(event){
  const target=event.target;if(target?.dataset?.recruitmentFilter){const field=target.dataset.recruitmentFilter;if(!Object.hasOwn(DEFAULT_FILTERS,field))return false;state.filters[field]=target.value;state.page=0;if(searchTimer!==null)clearTimeout(searchTimer);searchTimer=setTimeout(()=>{searchTimer=null;patchPublic();},120);return true;}
  const field=target?.dataset?.recruitmentPref;if(!field||!state.draft)return false;
  if(field.startsWith('profile.'))state.draft.profile[field.slice(8)]=target.value;
  else if(['quietStart','quietEnd','timezone'].includes(field)){state.draft.preferences.quietHours??={start:'22:00',end:'07:00',timezone:'Asia/Kolkata'};state.draft.preferences.quietHours[{quietStart:'start',quietEnd:'end',timezone:'timezone'}[field]]=target.value;}
  else state.draft.preferences[field]=target.value;
  return true;
 }
 function handleChange(event){
  const target=event.target;
  if(target?.hasAttribute?.('data-recruitment-quiet')&&state.draft){state.draft.preferences.quietHours=target.checked?{start:'22:00',end:'07:00',timezone:'Asia/Kolkata'}:null;if(typeof document!=='undefined')for(const control of document.querySelectorAll('[data-recruitment-pref]'))if(['quietStart','quietEnd','timezone'].includes(control.dataset.recruitmentPref))control.disabled=!target.checked;return true;}
  if(target?.dataset?.recruitmentFilter){if(searchTimer!==null){clearTimeout(searchTimer);searchTimer=null;}const field=target.dataset.recruitmentFilter;if(!Object.hasOwn(DEFAULT_FILTERS,field))return false;state.filters[field]=target.value;state.page=0;patchPublic();return true;}
  const key=target?.dataset?.recruitmentPrefList;if(key&&state.draft&&['organizationIds','examinationIds','states','routeTypes','reminderDays'].includes(key)){const value=key==='reminderDays'?Number(target.value):target.value,values=state.draft.preferences[key];state.draft.preferences[key]=target.checked?[...new Set([...values,value])]:values.filter(item=>item!==value);return true;}
  return handleInput(event);
 }
 function handleSubmit(event){
  const form=event.target.closest?.('[data-recruitment-form]');if(!form)return false;event.preventDefault();const kind=form.dataset.recruitmentForm;
  if(kind==='filters'){if(searchTimer!==null){clearTimeout(searchTimer);searchTimer=null;}patchPublic();return true;}
  if(!signed()){bridge.navigate('recruitment-preferences');return true;}
  const data=new FormData(form),values=Object.fromEntries(data);
  if(kind==='delete-account'){
   if(values.confirmation!=='DELETE'){state.error='Type DELETE exactly to confirm deletion of your website candidate data.';bridge.render();return true;}
   const generation=sync(),identity=state.identity;if(state.busy||!identity)return true;state.busy=true;state.error='';bridge.render();
   return (async()=>{try{const result=await api('/api/account',{method:'DELETE',body:{confirmation:'DELETE'}});if(result?.deleted!==true)throw Error('Account-data deletion was not confirmed by the server.');if(generation!==state.generation||session().user?.id!==identity)return true;state.deletedIdentity=identity;state.profile={...DEFAULT_PROFILE};state.preferences=deep(DEFAULT_PREFERENCES);state.saved=[];state.notifications={items:[],unread:0,total:0};state.capabilities={};state.draft=null;state.privateStatus='idle';state.message='Website candidate data deleted.';}catch(error){if(generation===state.generation&&session().user?.id===identity)state.error=error?.message||'Website candidate data could not be deleted.';}finally{if(generation===state.generation&&session().user?.id===identity){state.busy=false;bridge.render();}}return true;})();
  }
  if(kind==='preferences'){
   try{const payload=recruitmentPreferencesInput(values,{organizationIds:data.getAll('organizationIds'),examinationIds:data.getAll('examinationIds'),states:data.getAll('states'),routeTypes:data.getAll('routeTypes'),reminderDays:data.getAll('reminderDays')});payload.profile={...state.profile,...payload.profile};payload.preferences.channels=deep(state.preferences.channels);return mutate(()=>api('/api/recruitment/preferences',{method:'PUT',body:payload}),'Recruitment profile and preferences saved. Delivery channels were not changed.');}
   catch(error){state.error=error.message;bridge.render();return true;}
  }
  if(kind==='saved-reminders')return mutate(()=>api('/api/recruitment/saved',{method:'POST',body:{noticeId:form.dataset.recruitmentId,reminderDays:data.getAll('reminderDays').map(Number)}}),'Saved notice reminder timing updated.');
  if(kind==='verify-contact')return mutate(async()=>{const result=await api('/api/recruitment/contact/verify',{method:'POST',body:{channel:values.channel,recipient:values.recipient}});if(result?.accepted!==true&&result?.status!=='accepted')throw Error(result?.message||'The verification request was not confirmed. No channel was enabled.');return result;},result=>result?.message||'Verification request accepted. Check the chosen recipient; notification consent remains separate.',{preserveDraft:true});
  if(kind==='check-contact')return mutate(async()=>{const result=await api('/api/recruitment/contact/check',{method:'POST',body:{channel:values.channel,recipient:values.recipient,code:values.code}});if(result?.verified!==true&&result?.status!=='verified')throw Error(result?.message||'Recipient verification has not been confirmed. No channel was enabled.');return result;},'Recipient verification completed. Enable the chosen channel separately to subscribe.',{preserveDraft:true});
  return false;
 }
 function handleClick(event){
  const target=event.target.closest?.('[data-recruitment-action]'),action=target?.dataset?.recruitmentAction,id=target?.dataset?.recruitmentId;if(!action)return false;
  if(action==='lens-mode'){
   const mode=target.dataset.lensMode;if(!['routeType','status'].includes(mode)||current()!=='recruitment')return false;
   distribution=mode;patchPublic();
   globalThis.document?.querySelector?.('[data-lens-mode="'+mode+'"]')?.focus({preventScroll:true});return true;
  }
  if(action==='lens-filter'){
   const {field,ready,names}=lensData(),key=target.dataset.lensKey;
   if(!ready||!Object.hasOwn(names,key))return false;
   state.filters[field]=state.filters[field]===key?'all':key;state.page=0;
   const select=globalThis.document?.querySelector?.('[data-recruitment-filter="'+field+'"]');
   if(select)select.value=state.filters[field];patchPublic();
   const active=globalThis.document?.querySelectorAll?.('[data-lens-key]')||[];
   for(const button of active)if(button.dataset.lensKey===key)button.focus({preventScroll:true});
   return true;
  }
  if(action==='finish-signout'){
   if(state.busy)return true;state.busy=true;state.error='';bridge.render();
   return (async()=>{try{await api(session().capabilities?.credentialAuth?'/api/auth/logout':'/api/dev/logout',{method:'POST',body:{}});await bridge.refreshSession?.();sync();bridge.navigate('recruitment');}catch(error){state.error=error?.message||'Sign-out could not be completed. Try again.';}finally{state.busy=false;bridge.render();}return true;})();
  }
  if(action==='clear-filters'){if(searchTimer!==null){clearTimeout(searchTimer);searchTimer=null;}state.filters={...DEFAULT_FILTERS};bridge.render();return true;}
  if(action==='compare-exam'){if(!examination(id))return false;state.error='';if(state.selected.includes(id))state.selected=state.selected.filter(value=>value!==id);else if(state.selected.length<3)state.selected.push(id);else state.error='Compare up to three technical routes. Remove one before adding another.';patchPublic();return true;}
  if(action==='page'){const delta=Number(target.dataset.recruitmentDelta);if(![-1,1].includes(delta))return false;state.page=Math.max(0,state.page+delta);patchPublic();return true;}
  if(action==='clear-comparison'){state.selected=[];state.error='';patchPublic();return true;}
  if(action==='refresh-catalog')return loadCatalog(true).then(()=>bridge.render());
  if(action==='retry-private')return loadPrivate(true).then(()=>bridge.render());
  if(action==='follow-exam')return follow('examination',id);
  if(action==='follow-organization')return follow('organization',id);
  if(action==='save-notice'){const row=notice(id);if(!row)return false;return mutate(()=>api('/api/recruitment/saved',{method:'POST',body:{noticeId:id,reminderDays:row.deadlineVerified?list(state.preferences.reminderDays):[]}}),'Notice saved. Deadline reminders require a verified deadline and an enabled channel.');}
  if(action==='remove-saved')return mutate(()=>api('/api/recruitment/saved/'+encodeURIComponent(id),{method:'DELETE'}),'Saved opportunity removed.');
  if(action==='read-notification')return mutate(()=>api('/api/recruitment/notifications',{method:'PATCH',body:{id,read:true}}),'Notification marked read.');
  if(action==='delete-preferences')return mutate(()=>api('/api/recruitment/preferences',{method:'DELETE'}),'Recruitment profile and preferences deleted. Channels are off.');
  if(action==='channel'){
   const channel=target.dataset.recruitmentChannel,enabled=target.dataset.recruitmentEnabled==='true';if(!CHANNELS.includes(channel))return false;
   if(channel==='in_app'){const preferences={...deep(state.preferences),channels:{...state.preferences.channels,in_app:enabled}};return mutate(()=>api('/api/recruitment/preferences',{method:'PUT',body:{profile:state.profile,preferences}}),enabled?'In-app recruitment notifications enabled.':'In-app recruitment notifications turned off.',{preserveDraft:true});}
   if(channel==='push'&&enabled)return mutate(()=>subscribeRecruitmentPush(bridge),'Browser push subscription and explicit consent saved.',{preserveDraft:true});
   return mutate(async()=>{const result=await api('/api/recruitment/consent',{method:'PUT',body:{channel,enabled}});if(channel==='push'&&!enabled)try{await api('/api/recruitment/push/subscription',{method:'DELETE'});if(typeof navigator!=='undefined'&&navigator.serviceWorker){const registration=await navigator.serviceWorker.getRegistration('/');const subscription=await registration?.pushManager?.getSubscription();await subscription?.unsubscribe();}}catch{/* Server opt-out is already persisted; browser cleanup is best-effort. */}return result;},enabled?CHANNEL_NAMES[channel]+' subscription enabled.':CHANNEL_NAMES[channel]+' subscription turned off.',{preserveDraft:true});
  }
  return false;
 }
 return {renderers:Object.fromEntries([...PUBLIC_ROUTES,...PRIVATE_ROUTES].map(route=>[route,()=>PUBLIC_ROUTES.has(route)?publicView(route):privateView(route)])),names:{recruitment:'Technical Recruitment', 'technical-exams':'Technical Examinations',recruiters:'Technical Organizations','recruitment-detail':'Recruitment Notice','recruitment-preferences':'Recruitment Preferences','recruitment-saved':'Saved Opportunities','recruitment-notifications':'Recruitment Notifications'},descriptions:{recruitment:'Discover technical recruitment pathways, verified notices and exact post criteria.','technical-exams':'Technical routes only; source verification and post eligibility remain distinct.',recruiters:'Organizations to monitor, without implying current recruitment.','recruitment-detail':'Read official dates, source evidence and individual-post criteria.','recruitment-preferences':'Manage your qualification context, watchlists and explicit delivery-channel consent.','recruitment-saved':'Owned saved notices and verified-deadline reminders.','recruitment-notifications':'Real in-app recruitment events, read status and source links.'},load,handleInput,handleChange,handleSubmit,handleClick,afterRender(){},resetUser(){state.identity=null;state.generation++;state.privateStatus='idle';state.privateLoading=null;state.profile={...DEFAULT_PROFILE};state.preferences=deep(DEFAULT_PREFERENCES);state.capabilities={};state.saved=[];state.notifications={items:[],unread:0,total:0};state.draft=null;state.message='';state.error='';state.busy=false;},getSnapshot(){return {catalogStatus:state.catalogStatus,privateStatus:state.privateStatus,filters:{...state.filters},selected:[...state.selected],profile:{...state.profile},preferences:deep(state.preferences),draft:state.draft?deep(state.draft):null,saved:deep(state.saved),notifications:deep(state.notifications),message:state.message,error:state.error};}};
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
const html=readFileSync(new URL('../src/Index.html',import.meta.url),'utf8');
const statuses=['Backlog','To Do','In Progress','Waiting','Blocked','Under Review','Testing','Rework','Completed','Cancelled'];
const streams=['PMS Monthly Operations','New Joiner KRA','KRA Mapping','PMS Application','Recruitment CRM','LMS Development','Policy Management','Organizational KPI','Daily PMS Compliance','General Tasks'];
const tasks=[{id:'synthetic-a',title:'Synthetic roadmap item',stream:'LMS Development',owner:'',priority:'Medium',status:'Backlog',due:'2027-01-31',originalDue:'2027-01-31',blocker:'',nextAction:'Review',version:'1'},{id:'synthetic-b',title:'Synthetic assigned item',stream:'General Tasks',owner:'admin@example.test',priority:'High',status:'In Progress',due:'2027-02-01',originalDue:'2027-02-01',blocker:'',nextAction:'Review',version:'1'}];
async function open(browser,role,width=1366){
 const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const user={email:'admin@example.test',role};
 const payload={user,users:[user.email],streams,statuses,tasks:role==='Team Lead'?tasks.filter(t=>t.owner===user.email):tasks,...(role==='Team Lead'?{}:{orgSummary:{mapped:10,propagated:8}})};
 const ops={user,date:'2026-12-09',availableMonths:['2026-11'],stages:['KRA Set','Approved'],snapshots:[{date:'0000-00-02',counts:[10,2],total:13}],org:[{owner:'Synthetic owner',mapped:10,propagated:8}],checks:[{name:'Synthetic check',status:'Pending',evidence:'',actor:''}]};
 const api={listTasks:payload,operations:ops,workflowBoard:{user,users:payload.users,templates:{'LMS Development':['Review']},items:tasks.map(t=>({...t,milestones:[],reference:'',department:''}))},userDirectory:{actor:user.email,owner:user.email,users:[{...user,open:1,completed:0,lastVisit:''}],pendingOwners:[]},adminProfiles:{profiles:[],streams},rolePolicy:{roles:['Owner','Admin','Member','Viewer'],permissions:[['View workspace',true,true,true,true]]},adminAuditLog:[],taskDetails:{subtasks:[],comments:[]},taskAttachments:[]};
 Object.assign(api,{
  onboardingReadiness:{date:'2026-12-09',accounts:[{email:user.email,role,profileReady:false,manager:'',lastVisit:''}],groups:[{stream:'LMS Development',open:1,unassigned:1,unverified:0,missingDue:0,overdue:0}],pending:[],tasks:tasks.map(t=>({...t,ownerVerified:!!t.owner}))},
  commitments:{date:'2026-12-09',items:[{id:'c1',taskId:'synthetic-b',owner:user.email,description:'Synthetic commitment',status:'Open'}]},
  timelineData:{today:'2026-12-09',items:tasks.map(t=>({...t,start:'2026-12-01',startBasis:'Planned',done:0,total:2}))},
  workloadReport:{date:'2026-12-09',rows:[{owner:user.email,open:1,dueToday:0,overdue:0,blocked:0,completed:0}],...(role==='Admin'?{quality:{total:2,open:2,unassigned:1,unverified:0,missingDue:0,missingNext:0,duplicateGroups:0,duplicateRecords:0,candidates:[]}}:{})},
  managementReport:{from:'2026-12-01',to:'2026-12-09',today:'2026-12-09',rows:[{owner:user.email,open:1,overdue:0,due:1,onTime:0,unknownClosure:0,commitments:1,commitDone:0,age0to7:0,age8to15:1,age16to30:0,age31plus:0,unknownAge:0}]},
  workspaceConfig:{streams,templates:{'LMS Development':['Review'],'New Joiner KRA':['Map'],'KRA Mapping':['Review'],'Policy Management':['Approve']}},
  notificationSettings:{enabled:false,escalationDays:3,escalationEmail:'',recipients:[]},
  dailyReview:{date:'2026-12-09',tasks:[],decisions:[]},
  taskHistory:[],
  changeSubtask:{subtasks:[{id:'s1',title:'Synthetic milestone',done:true}],comments:[]},
  addComment:{subtasks:[],comments:[{author:user.email,date:'2026-12-09',text:'Synthetic old task comment'}]},
  saveCompliance:ops
 });
 api.workflowBoard.templates=api.workspaceConfig.templates;
 const mock='<script>window.__testResponses='+JSON.stringify(api)+';('+function(){
  function rpc(ok,fail){return new Proxy({}, {get(target,name){if(name==='withSuccessHandler')return handler=>rpc(handler,fail);if(name==='withFailureHandler')return handler=>rpc(ok,handler);return (...args)=>{(window.__testCalls??=[]).push(name);return setTimeout(()=>{if(name==='changeSubtask'&&args[1]){const d=window.__testResponses.taskDetails,s=d.subtasks.find(x=>x.id===args[1]);if(!s||String(args[4])!==String(s.version||'0'))return fail({message:'Subtask changed; refresh'});s.done=args[3]===true;s.version=String(Number(s.version||0)+1);return ok(structuredClone(d));}if(name==='saveTeamUser'&&args[2]){const d=window.__testResponses.userDirectory,identity=args[2];let u=d.users.find(x=>x.email===args[0]);if(!u){u={email:args[0],role:args[1],open:0,completed:0,lastVisit:''};d.users.push(u);}Object.assign(u,identity);const p=window.__testResponses.listTasks;p.userNames={...(p.userNames||{}),[u.email]:u.name};if(p.user.email===u.email)Object.assign(p.user,identity);return ok(d.users);}if(name==='listTasks'&&window.__testDeny)return fail({message:'Access denied'});if(name==='moveBoardTask'){const d=window.__testResponses.listTasks,source=d.tasks.find(t=>t.id===args[0]),target=d.tasks.find(t=>t.id===args[1]);if(!source||!target||source.stream!==target.stream)return fail({message:'Tasks must belong to the same project'});const versions=d.boardOrderVersions??={};if((versions[source.stream]||'0')!==args[3])return fail({message:'Board order changed; refresh'});const ordered=d.tasks.filter(t=>t.stream===source.stream).sort((a,b)=>(a.manualRank??0)-(b.manualRank??0)).filter(t=>t.id!==source.id);ordered.splice(ordered.indexOf(target)+(args[2]?0:1),0,source);ordered.forEach((t,i)=>t.manualRank=i);versions[source.stream]=String(Number(args[3])+1);return ok({version:versions[source.stream]});}if(name==='quickCreateTask'){const d=window.__testResponses.listTasks;d.tasks.push({id:'synthetic-created-inline',stream:args[0],title:args[1],owner:args[2],due:args[3],priority:args[4],status:'Backlog',version:'1',nextAction:'',blocker:''});return ok({id:'synthetic-created-inline'});}if(name==='boardSubtaskDetails')return ok(Object.fromEntries(args[0].map(id=>[id,structuredClone(window.__testResponses.taskDetails)])));if(name==='projectRules')return ok(window.__testProjectRules||{config:{dueSoon:false,dueDays:3,overdue:false,blocked:false,subtasksReady:false,prerequisitesReady:false,closureReady:false},version:'0',canConfigure:window.__testResponses.listTasks.user.role==='Admin'});if(name==='saveProjectRules'){window.__testProjectRules={config:args[2],version:'1',canConfigure:true};return ok(window.__testProjectRules);}if(name==='previewProjectRules'){const config=args[1]||window.__testProjectRules?.config||{};return ok({today:'2026-12-09',scope:'Project scope',mode:'advisory',rules:config.overdue?[{id:'overdue',label:'Overdue tasks',count:1,matches:[{id:'synthetic-a',title:'Synthetic roadmap item',owner:'',status:'Backlog',due:'2026-12-08'}]}]:[]});}if(name==='projectTemplateCatalog')return ok([{id:'blank',name:'Blank project',description:'Empty board',phases:[],columns:[],tasks:[]},{id:'application',name:'Application development',description:'Build an application',phases:['Requirements','Development'],columns:[{name:'Module',type:'Text',options:[]}],tasks:[{title:'Confirm requirements',phase:'Requirements',subtasks:['Approve scope'],depends:[]}]}]);if(name==='createProjectFromTemplate'){const d=window.__testResponses.listTasks;if(d.streams.includes(args[0]))return fail({message:'Project already exists'});d.streams.push(args[0]);(d.projectPhases??={})[args[0]]=args[1]==='application'?['Requirements','Development']:[];if(args[1]==='application'&&args[2])d.tasks.push({id:'synthetic-new-project-task',title:'Confirm requirements',stream:args[0],phase:'Requirements',owner:'',priority:'High',status:'Backlog',due:'',version:'1'});return ok({stream:args[0]});}if(name==='saveBoardView'){const d=window.__testResponses.listTasks;(d.savedViews??=[]).push({id:'synthetic-view-'+d.savedViews.length,stream:args[0],name:args[1],config:args[2]});return ok(structuredClone(d.savedViews));}if(name==='deleteBoardView'){const d=window.__testResponses.listTasks;d.savedViews=(d.savedViews||[]).filter(v=>v.id!==args[0]);return ok(structuredClone(d.savedViews));}if(name==='addBoardColumn'){const d=window.__testResponses.listTasks,col={id:'synthetic-col',name:args[1].name,type:args[1].type,options:args[1].options};((d.boardColumns??={})[args[0]]??=[]).push(col);return ok({id:col.id});}if(name==='setBoardValue'){const d=window.__testResponses.listTasks,t=d.tasks.find(t=>t.id===args[0]);if(!t||t.version!==args[1])return fail({message:'Task changed; refresh'});(t.customValues??={})[args[2]]=args[3];t.version=String(Number(t.version)+1);return ok({saved:true});}if(name==='saveSubtaskDetails'){const d=window.__testResponses,s=d.taskDetails.subtasks.find(x=>x.id===args[0]);if(!s||s.version!==args[1])return fail({message:'Subtask changed; refresh'});Object.assign(s,args[2],{done:args[2].status==='Done',version:String(Number(s.version)+1)});d.listTasks.mySubtasks=s.owner===d.listTasks.user.email?[{...s,parentId:'synthetic-a',parentTitle:'Synthetic roadmap item'}]:[];return ok({saved:true});}if(name==='setTaskDependencies'){const tasks=window.__testResponses.listTasks.tasks,t=tasks.find(t=>t.id===args[0]);if(!t||t.version!==args[1])return fail({message:'Task changed; refresh'});t.dependencies=args[2].map(id=>{const p=tasks.find(x=>x.id===id);return {id,title:p.title,status:p.status,due:p.due,sequenceRisk:!!(p.due&&t.due&&p.due>t.due)}});t.version=String(Number(t.version)+1);return ok({saved:true});}if(name==='saveProjectPhases'){const d=window.__testResponses.listTasks;(d.projectPhases??={})[args[0]]=args[1];return ok({saved:true});}if(name==='setTaskPhase'||name==='quickTaskEdit'){const task=window.__testResponses.listTasks.tasks.find(t=>t.id===args[0]);if(!task||task.version!==args[1])return fail({message:'Task changed; refresh'});if(name==='setTaskPhase')task.phase=args[2];else{if(args[2]==='due'&&!args[4])return fail({message:'Due date revision reason required'});task[args[2]]=args[3];}task.version=String(Number(task.version)+1);return ok({saved:true});}if(name==='moveTask'){const task=window.__testResponses.listTasks.tasks.find(t=>t.id===args[0]);if(!task||task.version!==args[1])return fail({message:'Task changed; refresh'});if(args[2]==='Blocked')return fail({message:'Dependency required'});task.status=args[2];task.version=String(Number(task.version)+1);return ok({id:task.id});}if(Object.hasOwn(window.__testResponses,name)){const response=structuredClone(window.__testResponses[name]);if(name==='operations'&&args[0]!=='2026-11')response.snapshots=[];ok(response);}else{fail({message:'Unexpected test RPC '+name});}},window.__testDelay||0);};}});}
  window.google={script:{run:rpc(()=>{},()=>{})}};
 }.toString()+')();</script>';
 await page.setContent(html.replace('<script>',mock+'<script>'));
 try{await page.locator('#board .task-row').first().waitFor({timeout:8000});assert.equal(await page.locator('#taskHeading').innerText(),'All tasks');assert.deepEqual(errors,[]);}
 catch(e){throw Error('Dashboard did not initialize: '+e.message+' | JS errors: '+errors.join('; ')+' | visible content: '+(await page.locator('body').innerText()).slice(0,1500));}
 return {page,errors};
}
async function visit(page,label){
 const nav=page.locator('#nav');
 async function main(name){if(!(await nav.isVisible()))await page.locator('#navToggle').click();if(['Overview','PMS Operations','Reports','Administration'].includes(name)&&!(await nav.locator('#toolsNav').evaluate(n=>n.open)))await nav.locator('#toolsNav summary').click();await nav.getByRole('button',{name,exact:true}).click();}
 const primary={'Team Board':'All tasks','Overview':'Overview','My Workspace':'My Workspace','Projects':'All projects','PMS Operations':'PMS Operations','Reports':'Reports','Administration':'Administration'};
 if(primary[label]){await main(primary[label]);return;}
 if(['Calendar','Daily commitments'].includes(label)){await main('My Workspace');await page.locator('#workspaceContext').getByRole('button',{name:label,exact:true}).click();return;}
 if(['PMS Review','Organizational KPI','Compliance','New Joiners','KRA Mapping'].includes(label)){await main('PMS Operations');await page.locator('#overviewContent').getByRole('button',{name:label,exact:true}).click();return;}
 if(['Team workload','Management reports'].includes(label)){await main('Reports');await page.locator('#overviewContent').getByRole('button',{name:label,exact:true}).click();return;}
 if(['User Management','Workspace settings','Private data import','Notifications','Audit logs'].includes(label)){await main('Administration');await page.locator('#overviewContent').getByRole('button',{name:label,exact:true}).click();return;}
 await main('All projects');
 const hub=page.locator('#overviewContent');
 if(label==='Project timeline'){await hub.getByRole('button',{name:'All project timeline',exact:true}).click();return;}
 if(label==='Custom workflows'){await hub.getByRole('button',{name:label,exact:true}).click();return;}
 const stream=label==='LMS Roadmap'?'LMS Development':label==='Policies'?'Policy Management':label;
 if(['LMS Roadmap','Policies'].includes(label)){await hub.locator('.project-card').filter({has:page.getByRole('button',{name:stream,exact:true})}).getByRole('button',{name:'Workflow details',exact:true}).click();}
 else await hub.getByRole('button',{name:stream,exact:true}).click();
}
async function openBoardSetting(page,name){const menu=page.locator('#workspaceContext .board-more');if(!(await menu.evaluate(n=>n.open)))await menu.locator('summary').click();await menu.getByRole('button',{name,exact:true}).click();}
async function capture(page,name){mkdirSync('test-results/ui',{recursive:true});await page.screenshot({path:'test-results/ui/'+name+'.png',animations:'disabled'});}
test('admin desktop: dashboard, tasks, filters, drawer, user management and operations',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 await visit(page,'Team Board');
 await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).waitFor();
 await page.locator('#owner').selectOption('__unassigned__');
 assert.equal(await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).count(),0);
 await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).click();await page.locator('#editor').waitFor({state:'visible'});await page.locator('#close').click();
 await visit(page,'User Management');await page.getByText('Employee profiles',{exact:true}).waitFor();await page.getByText('Roles and permissions',{exact:true}).waitFor();
 await visit(page,'PMS Review');await page.getByText('Stage-wise review progress',{exact:true}).waitFor();
 assert.equal(await page.locator('#opsMonth').inputValue(),'2026-11');await visit(page,'Calendar');assert.notEqual(await page.locator('#opsMonth').inputValue(),'2026-11');await visit(page,'PMS Review');assert.equal(await page.locator('#opsMonth').inputValue(),'2026-11');
 await visit(page,'LMS Roadmap');await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).waitFor();
 assert.deepEqual(errors,[]);await page.close();}finally{await browser.close();}
});
test('member mobile: admin actions hidden and navigation remains usable',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Member',390);
 assert.equal(await page.locator('[data-page="users"]').evaluate(n=>n.hidden),true);assert.equal(await page.locator('[data-page="reports"]').evaluate(n=>n.hidden),true);
 await visit(page,'My Workspace');await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).count(),0);
 assert.equal(await page.locator('#add').isVisible(),false);assert.deepEqual(errors,[]);await page.close();}finally{await browser.close();}
});

test('Team Lead interface hides organization-wide operations and administration',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Team Lead');
 for(const route of ['users','reports','pms','org','checks','audit'])assert.equal(await page.locator('[data-page="'+route+'"]').evaluate(n=>n.hidden),true);
 await visit(page,'Team Board');
 await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).count(),0);
 assert.equal(await page.locator('#add').isVisible(),false);
 await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).click();
 assert.equal(await page.locator('#save').isVisible(),true);
 assert.equal(await page.locator('#form [name="owner"]').isDisabled(),true);
 assert.equal(await page.locator('#form [name="due"]').isDisabled(),true);assert.equal(await page.locator('#form [name="stream"]').isDisabled(),true);
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('responsive shell has stable geometry, independently scrollable navigation and no page-level horizontal overflow',async()=>{
 const browser=await chromium.launch({headless:true});try{
 for(const width of [1440,1024,768,390]){
  const {page,errors}=await open(browser,'Admin',width);
  const desktop=width>1000;
  const header=await page.locator('header').boundingBox(),main=await page.locator('#taskPage').boundingBox();
  assert.ok(header&&main);assert.ok(Math.abs(header.x-main.x)<=1);assert.ok(Math.abs(header.y+header.height-main.y)<=1);
  if(desktop){const nav=await page.locator('#nav').boundingBox();assert.ok(nav);assert.equal(nav.x,0);assert.equal(nav.y,0);assert.ok(Math.abs(nav.x+nav.width-main.x)<=1);assert.ok(Math.abs(nav.height-900)<=1);}
  else{assert.equal(await page.locator('#navToggle').getAttribute('aria-expanded'),'false');assert.equal(await page.locator('#nav').isVisible(),false);}
  await capture(page,'overview-'+width);
  await visit(page,'Team Board');await page.locator('.worktable').first().waitFor();
  const nextMain=await page.locator('#taskPage').boundingBox();assert.ok(Math.abs(nextMain.x-main.x)<=1);assert.ok(Math.abs(nextMain.y-main.y)<=1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(await page.evaluate(()=>{const m=document.querySelector('#taskPage');return m.scrollWidth<=m.clientWidth+2}),true);
  await capture(page,'tasks-'+width);
  const checkbox=page.locator('[data-task-id]').first();const pos=await page.locator('.worktable').first().boundingBox();await checkbox.check();assert.equal(await checkbox.isChecked(),true);assert.equal(await checkbox.evaluate(n=>n===document.activeElement),true);const after=await page.locator('.worktable').first().boundingBox();assert.ok(Math.abs(pos.y-after.y)<=1);await checkbox.uncheck();
  if(!desktop){assert.equal(await page.locator('#navToggle').getAttribute('aria-expanded'),'false');await page.locator('#navToggle').click();await page.locator('#nav').waitFor({state:'visible'});await capture(page,'navigation-'+width);await page.keyboard.press('Escape');assert.equal(await page.locator('#navToggle').getAttribute('aria-expanded'),'false');}
  else{await page.locator('#navToggle').click();assert.equal(await page.locator('#nav').isVisible(),false);await page.locator('#navToggle').click();assert.equal(await page.locator('#nav').isVisible(),true);}
  assert.deepEqual(errors,[]);await page.close();
 }
 }finally{await browser.close();}
});

test('mobile task cards and compact filters remain usable',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',390);
 await visit(page,'Team Board');
 assert.equal(await page.locator('#filterDisclosure').evaluate(n=>n.open),false);
 assert.equal(await page.locator('#search').isVisible(),false);
 assert.equal(await page.locator('.task-row').first().evaluate(n=>getComputedStyle(n).display),'grid');
 const card=await page.locator('.task-row').first().boundingBox();assert.ok(card&&card.y<480,'First task should appear in the first half of the viewport');
 await page.locator('#filterDisclosure summary').click();await page.locator('#owner').selectOption('__unassigned__');
 assert.match(await page.locator('#filterCount').innerText(),/1 active/);
 assert.equal(await page.locator('.task-row').count(),1);
 await page.locator('#filterDisclosure summary').click();
 await page.locator('.task-row .linkbtn').first().click();await page.locator('#editor').waitFor({state:'visible'});
 await page.locator('#close').click();await capture(page,'mobile-filtered-cards');
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('refresh preserves current operational content until the new response arrives',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await visit(page,'PMS Review');await page.getByText('Stage-wise review progress',{exact:true}).waitFor();
 await page.evaluate(()=>window.__testDelay=500);
 const before=await page.locator('#opsBody').innerText();
 await page.locator('#opsRefresh').click();
 assert.equal(await page.locator('#opsBody').getAttribute('aria-busy'),'true');
 assert.equal(await page.locator('#opsBody').innerText(),before);
 await page.locator('#opsRefresh').waitFor({state:'visible'});
 await page.waitForFunction(()=>document.querySelector('#opsBody').getAttribute('aria-busy')==='false');
 assert.equal(await page.locator('#opsBody').innerText(),before);
 await capture(page,'pms-review-1440');
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('all navigation destinations render for administrator at desktop and mobile widths',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const routes=[
 ['Overview','#overviewContent .metric'],['My Workspace','#board .task-row'],['Team Board','#board .task-row'],
 ['Calendar','.calendar-grid'],['Daily commitments','#opsBody article'],
 ['PMS Review','#opsBody .metric'],['New Joiners','#opsBody .metric'],['KRA Mapping','#opsBody .metric'],['Organizational KPI','#opsBody .metric'],['Compliance','#opsBody article'],
 ['PMS Application','#board .empty'],['Recruitment CRM','#board .empty'],['LMS Roadmap','#opsBody .worktable'],['Policies','#opsBody .metric'],['Project timeline','.timeline-grid'],['Custom workflows','#opsBody select'],
 ['Team workload','#opsBody table'],['Management reports','#opsBody .metric'],['User Management','#opsBody .worktable'],['Workspace settings','#opsBody form'],['Private data import','#opsBody textarea'],['Notifications','#opsBody form'],['Audit logs','#opsBody .empty']];
 for(const width of [1440,390]){
  const {page,errors}=await open(browser,'Admin',width);await page.evaluate(()=>{window.__testDelay=40});
  for(const [name,selector] of routes){
   await visit(page,name);await page.locator(selector).first().waitFor({timeout:5000});
   await page.waitForFunction(()=>document.querySelector('#operationsPage').hidden||document.querySelector('#opsBody').getAttribute('aria-busy')!=='true');
   const active=page.locator('main:not([hidden])');assert.equal(await active.count(),1);
   assert.equal(await active.evaluate(n=>n.scrollWidth<=n.clientWidth+2),true,name+' overflows '+width);
   assert.deepEqual(errors,[],name+' JavaScript error');
   await capture(page,'audit-'+width+'-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'));
  }await page.close();
 }
 }finally{await browser.close();}
});
test('late task comment response cannot overwrite another task drawer',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const {page,errors}=await open(browser,'Admin');await visit(page,'Team Board');
 await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).click();
 await page.locator('#attachmentList').getByText('No linked documents.').waitFor();
 await page.evaluate(()=>window.__testDelay=600);
 await page.locator('#commentText').fill('Synthetic comment');await page.locator('#commentAdd').click();
 await page.locator('#close').click();await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).click();
 await page.locator('#commentText').fill('Unsaved comment for second task');
 await page.waitForTimeout(800);
 assert.equal(await page.locator('#commentText').inputValue(),'Unsaved comment for second task');
 assert.equal(await page.locator('#comments').getByText('Synthetic old task comment').count(),0);
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});
test('Viewer cannot edit task or access administration',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const {page,errors}=await open(browser,'Viewer');await visit(page,'Team Board');
 assert.equal(await page.locator('#add').isVisible(),false);
 assert.equal(await page.locator('[data-page="users"]').evaluate(n=>n.hidden),true);
 await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).click();
 assert.equal(await page.locator('#save').isVisible(),false);
 assert.equal(await page.locator('#form [name="title"]').isDisabled(),true);
 assert.equal(await page.locator('#commentAdd').isDisabled(),true);
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('overview avoids redundant operations RPC and admin data readiness links filter open tasks',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const {page,errors}=await open(browser,'Admin');await visit(page,'Overview');
 assert.match(await page.locator('#overviewContent .attention-summary').innerText(),/8 \/ 10 propagated/);
 assert.equal(await page.evaluate(()=>window.__testCalls.filter(n=>n==='operations').length),0);
 await visit(page,'Team workload');await page.getByText('Data readiness',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Review unassigned',exact:true}).click();
 assert.equal(await page.locator('#attentionFilter').inputValue(),'unassigned');
 assert.equal(await page.locator('.task-row').count(),1);
 await visit(page,'Overview');assert.equal(await page.evaluate(()=>window.__testCalls.filter(n=>n==='operations').length),0);
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('admin onboarding review renders private task mapping export',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 await visit(page,'User Management');await page.getByText('Team onboarding readiness',{exact:true}).waitFor();
 await page.getByText('Workstream assignment review',{exact:true}).waitFor();
 const button=page.getByRole('button',{name:'Export task mapping CSV',exact:true});
 const [download]=await Promise.all([page.waitForEvent('download'),button.click()]);
 assert.match(download.suggestedFilename(),/^pms-task-ownership-review-/);
 const csv=readFileSync(await download.path(),'utf8');assert.match(csv,/proposed_google_login/);assert.match(csv,/synthetic-a/);
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('seven primary destinations, project grouping and contextual views keep a single project scope',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 assert.equal(await page.locator('#nav [data-page]:visible').count(),3);assert.equal(await page.locator('#projectNav button').count(),streams.length);
 await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 assert.equal(await page.locator('#taskHeading').innerText(),'LMS Development');
 assert.equal(await page.locator('#board .task-row').count(),1);
 assert.equal(await page.locator('#board .board-group-heading').count(),1);
 assert.equal(await page.locator('#stream').isDisabled(),true);
 await page.locator('#clearFilters').click();assert.equal(await page.locator('#board .task-row').count(),1);
 await page.locator('#groupBy').selectOption('none');assert.equal(await page.locator('#board .board-group-heading').count(),0);
 await page.locator('#layout').click();assert.equal(await page.locator('#board .task').count(),1);
 await page.locator('#workspaceContext').getByRole('button',{name:'Timeline',exact:true}).click();await page.locator('.timeline-grid').waitFor();
 assert.equal(await page.locator('.timeline-grid').getByRole('button',{name:'Synthetic assigned item',exact:true}).count(),0);
 await page.locator('#opsContext').getByRole('button',{name:'Calendar',exact:true}).click();await page.locator('.calendar-grid').waitFor();
 await page.locator('#opsMonth').fill('2027-01');await page.locator('.calendar-grid').getByRole('button',{name:'Synthetic roadmap item',exact:true}).waitFor();
 await page.locator('#opsContext').getByRole('button',{name:'Task board',exact:true}).click();await page.locator('#add').click();
 assert.equal(await page.locator('#form [name="stream"]').inputValue(),'LMS Development');await page.locator('#close').click();
 await capture(page,'project-board-1440');assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('project subtasks expand within the board and use existing task mutation endpoint',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 const toggle=page.getByRole('button',{name:'Expand subtasks for Synthetic roadmap item',exact:true});await toggle.click();await page.getByText('No subtasks yet.',{exact:true}).waitFor();
 await page.getByRole('textbox',{name:'New subtask for Synthetic roadmap item',exact:true}).fill('Synthetic milestone');await page.getByRole('button',{name:'Add subtask',exact:true}).click();
 await page.getByRole('checkbox',{name:'Synthetic milestone',exact:true}).waitFor();assert.equal(await page.locator('.project-subtask-row').count(),1);await toggle.click();assert.equal(await page.locator('.project-subtask-row').count(),0);
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('project status quick edit enforces server validation and supports owner and priority groups',async()=>{
 const browser=await chromium.launch({headless:true});try{
  const {page,errors}=await open(browser,'Admin');await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
  await page.locator('#groupBy').selectOption('owner');assert.match(await page.locator('.board-group-heading').innerText(),/Unassigned/);
  await page.locator('#groupBy').selectOption('priority');assert.match(await page.locator('.board-group-heading').innerText(),/Medium/);
  await page.locator('#groupBy').selectOption('status');
  const status=page.getByRole('combobox',{name:'Change status for Synthetic roadmap item',exact:true});
  await status.selectOption('In Progress');await page.waitForFunction(()=>document.querySelector('.inline-status')?.value==='In Progress');
  assert.match(await page.locator('.board-group-heading').innerText(),/In Progress/);
  await status.selectOption('Blocked');await page.getByText('Dependency required — open task details to update required fields.',{exact:true}).waitFor();
  assert.equal(await status.inputValue(),'In Progress');assert.deepEqual(errors,[]);await page.close();
  const viewer=await open(browser,'Viewer');await visit(viewer.page,'Projects');await viewer.page.getByRole('button',{name:'LMS Development',exact:true}).click();
  assert.equal(await viewer.page.locator('.inline-status').count(),0);assert.deepEqual(viewer.errors,[]);await viewer.page.close();
 }finally{await browser.close();}
});

test('project phases, inline priority and reasoned deadline revision are available without leaving board',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 await openBoardSetting(page,'Manage phases');
 await page.locator('#phaseNames').fill('Planning\nDevelopment\nTesting');await page.locator('#phaseSave').click();
 const phase=page.getByRole('combobox',{name:'Change phase for Synthetic roadmap item',exact:true});await phase.waitFor();await phase.selectOption('Development');await page.waitForFunction(()=>document.querySelector('[aria-label="Change phase for Synthetic roadmap item"]')?.value==='Development');
 assert.match(await page.locator('.board-group-heading').innerText(),/Development/);
 await page.getByRole('combobox',{name:'Change priority for Synthetic roadmap item',exact:true}).selectOption('Critical');await page.waitForFunction(()=>document.querySelector('[aria-label="Change priority for Synthetic roadmap item"]')?.value==='Critical');
 await page.getByRole('button',{name:'Revise deadline for Synthetic roadmap item',exact:true}).click();
 await page.locator('#quickDue').fill('2027-02-05');await page.locator('#quickDueReason').fill('Approved extension');await page.locator('#quickDueSave').click();
 await page.getByRole('button',{name:'Revise deadline for Synthetic roadmap item',exact:true}).filter({hasText:'2027-02-05'}).waitFor();
 assert.deepEqual(errors,[]);await capture(page,'project-custom-phases');await page.close();
 }finally{await browser.close();}
});

test('project groups collapse without selecting hidden tasks and prerequisites save within board',async()=>{
 const browser=await chromium.launch({headless:true});try{
 const {page,errors}=await open(browser,'Admin');
 await page.evaluate(()=>{const tasks=window.__testResponses.listTasks.tasks;tasks.push({...tasks[0],id:'synthetic-prereq',title:'Synthetic prerequisite',status:'In Progress',due:'2027-02-10'});});
 await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 await page.locator('#refresh').click();await page.getByRole('button',{name:'Synthetic prerequisite',exact:true}).waitFor();
 const group=page.getByRole('button',{name:'Toggle group Backlog',exact:true});
 await page.getByRole('checkbox',{name:'Select Synthetic roadmap item',exact:true}).check();await group.click();
 assert.equal(await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).isVisible(),false);
 assert.match(await page.locator('.bulk-panel summary').innerText(),/0 selected/);
 await page.getByRole('checkbox',{name:'Select open tasks on this page',exact:true}).check();
 assert.equal(await page.locator('[data-task-id="synthetic-a"]').isChecked(),false);
 await group.click();await page.getByRole('button',{name:'Prerequisites for Synthetic roadmap item',exact:true}).click();
 await page.locator('#dependencyChoices').getByRole('checkbox',{name:'Synthetic prerequisite',exact:true}).check();
 assert.match(await page.locator('#dependencyChoices').innerText(),/Deadline sequence conflict/);
 await page.locator('#dependencySave').click();await page.getByRole('button',{name:'Prerequisites for Synthetic roadmap item',exact:true}).filter({hasText:'1 prerequisite pending'}).waitFor();
 assert.deepEqual(errors,[]);await capture(page,'project-prerequisite-groups');await page.close();
 }finally{await browser.close();}
});

test('subtask details can be assigned from project board and appear in personal workspace',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 await page.evaluate(()=>{window.__testResponses.taskDetails.subtasks=[{id:'synthetic-sub',title:'Synthetic independent subtask',done:false,owner:'',due:'',priority:'Medium',status:'Open',evidence:'',version:'0',canConfigure:true,canUpdate:true}]});
 await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 await page.getByRole('button',{name:'Expand subtasks for Synthetic roadmap item',exact:true}).click();
 await page.getByRole('button',{name:'Subtask details for Synthetic independent subtask',exact:true}).click();
 await page.locator('#subtaskOwner').selectOption('admin@example.test');
 await page.locator('#subtaskDue').fill('2027-01-15');await page.locator('#subtaskPriority').selectOption('High');
 await page.locator('#subtaskStatus').selectOption('In Progress');await page.locator('#subtaskEvidence').fill('Synthetic evidence note');
 await page.locator('#subtaskSave').click();await page.locator('.project-subtask-row').getByText('Evidence recorded',{exact:true}).waitFor();
 await visit(page,'My Workspace');await page.locator('#refresh').click();
 await page.getByText('My assigned subtasks',{exact:true}).waitFor();assert.match(await page.locator('#mySubtaskQueue').innerText(),/Synthetic independent subtask/);
 assert.deepEqual(errors,[]);await capture(page,'my-assigned-subtasks');await page.close();
 }finally{await browser.close();}
});

test('custom board column creation, inline editing and visibility settings remain project-scoped',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 await page.getByRole('button',{name:'Add column to LMS Development',exact:true}).click();
 assert.equal(await page.locator('#boardColumnName').evaluate(n=>document.activeElement===n),true);
 await page.locator('#boardColumnName').fill('Assessment result');await page.locator('#boardColumnType').selectOption('Dropdown');await page.locator('#boardColumnOptions').fill('Pending\nPass\nFail');await page.locator('#boardColumnSave').click();
 const field=page.getByRole('combobox',{name:'Assessment result for Synthetic roadmap item',exact:true});await field.waitFor();await field.selectOption('Pass');
 await page.waitForFunction(()=>document.querySelector('[aria-label="Assessment result for Synthetic roadmap item"]')?.value==='Pass'&&!document.querySelector('[aria-label="Assessment result for Synthetic roadmap item"]').disabled);
 await openBoardSetting(page,'Columns');await page.locator('#boardColumnList').getByRole('checkbox').uncheck();assert.equal(await field.count(),0);
 await page.locator('#boardColumnList').getByRole('checkbox').check();assert.equal(await field.inputValue(),'Pass');await page.locator('#boardColumnClose').click();
 await capture(page,'project-custom-columns');
 await visit(page,'Projects');await page.getByRole('button',{name:'General Tasks',exact:true}).click();assert.equal(await page.locator('.custom-column-heading').count(),0);assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('saved project views restore layout, filters and grouping after navigation',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 await page.locator('#groupBy').selectOption('owner');await page.locator('#priorityFilter').selectOption('Medium');
 await page.getByRole('button',{name:'Views',exact:true}).click();await page.locator('#savedViewName').fill('Synthetic execution view');await page.locator('#savedViewSave').click();
 await page.getByRole('button',{name:'Apply view Synthetic execution view',exact:true}).waitFor();await page.locator('#savedViewClose').click();
 await visit(page,'Projects');await page.getByRole('button',{name:'General Tasks',exact:true}).click();await page.getByRole('button',{name:'Views',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Apply view Synthetic execution view',exact:true}).count(),0);await page.locator('#savedViewClose').click();
 await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 await page.getByRole('button',{name:'Views',exact:true}).click();await page.getByRole('button',{name:'Apply view Synthetic execution view',exact:true}).click();assert.equal(await page.locator('#groupBy').inputValue(),'owner');assert.equal(await page.locator('#priorityFilter').inputValue(),'Medium');
 await page.getByRole('button',{name:'Views',exact:true}).click();await page.getByRole('button',{name:'Critical tasks',exact:true}).click();assert.equal(await page.locator('#priorityFilter').inputValue(),'Critical');
 await page.getByRole('button',{name:'Views',exact:true}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete view Synthetic execution view',exact:true}).click();await page.getByText('No saved views yet.',{exact:true}).waitFor();await capture(page,'project-saved-views');assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('project template picker previews starter tasks and opens the newly created project',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 await visit(page,'Projects');await page.getByRole('button',{name:'+ New project',exact:true}).click();
 await page.locator('#newProjectTemplate').selectOption('application');
 await page.locator('#newProjectPreview').getByText('Confirm requirements',{exact:true}).waitFor();
 await page.locator('#newProjectTasks').uncheck();assert.equal(await page.locator('#newProjectPreview').getByText('Confirm requirements',{exact:true}).count(),0);
 await page.locator('#newProjectTasks').check();await page.locator('#newProjectName').fill('Synthetic new project');
 await page.locator('#newProjectSave').click();await page.getByRole('button',{name:'Confirm requirements',exact:true}).waitFor();
 assert.equal(await page.locator('#taskHeading').innerText(),'Synthetic new project');assert.equal(await page.locator('#groupBy').inputValue(),'phase');
 assert.deepEqual(errors,[]);await capture(page,'project-created-from-template');await page.close();
 }finally{await browser.close();}
});

test('project rules preview and save stay inside the project with no task mutation',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 await visit(page,'Projects');await page.getByRole('button',{name:'LMS Development',exact:true}).click();
 await openBoardSetting(page,'Rules & attention');
 await page.getByText('No rules enabled.',{exact:true}).waitFor();
 await page.getByRole('checkbox',{name:'Overdue tasks',exact:true}).check();
 await page.locator('#rulesPreview').click();await page.locator('#rulesPreviewArea').getByText('Overdue tasks · 1',{exact:true}).waitFor();
 await page.locator('#rulesSave').click();await page.locator('#rulesSave').isEnabled();await page.waitForFunction(()=>window.__testProjectRules?.version==='1');
 await page.locator('#rulesPreviewArea').getByRole('button',{name:'Synthetic roadmap item',exact:true}).click();await page.locator('#editor').waitFor({state:'visible'});await page.locator('#close').click();
 assert.deepEqual(errors,[]);await capture(page,'project-rule-attention');await page.close();
 }finally{await browser.close();}
});

test('board-first workspace opens on all tasks grouped by project, one-click project navigation and secondary tools',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 assert.equal(await page.locator('#taskHeading').innerText(),'All tasks');assert.equal(await page.locator('#groupBy').inputValue(),'stream');
 assert.equal(await page.locator('#board .task-row').count(),2);
 assert.equal(await page.locator('#board .board-group-heading').count(),2);
 assert.equal(await page.locator('#toolsNav').evaluate(n=>n.open),false);
 assert.equal(await page.getByRole('combobox',{name:'Change status for Synthetic roadmap item',exact:true}).count(),1);
 await capture(page,'board-first-all-tasks');
 await page.locator('#projectNav').getByRole('button',{name:'Open project LMS Development',exact:true}).click();
 assert.equal(await page.locator('#taskHeading').innerText(),'LMS Development');assert.equal(await page.locator('#board .task-row').count(),1);
 assert.equal(await page.locator('#workspaceContext .board-more').evaluate(n=>n.open),false);
 await capture(page,'board-first-project');
 await page.locator('#nav').getByRole('button',{name:'All tasks',exact:true}).click();
 assert.equal(await page.locator('#board .task-row').count(),2);
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('main board supports direct view tabs, quick task creation per project and return to table',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 assert.equal(await page.locator('#workspaceContext').getByRole('button',{name:'Main table',exact:true}).getAttribute('aria-pressed'),'true');
 await page.locator('#workspaceContext').getByRole('button',{name:'Kanban',exact:true}).click();assert.equal(await page.locator('#board .task').count(),2);
 await page.locator('#workspaceContext').getByRole('button',{name:'Main table',exact:true}).click();assert.equal(await page.locator('#board .task-row').count(),2);
 await page.getByRole('button',{name:'Add task to LMS Development',exact:true}).click();await page.getByRole('textbox',{name:'New task title for LMS Development',exact:true}).waitFor();await page.locator('.quick-task-row').getByRole('button',{name:'Full details',exact:true}).click();assert.equal(await page.locator('#form [name="stream"]').inputValue(),'LMS Development');await page.locator('#close').click();
 await page.locator('#workspaceContext').getByRole('button',{name:'Calendar',exact:true}).click();await page.locator('.calendar-grid').waitFor();
 await page.locator('#opsContext').getByRole('button',{name:'Timeline',exact:true}).click();await page.locator('.timeline-grid').waitFor();
 await page.locator('#opsContext').getByRole('button',{name:'Main table',exact:true}).click();assert.equal(await page.locator('#taskHeading').innerText(),'All tasks');assert.equal(await page.locator('#board .task-row').count(),2);
 await capture(page,'board-first-main-1440');assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('full-size board keeps every task accessible, avoids duplicate project labels and scopes group actions',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await page.evaluate(()=>{const d=window.__testResponses.listTasks;const initial=d.tasks.slice();for(let i=0;i<132;i++)d.tasks.push({...initial[i%2],id:'synthetic-volume-'+i,title:'Synthetic volume task '+i,stream:d.streams[i%d.streams.length],status:i%4===0?'Completed':'Backlog'});});
 await page.locator('#refresh').click();await page.waitForFunction(()=>document.querySelectorAll('#board .task-row').length===134);
 assert.equal(await page.locator('#board .board-group-heading').count(),streams.length);
 assert.equal(await page.locator('#board th').getByRole('button',{name:'Workstream',exact:true}).count(),0);
 assert.equal(await page.locator('#board .task-stream-cell').count(),0);
 assert.equal(await page.locator('#board .pager').count(),0);
 const group=page.getByRole('button',{name:'Toggle group LMS Development',exact:true});await group.click();
 assert.equal(await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).isVisible(),false);
 await group.click();await page.getByRole('button',{name:'Expand subtasks for Synthetic roadmap item',exact:true}).click();
 await page.locator('.project-subtask-row').getByText('No subtasks yet.',{exact:true}).waitFor();
 assert.equal(await page.locator('.project-subtask-row td').evaluate(n=>n.colSpan),await page.locator('#board thead th').count());
 await page.locator('#groupBy').selectOption('owner');assert.equal(await page.locator('#board .task-stream-cell').count(),134);
 assert.equal(await page.evaluate(()=>{const m=document.querySelector('#taskPage');return m.scrollWidth<=m.clientWidth+2}),true);
 await page.locator('#groupBy').selectOption('stream');await capture(page,'board-first-134-tasks');
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('inline creation and expanded subtasks survive refresh; revoked access removes cached board data',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await page.getByRole('button',{name:'Add task to LMS Development',exact:true}).click();
 await page.getByRole('textbox',{name:'New task title for LMS Development',exact:true}).fill('Synthetic inline task');
 await page.locator('.quick-task-row').getByRole('button',{name:'Add task',exact:true}).click();
 await page.getByRole('button',{name:'Synthetic inline task',exact:true}).waitFor();
 await page.getByRole('button',{name:'Expand subtasks for Synthetic roadmap item',exact:true}).click();
 await page.locator('.project-subtask-row').getByText('No subtasks yet.',{exact:true}).waitFor();
 await page.locator('#refresh').click();await page.waitForFunction(()=>window.__testCalls.includes('boardSubtaskDetails'));
 await page.locator('.project-subtask-row').getByText('No subtasks yet.',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Expand subtasks for Synthetic roadmap item',exact:true}).getAttribute('aria-expanded'),'true');
 await page.evaluate(()=>window.__testDeny=true);await page.locator('#refresh').click();
 await page.getByText('Unable to load workspace: Access denied',{exact:true}).waitFor();
 assert.equal(await page.locator('#board .task-row').count(),0);assert.equal(await page.locator('#projectNav button').count(),0);
 await page.evaluate(()=>window.__testDeny=false);await page.getByRole('button',{name:'Retry',exact:true}).click();
 await page.getByRole('button',{name:'Synthetic inline task',exact:true}).waitFor();assert.deepEqual(errors,[]);
 await capture(page,'board-inline-creation-and-recovery');await page.close();
 }finally{await browser.close();}
});

test('manual board ordering is persistent within project groups and keyboard accessible',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await page.evaluate(()=>{const d=window.__testResponses.listTasks;d.tasks.push({...d.tasks[0],id:'synthetic-order-item',title:'Synthetic order item',manualRank:1});d.tasks[0].manualRank=0;});
 await page.locator('#refresh').click();await page.getByRole('button',{name:'Synthetic order item',exact:true}).waitFor();
 await page.locator('#manualOrder').click();
 const handle=page.getByRole('button',{name:'Reorder Synthetic order item (use arrow keys)',exact:true});await handle.focus();await handle.press('ArrowUp');
 await page.waitForFunction(()=>document.querySelector('[data-board-task-id="synthetic-order-item"]')?.nextElementSibling?.dataset.boardTaskId==='synthetic-a');
 assert.equal(await page.locator('#manualOrder').getAttribute('aria-pressed'),'true');
 await page.locator('#refresh').click();await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 assert.equal(await page.locator('[data-board-task-id="synthetic-order-item"]').evaluate(n=>n.nextElementSibling.dataset.boardTaskId),'synthetic-a');
 assert.deepEqual(errors,[]);await capture(page,'manual-board-order');await page.close();
 }finally{await browser.close();}
});

test('team lead scope shrink clears previously visible task details and returns to safe board',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Team Lead',1440);
 await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).click();
 await page.locator('#editor').waitFor({state:'visible'});
 await page.evaluate(()=>{window.__testResponses.listTasks.tasks=[];load()});
 await page.locator('#editor').waitFor({state:'hidden'});
 await page.getByText('No matching tasks. Change filters or create a task.',{exact:true}).waitFor();
 assert.equal(await page.locator('#board .task-row').count(),0);
 assert.equal(await page.locator('#form [name="title"]').inputValue(),'');
 assert.equal(await page.locator('#taskHeading').innerText(),'All tasks');assert.deepEqual(errors,[]);
 await page.close();
 }finally{await browser.close();}
});

test('board checkbox submits subtask revision and rejects stale state without changing the checkbox',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await page.evaluate(()=>{window.__testResponses.taskDetails.subtasks=[{id:'synthetic-step',title:'Synthetic versioned subtask',done:false,version:'3',canUpdate:true}]});
 await page.getByRole('button',{name:'Expand subtasks for Synthetic roadmap item',exact:true}).click();
 const check=page.getByRole('checkbox',{name:'Synthetic versioned subtask',exact:true});await check.check();
 await page.waitForFunction(()=>window.__testResponses.taskDetails.subtasks[0].version==='4');
 await page.waitForFunction(()=>!document.querySelector('.project-subtask-row input[type=checkbox]').disabled);
 await page.evaluate(()=>{window.__testResponses.taskDetails.subtasks[0].version='5'});
 await check.click();await page.locator('.project-subtask-row').getByText('Subtask changed; refresh',{exact:true}).waitFor();
 assert.equal(await check.isChecked(),true);assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('admin performance evidence measures actual board RPC and render locally without extra calls',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await page.locator('#refresh').click();await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 const samples=await page.evaluate(()=>boardLoadSamples.slice());
 assert.equal(samples.length,2);assert.equal(samples[0].kind,'Initial board');assert.equal(samples[1].kind,'Refresh');
 assert.ok(samples.every(s=>s.tasks===2&&s.rpcMs>=0&&s.renderMs>=0&&s.totalMs>=0));
 await visit(page,'User Management');
 await page.getByText('Board performance evidence (this session)',{exact:true}).click();
 await page.getByText(/Refresh median:/).waitFor();
 assert.equal(await page.getByText('Initial board',{exact:true}).count(),1);
 assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('user management supports name and photo upload, editing and removal without role change',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await visit(page,'User Management');await page.getByText('Authorized user accounts',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Edit',exact:true}).first().click();
 const f=page.locator('#opsBody form').first();
 await f.getByLabel('Full name',{exact:true}).fill('Synthetic Owner');
 assert.equal(await f.getByLabel('Google login email',{exact:true}).isDisabled(),true);
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');ctx.fillStyle='#3264bd';ctx.fillRect(0,0,32,32);return c.toDataURL('image/png').split(',')[1]});
 await f.getByLabel('Upload profile photo',{exact:true}).setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await f.getByText('Photo ready. Save to apply.',{exact:true}).waitFor();
 assert.equal(await f.locator('.avatar-preview img').count(),1);
 await f.getByRole('button',{name:'Save',exact:true}).click();
 await page.locator('.user-person-text').getByText('Synthetic Owner',{exact:true}).waitFor();
 assert.equal(await page.locator('.user-person-cell img').count(),1);
 assert.equal(await page.locator('#accountAvatar img').count(),1);
 await page.getByRole('button',{name:'Edit',exact:true}).first().click();
 await f.getByRole('button',{name:'Remove photo',exact:true}).click();
 await f.getByRole('button',{name:'Save',exact:true}).click();
 await page.waitForFunction(()=>window.__testResponses.userDirectory.users[0].photo==='');
 await page.waitForFunction(()=>document.querySelector('.user-person-cell')&&!document.querySelector('.user-person-cell img'));
 assert.equal(await page.evaluate(()=>window.__testResponses.userDirectory.users[0].role),'Admin');
 assert.deepEqual(errors,[]);await capture(page,'user-management-profile-photo');await page.close();
 }finally{await browser.close();}
});

test('unchanged board refresh preserves the original rows, scroll position and inline drafts',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await page.evaluate(()=>{window.__testDelay=120;const d=window.__testResponses.listTasks;const t=d.tasks[0];for(let i=0;i<55;i++)d.tasks.push({...t,id:'jitter-'+i,title:'Synthetic stability '+String(i).padStart(2,'0'),due:'2027-01-31'});document.querySelector('#refresh').click()});
 await page.waitForFunction(()=>document.querySelectorAll('#board .task-row').length===57&&!document.querySelector('#refresh').disabled);
 await page.evaluate(()=>{const main=document.querySelector('#taskPage');main.scrollTop=900;window.__stableRow=document.querySelector('[data-board-task-id="jitter-10"]');window.__stableTop=main.scrollTop;document.querySelector('#refresh').click()});
 await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 assert.equal(await page.evaluate(()=>window.__stableRow===document.querySelector('[data-board-task-id="jitter-10"]')),true);
 assert.equal(await page.evaluate(()=>Math.abs(document.querySelector('#taskPage').scrollTop-window.__stableTop)<=2),true);
 await page.evaluate(()=>{const main=document.querySelector('#taskPage');const bounds=main.getBoundingClientRect();const row=[...document.querySelectorAll('#board .task-row')].find(n=>n.getBoundingClientRect().bottom>bounds.top&&n.getBoundingClientRect().top<bounds.bottom);window.__anchorId=row.dataset.boardTaskId;window.__anchorOffset=row.getBoundingClientRect().top-bounds.top;window.__testResponses.listTasks.tasks[0].title='Synthetic changed item';document.querySelector('#refresh').click()});
 await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 assert.equal(await page.evaluate(()=>{const row=[...document.querySelectorAll('[data-board-task-id]')].find(n=>n.dataset.boardTaskId===window.__anchorId);return Math.abs(row.getBoundingClientRect().top-document.querySelector('#taskPage').getBoundingClientRect().top-window.__anchorOffset)<=2}),true);
 await page.evaluate(()=>{document.querySelector('#taskPage').scrollTop=0});
 await page.getByRole('button',{name:'Add task to LMS Development',exact:true}).click();
 const input=page.getByRole('textbox',{name:'New task title for LMS Development',exact:true});await input.fill('Unsaved inline draft');
 await page.evaluate(()=>document.querySelector('#refresh').click());await page.waitForFunction(()=>!document.querySelector('#refresh').disabled);
 assert.equal(await input.inputValue(),'Unsaved inline draft');
 assert.deepEqual(errors,[]);await capture(page,'modern-board-stable-refresh');await page.close();
 }finally{await browser.close();}
});
test('modern user management keeps create and edit in a dialog without moving directory content',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await visit(page,'User Management');await page.getByRole('button',{name:'+ New user',exact:true}).waitFor();
 const before=await page.locator('.user-person-cell').first().boundingBox();
 await page.getByRole('button',{name:'+ New user',exact:true}).click();
 await page.getByRole('dialog',{name:'User details',exact:true}).waitFor();
 assert.equal(await page.getByRole('dialog',{name:'User details',exact:true}).getByLabel('Full name',{exact:true}).inputValue(),'');
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.equal(await page.getByRole('dialog',{name:'User details',exact:true}).count(),0);
 const after=await page.locator('.user-person-cell').first().boundingBox();assert.ok(Math.abs(before.y-after.y)<=2);
 await capture(page,'modern-user-management');assert.deepEqual(errors,[]);await page.close();
 }finally{await browser.close();}
});

test('direct add subtask and column controls are discoverable from the main board',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin',1440);
 await page.getByRole('button',{name:'Add subtask to Synthetic roadmap item',exact:true}).click();
 const input=page.getByRole('textbox',{name:'New subtask for Synthetic roadmap item',exact:true});await input.waitFor();
 assert.equal(await input.evaluate(n=>document.activeElement===n),true);
 await input.fill('Synthetic milestone');await input.press('Enter');
 await page.getByRole('checkbox',{name:'Synthetic milestone',exact:true}).waitFor();
 await page.locator('#workspaceContext').getByRole('button',{name:'+ Column',exact:true}).click();
 const picker=page.locator('.column-project-picker');await picker.getByLabel('Project board',{exact:true}).selectOption('LMS Development');await picker.getByRole('button',{name:'Continue',exact:true}).click();
 await page.locator('#boardColumnsDialog').waitFor({state:'visible'});
 await page.locator('#boardColumnName').fill('Review date');await page.locator('#boardColumnType').selectOption('Date');await page.locator('#boardColumnSave').click();
 await page.locator('.custom-column-heading').getByText('Review date',{exact:true}).waitFor();
 assert.equal(await page.locator('#taskHeading').innerText(),'LMS Development');
 assert.equal(await page.locator('.project-subtask-row td').evaluate(n=>n.colSpan),await page.locator('#board thead th').count());
 await capture(page,'project-direct-add-controls');assert.deepEqual(errors,[]);await page.close();
 const viewer=await open(browser,'Viewer',1440);assert.equal(await viewer.page.locator('.row-add-subtask').count(),0);assert.equal(await viewer.page.locator('.board-add-column').count(),0);await viewer.page.close();
 }finally{await browser.close();}
});

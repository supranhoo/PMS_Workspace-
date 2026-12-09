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
 const payload={user,users:[user.email],streams,statuses,tasks:role==='Team Lead'?tasks.filter(t=>t.owner===user.email):tasks};
 const ops={user,date:'2026-12-09',availableMonths:['2026-11'],stages:['KRA Set','Approved'],snapshots:[{date:'0000-00-02',counts:[10,2],total:13}],org:[{owner:'Synthetic owner',mapped:10,propagated:8}],checks:[{name:'Synthetic check',status:'Pending',evidence:'',actor:''}]};
 const api={listTasks:payload,operations:ops,workflowBoard:{user,users:payload.users,templates:{'LMS Development':['Review']},items:tasks.map(t=>({...t,milestones:[],reference:'',department:''}))},userDirectory:{actor:user.email,owner:user.email,users:[{...user,open:1,completed:0,lastVisit:''}],pendingOwners:[]},adminProfiles:{profiles:[],streams},rolePolicy:{roles:['Owner','Admin','Member','Viewer'],permissions:[['View workspace',true,true,true,true]]},adminAuditLog:[],taskDetails:{subtasks:[],comments:[]},taskAttachments:[]};
 const mock='<script>window.__testResponses='+JSON.stringify(api)+';('+function(){
  function rpc(ok,fail){return new Proxy({}, {get(target,name){if(name==='withSuccessHandler')return handler=>rpc(handler,fail);if(name==='withFailureHandler')return handler=>rpc(ok,handler);return (...args)=>setTimeout(()=>{if(Object.hasOwn(window.__testResponses,name)){const response=structuredClone(window.__testResponses[name]);if(name==='operations'&&args[0]!=='2026-11')response.snapshots=[];ok(response);}else{fail({message:'Unexpected test RPC '+name});}},window.__testDelay||0);}});}
  window.google={script:{run:rpc(()=>{},()=>{})}};
 }.toString()+')();</script>';
 await page.setContent(html.replace('<script>',mock+'<script>'));
 try{await page.locator('#overviewContent .metric').first().waitFor({timeout:8000});assert.match(await page.locator('#overviewContent .metric').first().innerText(),/Total tasks/);assert.deepEqual(errors,[]);}
 catch(e){throw Error('Dashboard did not initialize: '+e.message+' | JS errors: '+errors.join('; ')+' | visible content: '+(await page.locator('body').innerText()).slice(0,1500));}
 return {page,errors};
}
async function visit(page,label){
 const nav=page.locator('#nav');if(!(await nav.isVisible()))await page.locator('#navToggle').click();
 const button=nav.getByRole('button',{name:label,exact:true,includeHidden:true});
 const group=button.locator('xpath=ancestor::details[1]');
 if(!(await group.getAttribute('open'))&&!(await group.evaluate(n=>n.open)))await group.locator('summary').click();
 await button.click();await page.locator('#crumbPage').filter({hasText:label}).waitFor({state:'attached'});
}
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
 assert.equal(await page.locator('#form [name="due"]').isDisabled(),true);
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

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
  function rpc(ok,fail){return new Proxy({}, {get(target,name){if(name==='withSuccessHandler')return handler=>rpc(handler,fail);if(name==='withFailureHandler')return handler=>rpc(ok,handler);return (...args)=>setTimeout(()=>{if(Object.hasOwn(window.__testResponses,name)){const response=structuredClone(window.__testResponses[name]);if(name==='operations'&&args[0]!=='2026-11')response.snapshots=[];ok(response);}else{fail({message:'Unexpected test RPC '+name});}},0);}});}
  window.google={script:{run:rpc(()=>{},()=>{})}};
 }.toString()+')();</script>';
 await page.setContent(html.replace('<script>',mock+'<script>'));
 try{await page.locator('#overviewContent .metric').first().waitFor({timeout:8000});assert.match(await page.locator('#overviewContent .metric').first().innerText(),/Total tasks/);assert.deepEqual(errors,[]);}
 catch(e){throw Error('Dashboard did not initialize: '+e.message+' | JS errors: '+errors.join('; ')+' | visible content: '+(await page.locator('body').innerText()).slice(0,1500));}
 return {page,errors};
}
test('admin desktop: dashboard, tasks, filters, drawer, user management and operations',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Admin');
 await page.getByRole('button',{name:'Team Board',exact:true}).click();
 await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).waitFor();
 await page.locator('#owner').selectOption('__unassigned__');
 assert.equal(await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).count(),0);
 await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).click();await page.locator('#editor').waitFor({state:'visible'});await page.locator('#close').click();
 await page.getByRole('button',{name:'User Management',exact:true}).click();await page.getByText('Employee profiles',{exact:true}).waitFor();await page.getByText('Roles and permissions',{exact:true}).waitFor();
 await page.getByRole('button',{name:'PMS Review',exact:true}).click();await page.getByText('Stage-wise review progress',{exact:true}).waitFor();
 assert.equal(await page.locator('#opsMonth').inputValue(),'2026-11');await page.getByRole('button',{name:'Calendar',exact:true}).click();assert.notEqual(await page.locator('#opsMonth').inputValue(),'2026-11');await page.getByRole('button',{name:'PMS Review',exact:true}).click();assert.equal(await page.locator('#opsMonth').inputValue(),'2026-11');
 await page.getByRole('button',{name:'LMS Roadmap',exact:true}).click();await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).waitFor();
 assert.deepEqual(errors,[]);await page.close();}finally{await browser.close();}
});
test('member mobile: admin actions hidden and navigation remains usable',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Member',390);
 assert.equal(await page.locator('[data-page="users"]').isVisible(),false);assert.equal(await page.locator('[data-page="reports"]').isVisible(),false);
 await page.getByRole('button',{name:'My Workspace',exact:true}).click();await page.getByRole('button',{name:'Synthetic assigned item',exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Synthetic roadmap item',exact:true}).count(),0);
 assert.equal(await page.locator('#add').isVisible(),false);assert.deepEqual(errors,[]);await page.close();}finally{await browser.close();}
});

test('Team Lead interface hides organization-wide operations and administration',async()=>{
 const browser=await chromium.launch({headless:true});try{const {page,errors}=await open(browser,'Team Lead');
 for(const route of ['users','reports','pms','org','checks','audit'])assert.equal(await page.locator('[data-page="'+route+'"]').isVisible(),false);
 await page.getByRole('button',{name:'Team Board',exact:true}).click();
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

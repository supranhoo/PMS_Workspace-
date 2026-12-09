import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const source=readFileSync(new URL('../src/Code.gs',import.meta.url),'utf8');
const html=readFileSync(new URL('../src/Index.html',import.meta.url),'utf8');
const ctx=vm.createContext({});
vm.runInContext(source,ctx);
const call=s=>vm.runInContext(s,ctx);
test('frontend JavaScript parses',()=>{for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);});
test('valid dates and leap dates',()=>{assert.equal(call("date_('2028-02-29')"),'2028-02-29');assert.equal(call("date_('')"),'');});
test('invalid dates rejected',()=>{for(const s of ['2026-02-30','2026-13-01','bad'])assert.throws(()=>call('date_('+JSON.stringify(s)+')'));});
test('integer input',()=>{assert.equal(call("integer_('12')"),12);for(const s of ["''","-1","1.5","NaN"])assert.throws(()=>call('integer_('+s+')'));});
test('spreadsheet formula protection',()=>{assert.throws(()=>call("clean_('=1+1',100)"));assert.equal(call("clean_('Normal task',100)"),'Normal task');});
test('workflow template consistency',()=>{assert.equal(call("WORKFLOW_TEMPLATES['New Joiner KRA'].length"),8);assert.equal(call('Object.keys(WORKFLOW_TEMPLATES).every(x=>STREAMS.includes(x))'),true);});
test('authorization denies unknown and unavailable identities',()=>{ctx.Session={getActiveUser:()=>({getEmail:()=>''})};assert.throws(()=>call('auth_()'),/Access denied/);ctx.Session={getActiveUser:()=>({getEmail:()=>'unknown@example.test'})};call('users_=()=>[]');assert.throws(()=>call('auth_()'),/Access denied/);});
test('viewer cannot save tasks',()=>{call("auth_=()=>({email:'viewer@example.test',role:'Viewer'})");assert.throws(()=>call('saveTask({})'),/Read only/);});

test('management analytics and CSV export require admin',()=>{call("auth_=()=>({email:'member@example.test',role:'Member'})");assert.throws(()=>call("managementReport('2026-12-01','2026-12-09')"),/Admin only/);assert.throws(()=>call("reportCsv('2026-12-01','2026-12-09')"),/Admin only/);});
test('configuration and private import require admin',()=>{assert.throws(()=>call("addWorkstream('Example')"),/Admin only/);assert.throws(()=>call("saveTemplate('General Tasks',['One'])"),/Admin only/);assert.throws(()=>call("importTasks('',false)"),/Admin only/);});
test('custom templates retain default workflows',()=>{call("tableRows_=name=>name==='Template_Config'?[['General Tasks',JSON.stringify(['Review','Close'])]]:[]");assert.equal(call("templates_()['General Tasks'].length"),2);assert.equal(call("templates_()['New Joiner KRA'].length"),8);});
test('custom workstreams are included without duplicates',()=>{call("tableRows_=()=>[['General Tasks'],['Synthetic Stream']]");assert.equal(call("streams_().filter(s=>s==='General Tasks').length"),1);assert.equal(call("streams_().includes('Synthetic Stream')"),true);});
test('inactive identity is denied',()=>{call("users_=()=>[{email:'inactive@example.test',role:'Inactive'}]");ctx.Session={getActiveUser:()=>({getEmail:()=>'inactive@example.test'})};call("auth_= "+source.match(/function auth_\(\)\{[^\n]+\}/)[0]);assert.throws(()=>call('auth_()'),/Access denied/);});

function fixture(){
 const tables={},props=new Map([['ADMIN_EMAIL','admin@example.test']]);let email='admin@example.test',id=0;
 function sheet(name){return {setName(n){tables[n]=tables[name];delete tables[name];return sheet(n)},appendRow(row){tables[name].push(row.map(String));return this},getLastRow(){return tables[name].length},getDataRange(){return {getDisplayValues:()=>tables[name].map(r=>r.slice())}},getRange(row,col){return {setNumberFormat(){return this},setValues(values){values.forEach((v,i)=>{const a=tables[name][row+i-1]||[];v.forEach((x,j)=>a[col+j-1]=String(x));tables[name][row+i-1]=a});return this}}}}}
 const db={getId:()=> 'synthetic-db',getSheets:()=>[sheet('Sheet1')],insertSheet(n){tables[n]=[];return sheet(n)},getSheetByName:n=>tables[n]?sheet(n):null};
 const context=vm.createContext({console:{log(){}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v)})},Session:{getActiveUser:()=>({getEmail:()=>email}),getEffectiveUser:()=>({getEmail:()=> 'admin@example.test'})},SpreadsheetApp:{create:()=>{tables.Sheet1=[];return db},openById:()=>db},LockService:{getScriptLock:()=>({waitLock(){},tryLock(){return true},releaseLock(){}})},Utilities:{getUuid:()=> 'synthetic-'+(++id),formatDate:(d,t,f)=>f==='u'?'3':'2026-12-09'}});
 vm.runInContext(source,context);
 return {tables,props,as:e=>{email=e},run:s=>vm.runInContext(s,context)};
}
test('initialize, migrate and persist synthetic task lifecycle',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run('initializeWorkspace()');
 assert.equal(Object.keys(f.tables).length,16);
 f.run("saveTeamUser('member@example.test','Member')");
 f.run("saveTask({title:'Synthetic task',stream:'General Tasks',owner:'member@example.test',priority:'High',status:'To Do',due:'2026-12-10',nextAction:'Review'})");
 const id=f.tables.Tasks[1][0];
 f.as('member@example.test');
 assert.throws(()=>f.run("saveTask({title:'Unauthorized'})"),/Only admin/);
 f.run("changeSubtask('"+id+"','','Review evidence',false)");
 assert.throws(()=>f.run("moveTask('"+id+"','1','Completed')"),/Complete all subtasks/);
 f.run("changeSubtask('"+id+"','"+f.tables.Subtasks[1][0]+"','',true)");
 f.run("moveTask('"+id+"','1','Completed')");
 assert.equal(f.tables.Tasks[1][5],'Completed');
 assert.throws(()=>f.run("moveTask('"+id+"','1','In Progress')"),/Task changed/);
});
test('initialize refuses mismatched active identity',()=>{const f=fixture();f.as('other@example.test');assert.throws(()=>f.run('initializeWorkspace()'),/configured ADMIN_EMAIL/);assert.equal(Object.keys(f.tables).length,0);});
test('structured workflow creates expected milestone records',()=>{const f=fixture();f.run('initializeWorkspace()');f.run("createWorkflow({stream:'New Joiner KRA',title:'Synthetic employee',owner:'admin@example.test',startDate:'2026-12-09',due:'2026-12-15'})");assert.equal(f.tables.Subtasks.length,9);assert.equal(f.tables.Tasks.length,2);assert.equal(f.tables.Workflow_Meta.length,2);});

test('bulk assignment preserves task data and rejects stale revisions',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 f.run("saveTask({title:'Synthetic unassigned',stream:'General Tasks',owner:'',priority:'Medium',status:'Backlog',due:'',nextAction:''})");
 const id=f.tables.Tasks[1][0];
 f.run("bulkAssignTasks([{id:'"+id+"',version:'1'}],'member@example.test')");
 assert.equal(f.tables.Tasks[1][3],'member@example.test');assert.equal(f.tables.Tasks[1][11],'2');
 assert.throws(()=>f.run("bulkAssignTasks([{id:'"+id+"',version:'1'}],'')"),/changed/);
 assert.equal(f.tables.Tasks[1][3],'member@example.test');
 f.as('member@example.test');assert.throws(()=>f.run("bulkAssignTasks([{id:'"+id+"',version:'2'}],'')"),/Admin only/);
});
test('profiles reject duplicate employee codes and hierarchy cycles',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 f.run("saveUserProfile({email:'admin@example.test',name:'Synthetic Owner',employeeCode:'E1',workstreams:['General Tasks']})");
 assert.throws(()=>f.run("saveUserProfile({email:'member@example.test',name:'Synthetic Member',employeeCode:'E1'})"),/already exists/);
 f.run("saveUserProfile({email:'member@example.test',name:'Synthetic Member',employeeCode:'E2',manager:'admin@example.test'})");
 assert.throws(()=>f.run("saveUserProfile({email:'admin@example.test',name:'Synthetic Owner',employeeCode:'E1',manager:'member@example.test'})"),/cycle/);
 assert.equal(f.tables.User_Profiles.length,3);
 f.as('member@example.test');assert.throws(()=>f.run('adminProfiles()'),/Admin only/);assert.throws(()=>f.run('adminAuditLog()'),/Admin only/);
});
test('nonowner admin cannot promote or change another administrator',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('other@example.test','Admin')");f.as('other@example.test');
 assert.throws(()=>f.run("saveTeamUser('new@example.test','Admin')"),/Only project owner/);
 assert.throws(()=>f.run("saveTeamUser('admin@example.test','Member')"),/Only project owner/);
});

test('bulk updates validate all tasks before writing and preserve original deadlines',()=>{
 const f=fixture();f.run('initializeWorkspace()');
 f.run("saveTask({title:'Synthetic task A',stream:'General Tasks',owner:'',priority:'Medium',status:'Backlog',due:'2026-12-10',nextAction:'Review'})");
 f.run("saveTask({title:'Synthetic task B',stream:'General Tasks',owner:'',priority:'Medium',status:'Backlog',due:'2026-12-11',nextAction:'Review'})");
 const [a,b]=f.tables.Tasks.slice(1).map(r=>r[0]);
 f.run("changeSubtask('"+b+"','','Pending milestone',false)");
 const selection=JSON.stringify([{id:a,version:'1'},{id:b,version:'1'}]);
 assert.throws(()=>f.run("bulkUpdateTasks("+selection+",{field:'status',value:'Completed',reason:'Review'})"),/Complete all subtasks/);
 assert.equal(f.tables.Tasks[1][5],'Backlog');assert.equal(f.tables.Tasks[2][5],'Backlog');
 f.run("bulkUpdateTasks("+selection+",{field:'due',value:'2026-12-20',reason:'Approved revision'})");
 assert.equal(f.tables.Tasks[1][6],'2026-12-10');assert.equal(f.tables.Tasks[1][7],'2026-12-20');assert.equal(f.tables.Tasks[2][6],'2026-12-11');
 assert.throws(()=>f.run("bulkUpdateTasks("+selection+",{field:'due',value:'2026-12-21',reason:'Stale'})"),/changed/);
});
test('authenticated visit storage and role policy are protected',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("recordVisit_('admin@example.test')");
 assert.equal(f.tables.User_Visits[1][0],'admin@example.test');
 assert.ok(f.run("userDirectory().users[0].lastVisit"));
 assert.equal(f.run('rolePolicy().isOwner'),true);
 f.run("saveTeamUser('member@example.test','Member')");f.as('member@example.test');
 assert.throws(()=>f.run('rolePolicy()'),/Admin only/);
 assert.throws(()=>f.run('bulkUpdateTasks([], {})'),/Admin only/);
});

test('PMS snapshots advertise recorded months without changing selected-period results',()=>{
 const f=fixture();f.run('initializeWorkspace()');
 f.run("saveSnapshot('2026-10','2026-11-01',[1,2,3,4,5,6,7,8],36)");
 f.run("saveSnapshot('2026-11','2026-12-01',[2,3,4,5,6,7,8,9],44)");
 const d=f.run("operations('2026-12')");
 assert.equal(JSON.stringify(d.availableMonths),'["2026-11","2026-10"]');
 assert.equal(d.snapshots.length,0);
 assert.equal(f.run("operations('2026-11').snapshots[0].total"),44);
});

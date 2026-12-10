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
test('inactive identity is denied',()=>{call("users_=()=>[{email:'inactive@example.test',role:'Inactive'}]");ctx.Session={getActiveUser:()=>({getEmail:()=>'inactive@example.test'})};call("auth_= "+source.match(/function auth_\([^)]*\)\{[^\n]+\}/)[0]);assert.throws(()=>call('auth_()'),/Access denied/);});

function fixture(){
 const tables={},props=new Map([['ADMIN_EMAIL','admin@example.test']]);let email='admin@example.test',id=0,onLock=null;
 function sheet(name){return {setName(n){tables[n]=tables[name];delete tables[name];return sheet(n)},appendRow(row){tables[name].push(row.map(String));return this},getLastRow(){return tables[name].length},getDataRange(){return {getDisplayValues:()=>tables[name].map(r=>r.slice())}},getRange(row,col){return {setNumberFormat(){return this},setValues(values){values.forEach((v,i)=>{const a=tables[name][row+i-1]||[];v.forEach((x,j)=>a[col+j-1]=String(x));tables[name][row+i-1]=a});return this}}}}}
 const db={getId:()=> 'synthetic-db',getSheets:()=>[sheet('Sheet1')],insertSheet(n){tables[n]=[];return sheet(n)},getSheetByName:n=>tables[n]?sheet(n):null};
 const context=vm.createContext({console:{log(){}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v)})},Session:{getActiveUser:()=>({getEmail:()=>email}),getEffectiveUser:()=>({getEmail:()=> 'admin@example.test'})},SpreadsheetApp:{create:()=>{tables.Sheet1=[];return db},openById:()=>db},LockService:{getScriptLock:()=>({waitLock(){if(onLock){const fn=onLock;onLock=null;fn()}},tryLock(){return true},releaseLock(){}})},Utilities:{getUuid:()=> 'synthetic-'+(++id),formatDate:(d,t,f)=>f==='u'?'3':'2026-12-09'}});
 vm.runInContext(source,context);
 return {tables,props,as:e=>{email=e},onNextLock:fn=>{onLock=fn},run:s=>vm.runInContext(s,context)};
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
 f.run("changeSubtask('"+id+"','"+f.tables.Subtasks[1][0]+"','',true,'0')");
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

function securityFixture(){
 const f=fixture();f.run('initializeWorkspace()');
 for(const [email,role] of [['member@example.test','Member'],['other@example.test','Member'],['viewer@example.test','Viewer'],['delegate@example.test','Admin']])f.run('saveTeamUser('+JSON.stringify(email)+','+JSON.stringify(role)+')');
 f.tables.Users.push(['inactive@example.test','Inactive']);
 f.run("saveTask({title:'Synthetic owned task',stream:'General Tasks',owner:'member@example.test',priority:'Medium',status:'Backlog',due:'2026-12-10',nextAction:'Review'})");
 f.run("saveTask({title:'Synthetic other task',stream:'General Tasks',owner:'other@example.test',priority:'Medium',status:'Backlog',due:'2026-12-10',nextAction:'Review'})");
 return f;
}
const adminCalls=['listTeamUsers()','userDirectory()','adminProfiles()','adminAuditLog()','rolePolicy()','workspaceConfig()','notificationSettings()','escalationPreview()','reminderPreview()',"managementReport('2026-12-01','2026-12-09')","reportCsv('2026-12-01','2026-12-09')","saveTeamUser('new@example.test','Member')","deactivateUser('other@example.test')","saveUserProfile({})","bulkAssignTasks([],'')","bulkUpdateTasks([],{})","createWorkflow({})","saveSnapshot('2026-12','2026-12-09',[],0)","saveOrgKpi('2026-12','Synthetic',1,0)","importTasks('',false)","addWorkstream('Synthetic')","saveTemplate('General Tasks',['One'])","saveEscalationSettings(3,'')","createCommitment('x','2026-12-10','Review')","recordDecision('synthetic-1','Review')"];
test('non-admin roles cannot call administrative RPCs directly',()=>{
 const f=securityFixture();for(const email of ['member@example.test','viewer@example.test']){f.as(email);const snapshot=JSON.stringify(f.tables);for(const expr of adminCalls)assert.throws(()=>f.run(expr),/Admin only|Task not found/,expr);assert.equal(JSON.stringify(f.tables),snapshot);}
});
test('inactive, unknown and blank identities cannot read or mutate shared records',()=>{
 const f=securityFixture();for(const email of ['inactive@example.test','unknown@example.test','']){f.as(email);const snapshot=JSON.stringify(f.tables);for(const expr of ['listTasks()','dailyReview()','workflowBoard()','timelineData()','workloadReport()', "operations('2026-12')","commitments('2026-12-09')","taskDetails('synthetic-1')","taskHistory('synthetic-1')","taskAttachments('synthetic-1')","saveTask({})",...adminCalls])assert.throws(()=>f.run(expr),/Access denied/,expr);assert.equal(JSON.stringify(f.tables),snapshot);}
});
test('member cannot mutate another task or its attachments or milestones; viewer cannot write',()=>{
 const f=securityFixture(),own=f.tables.Tasks[1][0],other=f.tables.Tasks[2][0];f.as('member@example.test');
 assert.equal(f.run('listTasks().tasks.length'),2);const snapshot=JSON.stringify(f.tables);
 for(const expr of [`moveTask('${other}','1','In Progress')`,`changeSubtask('${other}','','Step',false)`,`addAttachment('${other}','Link','https://docs.google.com/document/d/example/edit')`])assert.throws(()=>f.run(expr),/Not permitted/);
 assert.equal(JSON.stringify(f.tables),snapshot);f.as('viewer@example.test');
 for(const expr of [`moveTask('${own}','1','Completed')`,`changeSubtask('${own}','','Step',false)`,`addComment('${own}','Comment')`,`addAttachment('${own}','Link','https://docs.google.com/document/d/example/edit')`,"saveCompliance('2026-12','Weightage % Check','Done','Evidence')","updateCommitment('x','Done')"])assert.throws(()=>f.run(expr),/Not permitted|Read only/);
 assert.equal(JSON.stringify(f.tables),snapshot);
});
test('privilege revoked while waiting for lock prevents task and administrative writes',()=>{
 const f=securityFixture(),id=f.tables.Tasks[1][0];f.as('member@example.test');f.onNextLock(()=>{f.tables.Users.find(r=>r[0]==='member@example.test')[1]='Viewer'});
 assert.throws(()=>f.run(`saveTask({id:'${id}',version:'1',title:'Changed',stream:'General Tasks',owner:'member@example.test',priority:'Medium',status:'Backlog',due:'2026-12-10',nextAction:'Review'})`),/Read only/);assert.equal(f.tables.Tasks[1][1],'Synthetic owned task');
 f.as('delegate@example.test');f.onNextLock(()=>{f.tables.Users.find(r=>r[0]==='delegate@example.test')[1]='Member'});
 assert.throws(()=>f.run("saveSnapshot('2026-12','2026-12-09',[1,2,3,4,5,6,7,8],36)"),/Admin only/);assert.equal(f.tables.PMS_Snapshot.length,1);
});
test('assignment and attachment eligibility rechecked under lock',()=>{
 const f=securityFixture(),id=f.tables.Tasks[1][0];f.onNextLock(()=>{f.tables.Users.find(r=>r[0]==='other@example.test')[1]='Inactive'});
 assert.throws(()=>f.run(`bulkAssignTasks([{id:'${id}',version:'1'}],'other@example.test')`),/authorized task owner/);assert.equal(f.tables.Tasks[1][3],'member@example.test');
 f.as('member@example.test');f.onNextLock(()=>{f.tables.Tasks[1][3]='admin@example.test'});
 assert.throws(()=>f.run(`addAttachment('${id}','Link','https://docs.google.com/document/d/example/edit')`),/Not permitted/);assert.equal(f.tables.Attachments.length,1);
});

test('Team Lead sees and edits only self and active direct reports',()=>{
 const f=fixture();f.run('initializeWorkspace()');
 for(const [email,role] of [['lead@example.test','Team Lead'],['direct@example.test','Member'],['outside@example.test','Member'],['nested@example.test','Member']]) f.run("saveTeamUser("+JSON.stringify(email)+","+JSON.stringify(role)+")");
 for(const [email,manager] of [['direct@example.test','lead@example.test'],['nested@example.test','direct@example.test'],['outside@example.test','admin@example.test']])f.run("saveUserProfile("+JSON.stringify({email,name:'Synthetic profile',manager})+")");
 for(const owner of ['lead@example.test','direct@example.test','outside@example.test','nested@example.test',''])f.run("saveTask("+JSON.stringify({title:'Synthetic task '+owner,stream:'General Tasks',owner,priority:'Medium',status:'To Do',due:'2026-12-12',nextAction:'Review'})+")");
 const [own,direct,outside,nested,unassigned]=f.tables.Tasks.slice(1).map(r=>r[0]);
 f.run("createCommitment("+JSON.stringify(direct)+",'2026-12-10','Direct report commitment')");
 f.run("createCommitment("+JSON.stringify(outside)+",'2026-12-10','Other commitment')");
 f.as('lead@example.test');
 assert.deepEqual(Array.from(f.run('listTasks().tasks.map(t=>t.id)')),[own,direct]);
 assert.deepEqual(Array.from(f.run('timelineData().items.map(t=>t.id)')),[own,direct]);
 assert.equal(f.run("commitments('2026-12-10').items.length"),1);
 f.run("moveTask("+JSON.stringify(direct)+",'1','In Progress')");
 assert.equal(f.tables.Tasks[2][5],'In Progress');
 for(const id of [outside,nested,unassigned]){for(const method of ['taskDetails','taskHistory','taskAttachments'])assert.throws(()=>f.run(method+'('+JSON.stringify(id)+')'),/Task not found/);assert.throws(()=>f.run("moveTask("+JSON.stringify(id)+",'1','In Progress')"),/Task not found/);}
 assert.throws(()=>f.run("operations('2026-12')"),/restricted/);
 assert.throws(()=>f.run("adminProfiles()"),/Admin only/);
 assert.throws(()=>f.run("managementReport('2026-12-01','2026-12-09')"),/Admin only/);
 assert.throws(()=>f.run("saveTask({title:'New task'})"),/Only admin/);
 f.as('admin@example.test');f.run("saveUserProfile({email:'direct@example.test',name:'Synthetic profile',manager:'admin@example.test'})");
 f.as('lead@example.test');assert.deepEqual(Array.from(f.run('listTasks().tasks.map(t=>t.id)')),[own]);
 assert.throws(()=>f.run('taskDetails('+JSON.stringify(direct)+')'),/Task not found/);
});

test('staging manifest retains owner-only web app entry point',()=>{const manifest=JSON.parse(readFileSync(new URL('../src/appsscript.json',import.meta.url),'utf8'));assert.deepEqual(manifest.webapp,{access:'MYSELF',executeAs:'USER_DEPLOYING'});});

test('data readiness is read-only, counts open exceptions, and flags exact duplicate candidates for admins only',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 for(const title of ['Synthetic duplicate',' synthetic  duplicate '])f.run("saveTask("+JSON.stringify({title,stream:'General Tasks',owner:'',priority:'Medium',status:'Backlog',due:'',nextAction:''})+")");
 const snapshot=JSON.stringify(f.tables),q=f.run('workloadReport().quality');
 assert.equal(q.open,2);assert.equal(q.unassigned,2);assert.equal(q.missingDue,2);assert.equal(q.missingNext,2);assert.equal(q.duplicateGroups,1);assert.equal(q.duplicateRecords,2);
 assert.equal(JSON.stringify(f.tables),snapshot);
 f.as('member@example.test');assert.equal(f.run('workloadReport().quality'),undefined);
});
test('overview summary is optional and cannot expose global KPI data to a Team Lead',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveOrgKpi('2026-12','Synthetic owner',10,7)");
 assert.equal(f.run('listTasks().orgSummary'),undefined);
 assert.equal(f.run('listTasks(true).orgSummary.mapped'),10);assert.equal(f.run('listTasks(true).orgSummary.propagated'),7);
 f.run("saveTeamUser('lead@example.test','Team Lead')");f.as('lead@example.test');assert.equal(f.run('listTasks(true).orgSummary'),undefined);
});

test('onboarding review reports only open tasks and never grants access or changes records',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 f.run("saveUserProfile({email:'member@example.test',name:'Synthetic member',employeeCode:'E1',manager:'admin@example.test'})");
 for(const owner of ['', 'member@example.test'])f.run("saveTask("+JSON.stringify({title:'Synthetic task '+owner,stream:'General Tasks',owner,priority:'Medium',status:'Backlog',due:'',nextAction:''})+")");
 const before=JSON.stringify(f.tables),d=f.run('onboardingReadiness()');
 assert.equal(d.tasks.length,2);assert.equal(d.groups[0].unassigned,1);assert.equal(d.groups[0].missingDue,2);assert.equal(d.tasks.filter(t=>t.ownerVerified).length,1);
 assert.equal(d.accounts.filter(a=>a.profileReady).length,1);assert.equal(JSON.stringify(f.tables),before);
 f.as('member@example.test');assert.throws(()=>f.run('onboardingReadiness()'),/Admin only/);
});

test('custom project phases are opt-in, ordered, scoped and audited with optimistic task version',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 f.run("saveTask({title:'Synthetic phase task',stream:'General Tasks',owner:'member@example.test',priority:'Medium',status:'To Do',due:'2026-12-10',nextAction:'Review'})");
 const id=f.tables.Tasks[1][0];assert.equal(f.run('listTasks(true).tasks[0].phase'),'');
 assert.equal(f.tables.Project_Phases,undefined);
 f.run("saveProjectPhases('General Tasks',['Plan','Execute','Close'])");
 assert.throws(()=>f.run("saveProjectPhases('General Tasks',['Plan','plan'])"),/unique/);
 assert.throws(()=>f.run("setTaskPhase('"+id+"','1','Other')"),/does not belong/);
 f.run("setTaskPhase('"+id+"','1','Execute')");
 assert.equal(f.run('listTasks(true).tasks[0].phase'),'Execute');assert.equal(f.tables.Tasks[1][11],'2');
 assert.throws(()=>f.run("setTaskPhase('"+id+"','1','Plan')"),/Task changed/);
 assert.throws(()=>f.run("saveProjectPhases('General Tasks',['Plan'])"),/Move tasks out/);
 f.as('member@example.test');assert.throws(()=>f.run("saveProjectPhases('General Tasks',['Plan'])"),/Admin only/);assert.throws(()=>f.run("setTaskPhase('"+id+"','2','Plan')"),/Admin only/);
 f.as('admin@example.test');f.run("setTaskPhase('"+id+"','2','')");f.run("saveProjectPhases('General Tasks',['Plan'])");assert.equal(f.run('listTasks(true).tasks[0].phase'),'');
});
test('quick task edits reuse role, version and due date revision safeguards',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 f.run("saveTask({title:'Synthetic quick edit',stream:'General Tasks',owner:'member@example.test',priority:'Medium',status:'To Do',due:'2026-12-10',nextAction:'Review'})");
 const id=f.tables.Tasks[1][0];const edit=(ver,field,value,reason='')=>f.run('quickTaskEdit('+[id,ver,field,value,reason].map(JSON.stringify).join(',')+')');
 f.as('member@example.test');edit('1','priority','High');assert.equal(f.tables.Tasks[1][4],'High');assert.throws(()=>edit('2','owner',''),/Admin only/);assert.throws(()=>edit('2','due','2026-12-15','Reason'),/Admin only/);
 f.as('admin@example.test');assert.throws(()=>edit('2','due','2026-12-15'),/revision reason/);edit('2','due','2026-12-15','Approved extension');assert.equal(f.tables.Tasks[1][6],'2026-12-10');assert.equal(f.tables.Tasks[1][7],'2026-12-15');assert.throws(()=>edit('2','priority','Low'),/Task changed/);assert.throws(()=>edit('3','stream','LMS Development'),/Invalid editable field/);
});

test('same-project prerequisites reject self-links, cross-project links, cycles and stale revisions',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");f.run("saveTeamUser('lead@example.test','Team Lead')");
 for(const [title,stream,owner,due] of [['First','General Tasks','member@example.test','2026-12-20'],['Second','General Tasks','lead@example.test','2026-12-15'],['Third','General Tasks','admin@example.test','2026-12-25'],['Other','LMS Development','admin@example.test','2026-12-10']])f.run('saveTask('+JSON.stringify({title,stream,owner,due,priority:'Medium',status:'To Do',nextAction:'Review'})+')');
 const [a,b,c,d]=f.tables.Tasks.slice(1).map(r=>r[0]);const set=(id,v,p)=>f.run('setTaskDependencies('+[id,v,p].map(JSON.stringify).join(',')+')');
 assert.throws(()=>set(b,'1',[b]),/same project/);assert.throws(()=>set(b,'1',[d]),/same project/);
 set(b,'1',[a]);assert.equal(f.run('listTasks(true).tasks.find(t=>t.id==='+JSON.stringify(b)+').dependencies[0].sequenceRisk'),true);
 assert.throws(()=>set(a,'1',[b]),/Circular/);set(c,'1',[b]);assert.throws(()=>set(a,'1',[c]),/Circular/);assert.throws(()=>set(b,'1',[]),/Task changed/);
 f.as('lead@example.test');assert.equal(f.run('listTasks(true).tasks[0].dependencies.length'),0);assert.throws(()=>set(b,'2',[]),/Admin only/);
 f.as('admin@example.test');set(b,'2',[]);assert.equal(f.run('listTasks(true).tasks.find(t=>t.id==='+JSON.stringify(b)+').dependencies.length'),0);
 assert.equal(f.run('timelineData().items.find(t=>t.id==='+JSON.stringify(c)+').dependencies.length'),1);
});

test('individually assigned subtask has independent ownership, deadline, priority and evidence without broadening parent access',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");f.run("saveTeamUser('lead@example.test','Team Lead')");f.run("saveTeamUser('other@example.test','Member')");
 f.run("saveTask({title:'Synthetic restricted parent',stream:'General Tasks',owner:'member@example.test',priority:'High',status:'To Do',due:'2026-12-20',nextAction:'Review'})");
 const parent=f.tables.Tasks[1][0];f.run("changeSubtask("+JSON.stringify(parent)+",'','Synthetic subtask',false)");
 const sub=f.tables.Subtasks[1][0],save=(v,input)=>f.run('saveSubtaskDetails('+[sub,v,input].map(JSON.stringify).join(',')+')');
 assert.equal(f.tables.Subtask_Details,undefined);
 save('0',{owner:'lead@example.test',due:'2026-12-15',priority:'Critical',status:'Open',evidence:''});
 assert.equal(f.run('taskDetails('+JSON.stringify(parent)+').subtasks[0].owner'),'lead@example.test');
 assert.throws(()=>f.run("saveTeamUser('lead@example.test','Viewer')"),/subtasks/);
 f.as('member@example.test');assert.throws(()=>save('1',{status:'Done',evidence:'Unauthorized'}),/Not permitted/);
 assert.throws(()=>f.run('changeSubtask('+[parent,sub,'',true].map(JSON.stringify).join(',')+')'),/Not permitted/);
 f.as('other@example.test');assert.throws(()=>save('1',{status:'Done',evidence:''}),/Not permitted/);
 f.as('lead@example.test');assert.equal(f.run('listTasks(true).tasks.length'),0);
 assert.equal(f.run('listTasks(true).mySubtasks[0].parentId'),'');assert.equal(f.run('listTasks(true).mySubtasks[0].parentTitle'),'Restricted parent task');
 assert.throws(()=>f.run('taskDetails('+JSON.stringify(parent)+')'),/Task not found/);
 save('1',{owner:'other@example.test',due:'2026-12-01',priority:'Low',status:'In Progress',evidence:'Working'});
 assert.equal(f.run('listTasks(true).mySubtasks[0].owner'),'lead@example.test');
 assert.equal(f.run('listTasks(true).mySubtasks[0].due'),'2026-12-15');
 assert.equal(f.run('listTasks(true).mySubtasks[0].priority'),'Critical');
 assert.throws(()=>save('1',{status:'Done',evidence:'Stale'}),/Subtask changed/);
 save('2',{status:'Done',evidence:'Evidence checked'});
 f.as('admin@example.test');assert.equal(f.tables.Subtasks[1][3],'Done');
 assert.equal(f.run('taskDetails('+JSON.stringify(parent)+').subtasks[0].evidence'),'Evidence checked');
 f.run('moveTask('+[parent,'1','Completed'].map(JSON.stringify).join(',')+')');
 assert.throws(()=>save('3',{status:'Open',evidence:'',owner:'',priority:'Medium'}),/Not permitted/);
});

test('typed project columns validate inputs and respect ownership and project boundaries',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");f.run("saveTeamUser('viewer@example.test','Viewer')");
 f.run("saveTask({title:'Synthetic board task',stream:'General Tasks',owner:'member@example.test',priority:'Medium',status:'To Do',due:'2026-12-20',nextAction:'Review'})");
 const id=f.tables.Tasks[1][0],add=(stream,input)=>f.run('addBoardColumn('+[stream,input].map(JSON.stringify).join(',')+')').id,write=(ver,col,value)=>f.run('setBoardValue('+[id,ver,col,value].map(JSON.stringify).join(',')+')');
 assert.equal(f.tables.Board_Columns,undefined);
 const text=add('General Tasks',{name:'Release',type:'Text'}),num=add('General Tasks',{name:'Effort',type:'Number'}),date=add('General Tasks',{name:'Review date',type:'Date'}),choice=add('General Tasks',{name:'Test result',type:'Dropdown',options:['Pass','Fail']}),check=add('General Tasks',{name:'Verified',type:'Checkbox'}),other=add('LMS Development',{name:'Other field',type:'Text'});
 assert.throws(()=>add('General Tasks',{name:'release',type:'Text'}),/already exists/);
 assert.throws(()=>add('General Tasks',{name:'Status',type:'Text'}),/reserved/);
 assert.throws(()=>write('1',other,'No'),/does not belong/);assert.throws(()=>write('1',text,'=1+1'),/formula/);assert.throws(()=>write('1',num,'1e999'),/valid number/);assert.throws(()=>write('1',date,'2026-02-30'),/Invalid date/);assert.throws(()=>write('1',choice,'Unknown'),/valid option/);assert.throws(()=>write('1',check,'Maybe'),/Yes or No/);
 f.as('member@example.test');assert.throws(()=>add('General Tasks',{name:'Unauthorized',type:'Text'}),/Admin only/);
 write('1',text,'v2.1');write('2',num,'12.50');write('3',date,'2026-12-19');write('4',choice,'Pass');write('5',check,'Yes');assert.throws(()=>write('1',text,'stale'),/Task changed/);
 assert.equal(f.run('listTasks(true).tasks[0].customValues['+JSON.stringify(num)+']'),'12.5');
 f.as('viewer@example.test');assert.throws(()=>write('6',text,'no'),/Not permitted/);assert.equal(f.run('listTasks(true).tasks[0].customValues['+JSON.stringify(text)+']'),'v2.1');
 f.as('admin@example.test');assert.throws(()=>f.run('saveTask({...listTasks().tasks[0],stream:"LMS Development"})'),/Clear custom column values/);
 assert.equal(f.tables.Activity.filter(r=>r[3]==='Custom field updated').length,5);
});

test('named board views are private, validated and never mutate tasks',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");f.run("saveTeamUser('viewer@example.test','Viewer')");
 const config={layout:'table',groupBy:'owner',sortKey:'due',sortAsc:true,onlyMine:false,status:'',priority:'High',attention:'overdue',owner:'',hiddenColumns:[]};
 const save=(name,v=config,stream='General Tasks')=>f.run('saveBoardView('+[stream,name,v].map(JSON.stringify).join(',')+')');
 const before=JSON.stringify(f.tables.Tasks);assert.equal(f.tables.Board_Views,undefined);
 const id=save('Management review')[0].id;
 assert.throws(()=>save('management review'),/already exists/);assert.throws(()=>save('Invalid',{...config,layout:'other'}),/Invalid board view/);assert.throws(()=>save('Invalid',{...config,hiddenColumns:['fake']}),/Invalid hidden column/);
 f.as('member@example.test');assert.equal(f.run('listTasks(true).savedViews.length'),0);assert.throws(()=>f.run('deleteBoardView('+JSON.stringify(id)+')'),/View not found/);
 save('Management review');assert.equal(f.run('listTasks(true).savedViews.length'),1);
 f.as('viewer@example.test');save('Read only view');assert.equal(f.run('listTasks(true).savedViews[0].name'),'Read only view');
 f.as('admin@example.test');assert.equal(f.run('listTasks(true).savedViews[0].id'),id);f.run('deleteBoardView('+JSON.stringify(id)+')');assert.equal(f.run('listTasks(true).savedViews.length'),0);assert.equal(JSON.stringify(f.tables.Tasks),before);
});

test('project template creation creates isolated backlog records with valid phase, column and prerequisite references',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 f.run("saveTask({title:'Existing task',stream:'General Tasks',owner:'',priority:'Medium',status:'Backlog',due:'',nextAction:''})");
 const before=JSON.stringify(f.tables.Tasks[1]);const result=f.run("createProjectFromTemplate('Synthetic project','application',true)");
 assert.equal(result.tasks,5);assert.equal(result.subtasks,10);assert.equal(result.dependencies,4);assert.equal(result.phases,5);assert.equal(result.columns,3);
 assert.equal(JSON.stringify(f.tables.Tasks[1]),before);const rows=f.tables.Tasks.slice(2),ids=new Set(rows.map(r=>r[0]));assert.equal(ids.size,5);
 assert.ok(rows.every(r=>r[2]==='Synthetic project'&&r[3]===''&&r[5]==='Backlog'&&r[7]===''));
 assert.ok(f.tables.Subtasks.slice(1).every(r=>ids.has(r[1])));
 assert.ok(f.tables.Task_Dependencies.slice(1).every(r=>ids.has(r[0])&&ids.has(r[1])));
 assert.equal(f.run("listTasks(true).tasks.filter(t=>t.stream==='Synthetic project'&&t.phase).length"),5);
 assert.equal(f.run("listTasks(true).boardColumns['Synthetic project'].length"),3);
 const snapshot=JSON.stringify(f.tables);assert.throws(()=>f.run("createProjectFromTemplate('synthetic project','application',true)"),/already exists/);assert.equal(JSON.stringify(f.tables),snapshot);
 const empty=f.run("createProjectFromTemplate('Synthetic empty','training',false)");assert.equal(empty.tasks,0);assert.equal(empty.phases,5);assert.equal(empty.columns,3);
 const blank=f.run("createProjectFromTemplate('Synthetic blank','blank',false)");assert.equal(blank.phases,0);
 f.as('member@example.test');assert.throws(()=>f.run("createProjectFromTemplate('Unauthorized','general',true)"),/Admin only/);assert.throws(()=>f.run('projectTemplateCatalog()'),/Admin only/);
});

test('project advisory rules match current conditions, preserve scope and never mutate tasks on preview',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('lead@example.test','Team Lead')");f.run("saveTeamUser('member@example.test','Member')");
 const tasks=[['Due soon','2026-12-11','To Do','lead@example.test',''],['Overdue','2026-12-08','Blocked','lead@example.test','Pending approval'],['Done predecessor','2026-12-09','Completed','member@example.test',''],['Ready successor','2026-12-12','To Do','lead@example.test',''],['Undated','', 'Backlog','lead@example.test','']];
 for(const [title,due,status,owner,blocker] of tasks)f.run('saveTask('+JSON.stringify({title,stream:'General Tasks',owner,due,priority:'Medium',status,blocker,nextAction:'Review'})+')');
 const [a,b,p,s]=f.tables.Tasks.slice(1).map(r=>r[0]);f.run('changeSubtask('+[a,'','Review evidence',false].map(JSON.stringify).join(',')+')');const sub=f.tables.Subtasks[1][0];f.run('changeSubtask('+[a,sub,'',true,'0'].map(JSON.stringify).join(',')+')');f.run('setTaskDependencies('+[s,'1',[p]].map(JSON.stringify).join(',')+')');
 assert.equal(f.run("projectRules('General Tasks').version"),'0');
 const config={dueSoon:true,dueDays:3,overdue:true,blocked:true,subtasksReady:true,prerequisitesReady:true,closureReady:true};
 const saved=f.run('saveProjectRules('+['General Tasks','0',config].map(JSON.stringify).join(',')+')');assert.equal(saved.version,'1');
 assert.throws(()=>f.run('saveProjectRules('+['General Tasks','0',config].map(JSON.stringify).join(',')+')'),/Rules changed/);
 assert.throws(()=>f.run('saveProjectRules('+['General Tasks','1',{...config,dueDays:31}].map(JSON.stringify).join(',')+')'),/1–30/);
 const before=JSON.stringify(f.tables),result=f.run("previewProjectRules('General Tasks',null)"),counts=Object.fromEntries(result.rules.map(r=>[r.id,r.count]));
 assert.equal(counts.dueSoon,2);assert.equal(counts.overdue,1);assert.equal(counts.blocked,1);assert.equal(counts.subtasksReady,1);assert.equal(counts.prerequisitesReady,1);assert.equal(counts.closureReady,0);assert.equal(result.mode,'advisory');assert.equal(JSON.stringify(f.tables),before);
 assert.equal(f.run("previewProjectRules('LMS Development',null).rules.length"),0);
 f.as('lead@example.test');const scoped=f.run("previewProjectRules('General Tasks',null)");assert.equal(scoped.rules.find(r=>r.id==='prerequisitesReady').count,0);assert.equal(scoped.rules.find(r=>r.id==='closureReady').restricted,true);assert.throws(()=>f.run('saveProjectRules('+['General Tasks','1',config].map(JSON.stringify).join(',')+')'),/Admin only/);assert.throws(()=>f.run('previewProjectRules('+['General Tasks',config].map(JSON.stringify).join(',')+')'),/Admin only/);
 f.as('admin@example.test');f.run("createProjectFromTemplate('Closure test','blank',false)");f.run("saveTask({title:'Done',stream:'Closure test',owner:'',priority:'Low',status:'Completed',due:'',nextAction:''})");f.run('saveProjectRules('+['Closure test','0',config].map(JSON.stringify).join(',')+')');assert.equal(f.run("previewProjectRules('Closure test',null).rules.find(r=>r.id==='closureReady').count"),1);
});

test('quick creation uses existing validation and batch subtask restoration is scoped',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('lead@example.test','Team Lead')");f.run("saveTeamUser('member@example.test','Member')");
 const a=f.run("quickCreateTask('General Tasks','Synthetic inline','lead@example.test','2026-12-20','High')").id,b=f.run("quickCreateTask('General Tasks','Restricted parent','member@example.test','','Medium')").id;
 assert.equal(f.tables.Tasks[1][5],'Backlog');assert.equal(f.tables.Tasks[1][6],'2026-12-20');assert.equal(f.tables.Tasks[1][7],'2026-12-20');
 for(const id of [a,b])f.run('changeSubtask('+[id,'','Synthetic step',false].map(JSON.stringify).join(',')+')');
 const ids=JSON.stringify([a,b]);assert.equal(Object.keys(f.run('boardSubtaskDetails('+ids+')')).length,2);
 f.as('lead@example.test');const d=f.run('boardSubtaskDetails('+ids+')');assert.equal(d[a].subtasks.length,1);assert.equal(d[b],undefined);
 assert.throws(()=>f.run("quickCreateTask('General Tasks','Unauthorized','','','Medium')"),/Only admin/);
 f.as('admin@example.test');assert.throws(()=>f.run("quickCreateTask('General Tasks','=1+1','','','Medium')"),/formula/);assert.throws(()=>f.run("quickCreateTask('General Tasks','Invalid','unknown@example.test','','Medium')"),/Invalid task fields/);
});

test('manual task order persists within a project, rejects cross-project moves and stale revisions',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 const ids=['First','Second','Third'].map(title=>f.run('quickCreateTask('+['General Tasks',title,'','','Medium'].map(JSON.stringify).join(',')+')').id);
 const other=f.run("quickCreateTask('LMS Development','Other','','','Medium')").id;
 const move=(id,target,before,version)=>f.run('moveBoardTask('+[id,target,before,version].map(JSON.stringify).join(',')+')');
 const snapshot=JSON.stringify(f.tables.Tasks);
 assert.throws(()=>move(ids[0],other,true,'0'),/same project/);
 assert.equal(move(ids[2],ids[0],true,'0').version,'1');
 assert.equal(f.run("listTasks(true).tasks.filter(t=>t.stream==='General Tasks').sort((a,b)=>a.manualRank-b.manualRank)[0].title"),'Third');
 assert.throws(()=>move(ids[0],ids[1],false,'0'),/Board order changed/);
 f.as('member@example.test');assert.throws(()=>move(ids[0],ids[1],false,'1'),/Admin only/);
 f.as('admin@example.test');assert.equal(move(ids[0],ids[1],false,'1').version,'2');assert.equal(JSON.stringify(f.tables.Tasks),snapshot);
});

test('team lead batch restoration reads account and profile scope once per request',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('lead@example.test','Team Lead')");f.run("saveTeamUser('member@example.test','Member')");f.run("saveUserProfile({email:'member@example.test',name:'Synthetic member',manager:'lead@example.test'})");
 const ids=[];for(let i=0;i<6;i++){const id=f.run('quickCreateTask('+['General Tasks','Synthetic task '+i,'member@example.test','','Medium'].map(JSON.stringify).join(',')+')').id;ids.push(id);for(let j=0;j<3;j++)f.run('changeSubtask('+[id,'','Synthetic subtask '+j,false].map(JSON.stringify).join(',')+')');}
 f.as('lead@example.test');
 f.run('var accountReads=0,profileReads=0,originalUsers=users_,originalProfiles=profiles_;users_=()=>{accountReads++;return originalUsers()};profiles_=()=>{profileReads++;return originalProfiles()}');
 const result=f.run('boardSubtaskDetails('+JSON.stringify(ids)+')');
 assert.equal(Object.values(result).flatMap(x=>x.subtasks).length,18);
 assert.ok(Object.values(result).flatMap(x=>x.subtasks).every(s=>s.canUpdate));
 assert.equal(f.run('accountReads'),2);assert.equal(f.run('profileReads'),1);
 f.run('accountReads=0;profileReads=0');assert.equal(f.run('listTasks(true).tasks.length'),6);assert.equal(f.run('accountReads'),1);assert.equal(f.run('profileReads'),1);
});

test('indexed timeline and structured workflow preserve milestone totals and metadata',()=>{
 const f=fixture();f.run('initializeWorkspace()');
 f.run("createWorkflow({stream:'New Joiner KRA',title:'Synthetic employee',owner:'admin@example.test',startDate:'2026-12-09',due:'2026-12-15'})");
 const id=f.tables.Tasks[1][0],sub=f.tables.Subtasks[1][0];
 f.run('changeSubtask('+[id,sub,'',true,'0'].map(JSON.stringify).join(',')+')');
 const board=f.run('workflowBoard().items[0]'),timeline=f.run('timelineData().items[0]');
 assert.equal(board.milestones.length,8);assert.equal(board.milestones.filter(x=>x.done).length,1);
 assert.equal(board.startDate,'2026-12-09');assert.equal(timeline.start,'2026-12-09');assert.equal(timeline.done,1);assert.equal(timeline.total,8);
});

test('project transfer and subtask checkbox concurrency preserve owner and current state',()=>{
 const f=fixture();f.run('initializeWorkspace()');f.run("saveTeamUser('member@example.test','Member')");
 const id=f.run("quickCreateTask('General Tasks','Synthetic transfer','member@example.test','','Medium')").id;
 f.run('changeSubtask('+[id,'','Synthetic step',false].map(JSON.stringify).join(',')+')');const sub=f.tables.Subtasks[1][0];
 f.as('member@example.test');
 assert.throws(()=>f.run('saveTask('+JSON.stringify({id,version:'1',title:'Synthetic transfer',stream:'LMS Development',owner:'member@example.test',priority:'Medium',status:'Backlog',due:'',blocker:'',nextAction:''})+')'),/Only admin can transfer/);
 const toggle=(done,v)=>f.run('changeSubtask('+[id,sub,'',done,v].map(JSON.stringify).join(',')+')');
 assert.equal(toggle(true,'0').subtasks[0].version,'1');
 assert.throws(()=>toggle(false,'0'),/Subtask changed/);
 assert.equal(f.tables.Subtasks[1][3],'Done');
 assert.throws(()=>f.run('changeSubtask('+[id,sub,'',false].map(JSON.stringify).join(',')+')'),/Subtask changed/);
 assert.equal(toggle(false,'1').subtasks[0].version,'2');
 assert.equal(f.tables.Tasks[1][2],'General Tasks');
});

test('synthetic database snapshot can be restored into a separate fixture without changing source records',()=>{
 const source=fixture();source.run('initializeWorkspace()');source.run("saveTeamUser('member@example.test','Member')");
 const id=source.run("quickCreateTask('General Tasks','Synthetic backup record','member@example.test','','Medium')").id;
 source.run('changeSubtask('+[id,'','Synthetic backup step',false].map(JSON.stringify).join(',')+')');
 const sub=source.tables.Subtasks[1][0];
 source.run('changeSubtask('+[id,sub,'',true,'0'].map(JSON.stringify).join(',')+')');
 source.run('addBoardColumn("General Tasks",{name:"Evidence",type:"Text",options:[]})');
 const before=JSON.stringify(source.tables);
 const restored=fixture();restored.run('initializeWorkspace()');
 for(const [name,rows] of Object.entries(JSON.parse(before)))restored.tables[name]=rows;
 restored.run('for(let i=0;i<100;i++)Utilities.getUuid()');
 assert.equal(restored.run('listTasks(true).tasks.length'),1);
 assert.equal(restored.run('taskDetails('+JSON.stringify(id)+').subtasks[0].done'),true);
 assert.equal(restored.run("listTasks(true).boardColumns['General Tasks'][0].name"),'Evidence');
 restored.as('member@example.test');assert.throws(()=>restored.run("quickCreateTask('General Tasks','Unauthorized','','','Medium')"),/Only admin/);
 restored.as('admin@example.test');const newId=restored.run("quickCreateTask('General Tasks','Synthetic recovery write','','','Medium')").id;
 assert.notEqual(newId,id);assert.equal(restored.run('listTasks(true).tasks.length'),2);
 assert.equal(source.run('listTasks(true).tasks.length'),1);
 assert.equal(JSON.stringify(source.tables),before);
});

test('user identities preserve employee details, photo and protected roles',()=>{
 const f=fixture();f.run('initializeWorkspace()');
 const photo='data:image/jpeg;base64,/9j/2Q==';
 const save=(email,role,identity)=>f.run('saveTeamUser('+[email,role,identity].map(JSON.stringify).join(',')+')');
 save('member@example.test','Member',{name:'Synthetic Member',photo});
 f.run("saveUserProfile({email:'member@example.test',name:'Synthetic Member',employeeCode:'E1',designation:'Analyst',manager:'admin@example.test',workstreams:['General Tasks']})");
 assert.equal(f.run("userDirectory().users.find(u=>u.email==='member@example.test').photo"),photo);
 save('member@example.test','Member',{name:'Updated Member'});
 const p=f.run("adminProfiles().profiles.find(u=>u.email==='member@example.test')");
 assert.equal(p.name,'Updated Member');assert.equal(p.employeeCode,'E1');assert.equal(p.manager,'admin@example.test');assert.equal(p.photo,photo);
 assert.equal(f.run("listTasks(true).userNames['member@example.test']"),'Updated Member');
 const before=JSON.stringify(f.tables);
 assert.throws(()=>save('invalid@example.test','Member',{name:'Invalid',photo:'https://example.test/photo.jpg'}),/JPEG/);assert.equal(JSON.stringify(f.tables),before);
 save('admin@example.test','Admin',{name:'Workspace Owner',photo});
 assert.equal(f.run('listTasks(true).user.name'),'Workspace Owner');assert.equal(f.run('listTasks(true).user.photo'),photo);
 save('member@example.test','Member',{name:'Updated Member',photo:''});assert.equal(f.run("userDirectory().users.find(u=>u.email==='member@example.test').photo"),'');
 save('lead@example.test','Team Lead',{name:'Synthetic Lead'});
 f.as('lead@example.test');assert.equal(f.run("listTasks(true).userNames['member@example.test']"),undefined);assert.equal(f.run('listTasks(true).user.name'),'Synthetic Lead');assert.throws(()=>save('lead@example.test','Admin',{name:'Not permitted'}),/Admin only/);
});

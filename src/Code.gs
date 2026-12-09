const STATUSES=['Backlog','To Do','In Progress','Waiting','Blocked','Under Review','Testing','Rework','Completed','Cancelled'];
const STREAMS=['PMS Monthly Operations','New Joiner KRA','KRA Mapping','PMS Application','Recruitment CRM','LMS Development','Policy Management','Organizational KPI','Daily PMS Compliance','General Tasks'];
const HEAD=['id','title','stream','owner','priority','status','originalDue','due','blocker','nextAction','updated','version'];
function setupWorkspace_(){
 const p=PropertiesService.getScriptProperties(), admin=(p.getProperty('ADMIN_EMAIL')||'').trim().toLowerCase();
 if(!admin||Session.getEffectiveUser().getEmail().toLowerCase()!==admin)throw Error('Configure ADMIN_EMAIL as project owner');
 if(p.getProperty('DB_ID'))throw Error('Already configured');
 const db=SpreadsheetApp.create('PMS Workspace - Private Data');
 db.getSheets()[0].setName('Tasks').appendRow(HEAD);
 db.insertSheet('Users').appendRow(['email','role']).appendRow([admin,'Admin']);
 db.insertSheet('Activity').appendRow(['timestamp','actor','taskId','action','detail']);
 p.setProperty('DB_ID',db.getId());
 migrateWorkspace_();
}
function db_(){return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('DB_ID'));}
function users_(){return db_().getSheetByName('Users').getDataRange().getDisplayValues().slice(1).filter(r=>r[0]).map(r=>({email:r[0].trim().toLowerCase(),role:r[1]}));}
function auth_(){const email=Session.getActiveUser().getEmail().trim().toLowerCase();const u=email&&users_().find(x=>x.email===email);if(!u||!['Admin','Member','Viewer'].includes(u.role))throw Error('Access denied');return u;}
function doGet(){auth_();return HtmlService.createHtmlOutputFromFile('Index').setTitle('PMS Workspace');}
function listTasks(){const user=auth_();const rows=db_().getSheetByName('Tasks').getDataRange().getDisplayValues().slice(1);return {user,users:users_().filter(u=>['Admin','Member'].includes(u.role)).map(u=>u.email),streams:STREAMS,statuses:STATUSES,tasks:rows.filter(r=>r[0]).map(r=>Object.fromEntries(HEAD.map((h,i)=>[h,r[i]])))};}
function clean_(v,max){const s=String(v||'').trim();if(s.length>max)throw Error('Field too long');if(/^[=+\-@]/.test(s))throw Error('Text cannot start with a formula character');return s;}
function date_(v){const s=String(v||'');if(s&&(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s+'T00:00:00Z'))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s))throw Error('Invalid date');return s;}
function saveTask(input){
 const user=auth_();if(user.role==='Viewer')throw Error('Read only');
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
 const db=db_(), sheet=db.getSheetByName('Tasks'),rows=sheet.getDataRange().getDisplayValues(),idx=input.id?rows.findIndex((r,i)=>i>0&&r[0]===input.id):-1;
 if(input.id&&idx<0)throw Error('Task not found');
 const old=idx>0?rows[idx]:null;
 if(old&&String(input.version)!==old[11])throw Error('Task changed; refresh');
 if(user.role!=='Admin'&&(!old||old[3]!==user.email))throw Error('Only admin can assign new tasks; members edit their own');
 const title=clean_(input.title,200),stream=String(input.stream),owner=String(input.owner).toLowerCase(),priority=String(input.priority),status=String(input.status),due=date_(input.due),blocker=clean_(input.blocker,2000),next=clean_(input.nextAction,2000);
 if(!title||!STREAMS.includes(stream)||!STATUSES.includes(status)||!['Critical','High','Medium','Low'].includes(priority)||!users_().some(u=>u.email===owner&&u.role!=='Viewer'))throw Error('Invalid task fields');
 if(user.role!=='Admin'&&owner!==old[3])throw Error('Only admin can reassign');
 if(!['Backlog','Completed','Cancelled'].includes(status)&&(!due||!next))throw Error('Due date and next action required');
 if(['Waiting','Blocked'].includes(status)&&!blocker)throw Error('Dependency required');
 if(old&&old[7]!==due&&user.role!=='Admin')throw Error('Only admin can change due date');
 if(old&&tableRows_('Workflow_Meta').some(r=>r[0]===old[0])&&stream!==old[2])throw Error('Cannot change structured workflow type');
 if(status==='Completed'&&old&&tableRows_('Subtasks').some(r=>r[1]===old[0]&&r[3]!=='Done'))throw Error('Complete all subtasks first');
 if(old&&old[7]!==due&&!clean_(input.revisionReason,500))throw Error('Due date revision reason required');
 const id=old?old[0]:Utilities.getUuid(), now=new Date().toISOString(),version=old?Number(old[11])+1:1;
 const row=[id,title,stream,owner,priority,status,old?old[6]||due:due,due,blocker,next,now,String(version)];
 const revisionReason=clean_(input.revisionReason,500);
 const target=sheet.getRange(old?idx+1:sheet.getLastRow()+1,1,1,HEAD.length);target.setNumberFormat('@').setValues([row]);
 db.getSheetByName('Activity').appendRow([now,user.email,id,old?'Updated':'Created',JSON.stringify({before:old,after:row,revisionReason})]);
 return {id};
 }finally{lock.releaseLock();}
}

const EXTRA_TABLES={Notification_Log:['date','recipient','state','timestamp','detail'],Import_Log:['key','taskId','actor','timestamp'],Workflow_Meta:['taskId','reference','department','startDate','updated'],PMS_Snapshot:['month','date','counts','reportedTotal','actor','updated'],Org_KPI:['owner','mapped','propagated','actor','updated'],Compliance_Log:['date','check','status','evidence','actor','updated'],Subtasks:['id','taskId','title','status','updated','actor'],Comments:['id','taskId','timestamp','author','comment'],Daily_Review:['id','date','taskId','decision','actor','timestamp']};
function migrateWorkspace_(){
 const admin=(PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL')||'').toLowerCase();
 if(!admin||Session.getEffectiveUser().getEmail().toLowerCase()!==admin)throw Error('Owner only');
 const db=db_();Object.keys(EXTRA_TABLES).forEach(n=>{if(!db.getSheetByName(n))db.insertSheet(n).appendRow(EXTRA_TABLES[n]);});
}
function tableRows_(name){const s=db_().getSheetByName(name);if(!s)throw Error('Owner must run migrateWorkspace_');return s.getDataRange().getDisplayValues().slice(1);}
function appendText_(name,row){const s=db_().getSheetByName(name);s.getRange(s.getLastRow()+1,1,1,row.length).setNumberFormat('@').setValues([row]);}
function taskAccess_(id,write){const u=auth_(),t=tableRows_('Tasks').find(r=>r[0]===id);if(!t)throw Error('Task not found');if(write&&(u.role==='Viewer'||(u.role!=='Admin'&&t[3]!==u.email)))throw Error('Not permitted');return {u,t};}
function taskDetails(id){taskAccess_(id,false);return {subtasks:tableRows_('Subtasks').filter(r=>r[1]===id).map(r=>({id:r[0],title:r[2],done:r[3]==='Done'})),comments:tableRows_('Comments').filter(r=>r[1]===id).map(r=>({date:r[2],author:r[3],text:r[4]}))};}
function changeSubtask(id,subId,title,done){const l=LockService.getScriptLock();l.waitLock(10000);try{const {u,t}=taskAccess_(id,true);if(['Completed','Cancelled'].includes(t[5]))throw Error('Reopen task first');const rows=tableRows_('Subtasks'),i=rows.findIndex(r=>r[0]===subId&&r[1]===id);if(subId&&i<0)throw Error('Subtask not found');const now=new Date().toISOString();if(i>=0){db_().getSheetByName('Subtasks').getRange(i+2,4,1,3).setNumberFormat('@').setValues([[done===true?'Done':'Open',now,u.email]]);}else{const s=clean_(title,300);if(!s)throw Error('Title required');appendText_('Subtasks',[Utilities.getUuid(),id,s,'Open',now,u.email]);}return taskDetails(id);}finally{l.releaseLock();}}
function addComment(id,comment){const l=LockService.getScriptLock();l.waitLock(10000);try{const {u}=taskAccess_(id,false);if(u.role==='Viewer')throw Error('Read only');const s=clean_(comment,2000);if(!s)throw Error('Comment required');appendText_('Comments',[Utilities.getUuid(),id,new Date().toISOString(),u.email,s]);return taskDetails(id);}finally{l.releaseLock();}}
function dailyReview(){const d=listTasks(),today=Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd');return {date:today,tasks:d.tasks.filter(t=>!['Completed','Cancelled'].includes(t.status)&&(t.status==='Blocked'||t.status==='Waiting'||(t.due&&t.due<=today))),decisions:tableRows_('Daily_Review').filter(r=>r[1]===today)};}
function recordDecision(id,decision){const l=LockService.getScriptLock();l.waitLock(10000);try{const {u}=taskAccess_(id,false);if(u.role!=='Admin')throw Error('Admin only');const s=clean_(decision,2000);if(!s)throw Error('Decision required');appendText_('Daily_Review',[Utilities.getUuid(),Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd'),id,s,u.email,new Date().toISOString()]);return dailyReview();}finally{l.releaseLock();}}

const PMS_STAGES=['KRA Set','Self','Manager Check','Skip Level Manager Check','HR-PMS','Auditor','Management','Approved'];
const DAILY_CHECKS=['Weightage % Check','New Employee Mapping Check','Workflow Mapping Check','Backup Status','Retention sweep','Inactive Employee update','Inactive Manager workflow check','Employee designation and grade update','New joiner downline workflow check'];
function integer_(v){if(v===''||v===null||v===undefined||!Number.isSafeInteger(Number(v))||Number(v)<0)throw Error('Enter a nonnegative integer');return Number(v);}
function admin_(){const u=auth_();if(u.role!=='Admin')throw Error('Admin only');return u;}
function today_(){return Utilities.formatDate(new Date(),'Asia/Kolkata','yyyy-MM-dd');}
function upsert_(name,match,row){const l=LockService.getScriptLock();l.waitLock(10000);try{const i=tableRows_(name).findIndex(match);if(i<0)appendText_(name,row);else db_().getSheetByName(name).getRange(i+2,1,1,row.length).setNumberFormat('@').setValues([row]);}finally{l.releaseLock();}}
function operations(month){const u=auth_();if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('Invalid month');const date=today_();const logs=tableRows_('Compliance_Log');const checks=DAILY_CHECKS.concat(Utilities.formatDate(new Date(),'Asia/Kolkata','u')==='1'?['Org KPI Data Owner Mapping – weekly']:[]);return {user:u,date,stages:PMS_STAGES,snapshots:tableRows_('PMS_Snapshot').filter(r=>r[0]===month).sort((a,b)=>b[1].localeCompare(a[1])).slice(0,2).map(r=>({date:r[1],counts:JSON.parse(r[2]),total:Number(r[3])})),org:tableRows_('Org_KPI').map(r=>({owner:r[0],mapped:Number(r[1]),propagated:Number(r[2])})),checks:checks.map(n=>{const r=logs.find(r=>r[0]===date&&r[1]===n);return {name:n,status:r?r[2]:'Pending',evidence:r?r[3]:'',actor:r?r[4]:''};})};}
function saveSnapshot(month,date,counts,total){const u=admin_();if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!date||date_(date)!==date||date>today_()||!Array.isArray(counts)||counts.length!==PMS_STAGES.length)throw Error('Invalid snapshot');const row=[month,date,JSON.stringify(counts.map(integer_)),String(integer_(total)),u.email,new Date().toISOString()];upsert_('PMS_Snapshot',r=>r[0]===month&&r[1]===date,row);return operations(month);}
function saveOrgKpi(month,owner,mapped,propagated){const u=admin_();owner=clean_(owner,200);mapped=integer_(mapped);propagated=integer_(propagated);if(!owner||propagated>mapped)throw Error('Invalid owner or counts');upsert_('Org_KPI',r=>r[0].toLowerCase()===owner.toLowerCase(),[owner,String(mapped),String(propagated),u.email,new Date().toISOString()]);return operations(month);}
function saveCompliance(month,name,status,evidence){const u=auth_();if(u.role==='Viewer')throw Error('Read only');const d=operations(month);if(!d.checks.some(c=>c.name===name)||!['Pending','Done','Blocked'].includes(status))throw Error('Invalid check');evidence=clean_(evidence,1000);if(status!=='Pending'&&!evidence)throw Error('Evidence or blocker required');upsert_('Compliance_Log',r=>r[0]===d.date&&r[1]===name,[d.date,name,status,evidence,u.email,new Date().toISOString()]);return operations(month);}

const WORKFLOW_TEMPLATES={
 'New Joiner KRA':['Employee master received','Reporting hierarchy confirmed','KRA draft prepared','Reporting Manager review','Final approval and weightage validation','KRA uploaded to PMS','Employee training and communication','Workflow and mapping validation'],
 'KRA Mapping':['Collect departmental KRA draft','Validate KRA and KPI definitions','Confirm targets and weightage','Department Head review','Final approval','Upload and validate in PMS'],
 'Policy Management':['Prepare draft','HR Head review','Division Head review','Management approval','Finalize policy','Publish on HRMS','Employee communication and training'],
 'LMS Development':['Requirement definition','Design and acceptance criteria','Development','Functional testing','User acceptance','Production release and verification']
};
function workflowBoard(){const d=listTasks(),subs=tableRows_('Subtasks'),meta=tableRows_('Workflow_Meta');return {user:d.user,users:users_().filter(x=>x.role!=='Viewer').map(x=>x.email),templates:WORKFLOW_TEMPLATES,items:d.tasks.filter(t=>Object.prototype.hasOwnProperty.call(WORKFLOW_TEMPLATES,t.stream)).map(t=>{const m=meta.find(r=>r[0]===t.id),s=subs.filter(r=>r[1]===t.id);return {...t,reference:m?m[1]:'',department:m?m[2]:'',startDate:m?m[3]:'',milestones:s.map(r=>({id:r[0],title:r[2],done:r[3]==='Done'}))};})};}
function createWorkflow(input){
 const u=admin_(),stream=String(input.stream),title=clean_(input.title,200),owner=String(input.owner).toLowerCase(),due=date_(input.due),start=date_(input.startDate),reference=clean_(input.reference,150),department=clean_(input.department,150);
 if(!Object.prototype.hasOwnProperty.call(WORKFLOW_TEMPLATES,stream)||!title||!due||!start||due<start||!users_().some(x=>x.email===owner&&x.role!=='Viewer'))throw Error('Invalid workflow fields');
 const l=LockService.getScriptLock();l.waitLock(10000);
 try{const id=Utilities.getUuid(),now=new Date().toISOString(),steps=WORKFLOW_TEMPLATES[stream];
 appendText_('Tasks',[id,title,stream,owner,'Medium','To Do',due,due,'',steps[0],now,'1']);
 appendText_('Workflow_Meta',[id,reference,department,start,now]);
 const sheet=db_().getSheetByName('Subtasks'),rows=steps.map(s=>[Utilities.getUuid(),id,s,'Open',now,u.email]);sheet.getRange(sheet.getLastRow()+1,1,rows.length,6).setNumberFormat('@').setValues(rows);
 appendText_('Activity',[now,u.email,id,'Workflow created',JSON.stringify({stream,reference,department})]);return id;
 }finally{l.releaseLock();}
}
function listTeamUsers(){admin_();return users_();}
function saveTeamUser(email,role){const u=admin_();email=String(email||'').trim().toLowerCase();if(!/^[a-z0-9][a-z0-9._%+\-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)||!['Admin','Member','Viewer'].includes(role))throw Error('Invalid account or role');const owner=(PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL')||'').trim().toLowerCase();if((email===owner||email===u.email)&&role!=='Admin')throw Error('Cannot downgrade owner or own admin account');const l=LockService.getScriptLock();l.waitLock(10000);try{const rows=tableRows_('Users'),i=rows.findIndex(r=>r[0].trim().toLowerCase()===email);if(role==='Viewer'&&tableRows_('Tasks').some(r=>r[3]===email&&!['Completed','Cancelled'].includes(r[5])))throw Error('Reassign open tasks before changing to Viewer');const sheet=db_().getSheetByName('Users');sheet.getRange(i<0?sheet.getLastRow()+1:i+2,1,1,2).setNumberFormat('@').setValues([[email,role]]);appendText_('Activity',[new Date().toISOString(),u.email,'','User role updated',JSON.stringify({email,role})]);return users_();}finally{l.releaseLock();}}

function workloadReport(){const d=listTasks(),today=today_();return {date:today,rows:[...new Set(d.users.concat(d.tasks.map(t=>t.owner)))].map(owner=>{const all=d.tasks.filter(t=>t.owner===owner),open=all.filter(t=>!['Completed','Cancelled'].includes(t.status));return {owner,open:open.length,dueToday:open.filter(t=>t.due===today).length,overdue:open.filter(t=>t.due&&t.due<today).length,blocked:open.filter(t=>['Blocked','Waiting'].includes(t.status)).length,completed:all.filter(t=>t.status==='Completed').length};})};}
function importTasks(csv,commit){const u=admin_();if(typeof csv!=='string'||csv.length>200000)throw Error('CSV exceeds limit');const rows=Utilities.parseCsv(csv.replace(/^\uFEFF/,''));const expected=['key','title','stream','owner','priority','status','due','blocker','nextAction'];if(JSON.stringify(rows.shift())!==JSON.stringify(expected)||rows.length>200)throw Error('Use exact template; maximum 200 rows');const owners=users_().filter(x=>['Admin','Member'].includes(x.role)).map(x=>x.email);const l=LockService.getScriptLock();l.waitLock(10000);try{const existing=new Set(tableRows_('Import_Log').map(r=>r[0])),seen=new Set(),errors=[],valid=[];rows.forEach((r,i)=>{try{if(r.every(x=>!x.trim()))return;if(r.length!==expected.length)throw Error('Wrong column count');const [key,title,stream,owner,priority,status,due,blocker,next]=r.map(x=>x.trim());if(!key||!title||!STREAMS.includes(stream)||!owners.includes(owner.toLowerCase())||!['Critical','High','Medium','Low'].includes(priority)||!STATUSES.includes(status))throw Error('Invalid key, title, stream, owner, priority or status');[key,title,blocker,next].forEach((v,j)=>clean_(v,[100,200,2000,2000][j]));date_(due);if(!['Backlog','Completed','Cancelled'].includes(status)&&(!due||!next))throw Error('Due date and next action required');if(['Waiting','Blocked'].includes(status)&&!blocker)throw Error('Blocker required');if(seen.has(key))throw Error('Duplicate key in file');seen.add(key);if(!existing.has(key))valid.push([key,title,stream,owner.toLowerCase(),priority,status,due,blocker,next]);}catch(e){errors.push({row:i+2,error:e.message});}});if(errors.length||commit!==true)return {errors,ready:valid.length,skipped:seen.size-valid.length,imported:0};const now=new Date().toISOString();valid.forEach(r=>{const [key,title,stream,owner,priority,status,due,blocker,next]=r,id=Utilities.getUuid();appendText_('Tasks',[id,title,stream,owner,priority,status,due,due,blocker,next,now,'1']);appendText_('Import_Log',[key,id,u.email,now]);appendText_('Activity',[now,u.email,id,'Imported',JSON.stringify({key})]);});return {errors:[],ready:valid.length,skipped:seen.size-valid.length,imported:valid.length};}finally{l.releaseLock();}}

function reminderPlan_(){const today=today_(),owners=users_().filter(u=>['Admin','Member'].includes(u.role)),tasks=tableRows_('Tasks').filter(r=>!['Completed','Cancelled'].includes(r[5])&&r[7]&&r[7]<=today);return owners.map(u=>({email:u.email,tasks:tasks.filter(r=>r[3]===u.email).map(r=>({id:r[0],due:r[7],priority:r[4]}))})).filter(x=>x.tasks.length);}
function reminderPreview(){admin_();return {enabled:PropertiesService.getScriptProperties().getProperty('REMINDERS_ENABLED')==='true',date:today_(),recipients:reminderPlan_().map(x=>({email:x.email,count:x.tasks.length}))};}
function sendDailyReminders_(){const p=PropertiesService.getScriptProperties();if(p.getProperty('REMINDERS_ENABLED')!=='true')return;const lock=LockService.getScriptLock();lock.waitLock(10000);try{const date=today_(),log=tableRows_('Notification_Log'),plan=reminderPlan_();let quota=MailApp.getRemainingDailyQuota();plan.forEach(x=>{if(quota<=0||log.some(r=>r[0]===date&&r[1]===x.email&&['Sending','Sent'].includes(r[2])))return;const at=new Date().toISOString();appendText_('Notification_Log',[date,x.email,'Sending',at,String(x.tasks.length)]);try{MailApp.sendEmail(x.email,'PMS Workspace: tasks requiring attention','You have '+x.tasks.length+' open tasks due today or overdue. Sign in to your approved PMS Workspace to review and update them. No employee details are included in this email.');quota--;appendText_('Notification_Log',[date,x.email,'Sent',new Date().toISOString(),String(x.tasks.length)]);}catch(e){appendText_('Notification_Log',[date,x.email,'Failed',new Date().toISOString(),'Delivery attempt failed; inspect execution logs']);}});}finally{lock.releaseLock();}}
function configureReminderTrigger_(){const p=PropertiesService.getScriptProperties(),owner=(p.getProperty('ADMIN_EMAIL')||'').trim().toLowerCase();if(!owner||Session.getEffectiveUser().getEmail().toLowerCase()!==owner)throw Error('Owner only');if(p.getProperty('REMINDERS_ENABLED')!=='true')throw Error('Explicitly set REMINDERS_ENABLED=true after approval');ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='sendDailyReminders_').forEach(t=>ScriptApp.deleteTrigger(t));ScriptApp.newTrigger('sendDailyReminders_').timeBased().everyDays(1).atHour(9).inTimezone('Asia/Kolkata').create();}

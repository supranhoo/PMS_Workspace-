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
}
function db_(){return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('DB_ID'));}
function users_(){return db_().getSheetByName('Users').getDataRange().getDisplayValues().slice(1).filter(r=>r[0]).map(r=>({email:r[0].trim().toLowerCase(),role:r[1]}));}
function auth_(){const email=Session.getActiveUser().getEmail().trim().toLowerCase();const u=email&&users_().find(x=>x.email===email);if(!u||!['Admin','Member','Viewer'].includes(u.role))throw Error('Access denied');return u;}
function doGet(){auth_();return HtmlService.createHtmlOutputFromFile('Index').setTitle('PMS Workspace');}
function listTasks(){const user=auth_();const rows=db_().getSheetByName('Tasks').getDataRange().getDisplayValues().slice(1);return {user,users:users_().map(u=>u.email),streams:STREAMS,statuses:STATUSES,tasks:rows.filter(r=>r[0]).map(r=>Object.fromEntries(HEAD.map((h,i)=>[h,r[i]])))};}
function clean_(v,max){const s=String(v||'').trim();if(s.length>max)throw Error('Field too long');if(/^[=+\-@]/.test(s))throw Error('Text cannot start with a formula character');return s;}
function date_(v){const s=String(v||'');if(s&&!/^\d{4}-\d{2}-\d{2}$/.test(s))throw Error('Invalid date');return s;}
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
 const id=old?old[0]:Utilities.getUuid(), now=new Date().toISOString(),version=old?Number(old[11])+1:1;
 const row=[id,title,stream,owner,priority,status,old?old[6]||due:due,due,blocker,next,now,String(version)];
 const target=sheet.getRange(old?idx+1:sheet.getLastRow()+1,1,1,HEAD.length);target.setNumberFormat('@').setValues([row]);
 db.getSheetByName('Activity').appendRow([now,user.email,id,old?'Updated':'Created',JSON.stringify({before:old,after:row})]);
 return {id};
 }finally{lock.releaseLock();}
}

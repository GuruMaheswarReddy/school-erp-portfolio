import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import {downloadAttendance} from './attendance-export.js';
import {requestJson} from './api-client.js';

const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const grades=Array.from({length:12},(_,i)=>'Grade '+(i+1));
const labels={admin:'Super Admin',teacher:'Teacher',student:'Student'};
const initialStudent={name:'',grade:'Grade 8',email:''};
const initialAccount={name:'',username:'',role:'teacher',grade:'Grade 8',student_id:'',password:''};
const initialAssignment={title:'',description:'',grade:'Grade 8',due_date:today()};
const demoAccounts=[['admin','demo1234','Super Admin'],['teacher','teacher1234','Teacher'],['student','student1234','Student']];

function Grade({value,onChange,disabled=false}) {
  return <select value={value} onChange={e=>onChange(e.target.value)} disabled={disabled}>{grades.map(g=><option key={g}>{g}</option>)}</select>;
}
function Field({label,value,onChange,...props}) {
  return <label>{label}<input value={value} onChange={e=>onChange(e.target.value)} {...props}/></label>;
}
function App(){
  const [token,setToken]=useState(''),[user,setUser]=useState(null),[username,setUsername]=useState('admin'),[pw,setPw]=useState('');
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[date,setDate]=useState(today),[students,setStudents]=useState([]),[query,setQuery]=useState('');
  const [form,setForm]=useState(initialStudent),[accountForm,setAccountForm]=useState(initialAccount),[assignmentForm,setAssignmentForm]=useState(initialAssignment);
  const [accounts,setAccounts]=useState([]),[assignments,setAssignments]=useState([]),[history,setHistory]=useState([]),[mode,setMode]=useState('demo');
  const [busy,setBusy]=useState(false),[showAdd,setShowAdd]=useState(false),[editId,setEditId]=useState(null),[editAccount,setEditAccount]=useState(null),[tab,setTab]=useState('Overview');
  const [historyStudent,setHistoryStudent]=useState(null);
  const isAdmin=user?.role==='admin', isStudent=user?.role==='student';
  const activeToken=useRef('');
  function clearSession(){
    activeToken.current='';
    setToken('');setUser(null);setPw('');setStudents([]);setAccounts([]);setAssignments([]);setHistory([]);
    setHistoryStudent(null);setShowAdd(false);setQuery('');setEditId(null);setEditAccount(null);setTab('Overview');
    setForm(initialStudent);setAccountForm(initialAccount);setAssignmentForm(initialAssignment);
  }
  async function api(path,options={}){
    return requestJson(path,options,token,expiredToken=>{
      // An old response must never sign out a newly authenticated user.
      if(activeToken.current===expiredToken)clearSession();
    });
  }
  async function run(fn,message=''){
    setBusy(true);setError('');setNotice('');
    try{await fn();if(message)setNotice(message);}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function load(){
    const list=await api('/students?date='+encodeURIComponent(date));
    setStudents(list);setAssignments(await api('/assignments'));
    if(isAdmin)setAccounts(await api('/accounts'));
    if(isStudent&&list[0]){setHistoryStudent(list[0]);setHistory(await api('/students/'+list[0].id+'/history'));}
  }
  useEffect(()=>{api('/health').then(x=>setMode(x.mode)).catch(()=>setError('Start the backend server first.'));},[]);
  useEffect(()=>{if(token&&user)run(load);},[token,date]);
  async function login(e){
    e.preventDefault();
    await run(async()=>{
      const data=await api('/login',{method:'POST',body:JSON.stringify({username,password:pw})});
      activeToken.current=data.token;setToken(data.token);setUser(data.user);setPw('');setTab('Overview');
      setStudents([]);setAccounts([]);setAssignments([]);setHistory([]);setHistoryStudent(null);setShowAdd(false);setQuery('');setEditId(null);setEditAccount(null);
    });
  }
  async function logout(){
    await run(async()=>{await api('/logout',{method:'POST'});clearSession();});
  }
  async function saveStudent(e){
    e.preventDefault();
    await run(async()=>{await api('/students'+(editId?'/'+editId:''),{method:editId?'PUT':'POST',body:JSON.stringify(form)});setForm(initialStudent);setShowAdd(false);setEditId(null);await load();},'Student saved.');
  }
  function editStudent(s){setEditId(s.id);setForm({name:s.name,grade:s.grade,email:s.email});setShowAdd(true);}
  async function mark(id,status){
    await run(async()=>{await api('/attendance/'+id,{method:'PUT',body:JSON.stringify({date,status})});await load();if(historyStudent?.id===id)setHistory(await api('/students/'+id+'/history'));},'Attendance saved.');
  }
  async function removeStudent(id){
    if(!window.confirm('Remove this fictional student and their linked records?'))return;
    await run(async()=>{await api('/students/'+id,{method:'DELETE'});if(historyStudent?.id===id){setHistoryStudent(null);setHistory([]);}await load();},'Student removed.');
  }
  async function viewHistory(s){await run(async()=>{setHistoryStudent(s);setHistory(await api('/students/'+s.id+'/history'));setTab('Attendance');});}
  async function saveAccount(e){
    e.preventDefault();
    await run(async()=>{await api('/accounts'+(editAccount?'/'+editAccount:''),{method:editAccount?'PUT':'POST',body:JSON.stringify(accountForm)});setEditAccount(null);setAccountForm(initialAccount);await load();},'User account saved.');
  }
  function editUser(a){setEditAccount(a.id);setAccountForm({name:a.name,username:a.username,role:a.role,grade:a.grade||'Grade 8',student_id:a.student_id||'',password:''});}
  async function removeAccount(id){
    if(!window.confirm('Remove this sample account? Its access will end.'))return;
    await run(async()=>{await api('/accounts/'+id,{method:'DELETE'});await load();},'Account removed.');
  }
  async function createAssignment(e){
    e.preventDefault();
    await run(async()=>{await api('/assignments',{method:'POST',body:JSON.stringify(assignmentForm)});setAssignmentForm({...initialAssignment,grade:user.grade||'Grade 8'});await load();},'Assignment published.');
  }
  async function deleteAssignment(id){
    if(!window.confirm('Remove this sample assignment?'))return;
    await run(async()=>{await api('/assignments/'+id,{method:'DELETE'});await load();},'Assignment removed.');
  }
  async function setCompletion(id,completed){
    await run(async()=>{await api('/assignments/'+id+'/completion',{method:'PUT',body:JSON.stringify({completed})});await load();},'Assignment status saved.');
  }
  if(!token)return <main className="login">
    <section className="intro"><span className="brand">◈ CLASSROOM</span><h1>One school.<br/>Every role.</h1><p>Manage your school, teach your class, or track your learning in a single role-based workspace.</p><span className="tag">REACT · EXPRESS · MYSQL</span></section>
    <form className="login-card" onSubmit={login}><p className="eyebrow">SCHOOL WORKSPACE</p><h2>Sign in</h2><p className="muted">Separate accounts and permissions for every role</p>
      {mode==='demo'&&<div className="demo-roles">{demoAccounts.map(([u,p,l])=><button type="button" key={u} className={username===u?'demo-role selected':'demo-role'} onClick={()=>{setUsername(u);setPw(p);}}>{l}</button>)}</div>}
      <Field label="Username" value={username} onChange={setUsername} required autoComplete="username"/>
      <Field label="Password" value={pw} onChange={setPw} type="password" required autoComplete="current-password"/>
      {mode==='demo'&&<p className="hint">Select a demo role above to fill its sample credentials. Never use actual student data.</p>}
      {error&&<p className="error" role="alert">{error}</p>}<button className="primary" disabled={busy}>Sign in →</button>
    </form></main>;
  const filtered=students.filter(s=>(s.name+' '+s.grade+' '+s.email).toLowerCase().includes(query.toLowerCase()));
  const stats=isStudent?[
    ['Present',history.filter(s=>s.status==='Present').length,'Recorded days'],
    ['Absent',history.filter(s=>s.status==='Absent').length,'Recorded days'],
    ['Assignments',assignments.length,'Your class'],
    ['Completed',assignments.filter(a=>a.completed).length,'Marked by you']
  ]:[
    ['Total students',students.length,isAdmin?'All enrolled':'Your class'],
    ['Present',students.filter(s=>s.status==='Present').length,'On time'],
    ['Absent',students.filter(s=>s.status==='Absent').length,'Not in class'],
    ['Late',students.filter(s=>s.status==='Late').length,'Arrived late']
  ];
  const navigation=isAdmin?['Overview','Students','Attendance','Accounts','Assignments']:isStudent?['Overview','Attendance','Assignments']:['Overview','Students','Attendance','Assignments'];
  const studentTable=<div className="table-wrap"><table><thead><tr><th>Student</th><th>Grade</th><th>Attendance</th><th>Actions</th></tr></thead><tbody>{filtered.map(s=><tr key={s.id}><td><div className="person"><span className="avatar">{s.name.slice(0,1)}</span><div><b>{s.name}</b><small>{s.email}</small></div></div></td><td>{s.grade}</td><td><select aria-label={'Attendance for '+s.name} className={'status '+(s.status||'unmarked').toLowerCase()} disabled={busy} value={s.status||''} onChange={e=>mark(s.id,e.target.value)}><option value="" disabled>Not marked</option>{['Present','Absent','Late'].map(x=><option key={x}>{x}</option>)}</select></td><td><div className="row-actions"><button className="text-button" onClick={()=>viewHistory(s)}>History</button>{isAdmin&&<><button className="text-button" onClick={()=>editStudent(s)}>Edit</button><button className="remove" disabled={busy} onClick={()=>removeStudent(s.id)}>Remove</button></>}</div></td></tr>)}</tbody></table>{filtered.length===0&&<p className="empty">No matching students.</p>}</div>;
  const register=<section className="panel"><div className="panel-head"><div><h2>{tab==='Students'?'Student records':'Attendance register'}</h2><p className="muted">{isAdmin?'All grades':'Your assigned grade only'}</p></div><div className="filters"><Field label="Date" type="date" value={date} onChange={setDate} required/><Field label="Search" placeholder="Name or grade" value={query} onChange={setQuery}/><button className="primary export-button" disabled={busy||!filtered.length||!date} onClick={()=>downloadAttendance(filtered,date)}>Export CSV</button></div></div>{studentTable}</section>;
  const historyPanel=<section className="panel"><div className="panel-head"><div><h2>{isStudent?'My attendance':'Attendance history'+(historyStudent?' • '+historyStudent.name:'')}</h2><p className="muted">Up to 90 most recent recorded days.</p></div></div><div className="table-wrap"><table><thead><tr><th>Date</th><th>Status</th></tr></thead><tbody>{history.map(r=><tr key={r.date}><td>{r.date}</td><td><span className={'badge '+r.status.toLowerCase()}>{r.status}</span></td></tr>)}</tbody></table>{!history.length&&<p className="empty">No attendance records yet.</p>}</div></section>;
  return <div className="shell">
    <aside><div className="brand">◈ CLASSROOM</div><p className="small">SCHOOL ERP • PERSONAL DEMO</p><div className="role-card"><span className="avatar">{user.name[0]}</span><div><b>{labels[user.role]}</b><small>{user.name}</small>{user.grade&&<small>{user.grade}</small>}</div></div>
    {navigation.map(n=><button key={n} className={'nav '+(tab===n?'active':'')} onClick={()=>{setTab(n);setShowAdd(false);setError('');setNotice('');}}>{n}</button>)}
    <div className="side-footer"><p>Data: {mode==='demo'?'Temporary sample data':'MySQL'}</p><button onClick={logout}>Sign out</button></div></aside>
    <main className="workspace"><header><div><p className="eyebrow">{labels[user.role].toUpperCase()} WORKSPACE</p><h1>{tab==='Overview'?(isAdmin?'School dashboard':isStudent?'My learning dashboard':'My class dashboard'):tab}</h1><p className="muted">{isAdmin?'Manage school records, attendance and accounts.':isStudent?'View your profile, attendance and assignments.':'Manage attendance and assignments for your assigned grade.'}</p></div>
    {isAdmin&&['Overview','Students','Attendance'].includes(tab)&&<button className="primary" onClick={()=>{setEditId(null);setForm(initialStudent);setShowAdd(!showAdd)}}>+ Add student</button>}</header>
    {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="success" role="status">{notice}</p>}
    {tab==='Overview'&&<section className="stats">{stats.map(([label,count,desc])=><article key={label}><p>{label}</p><strong>{count}</strong><span>{desc}</span></article>)}</section>}
    {isStudent&&tab==='Overview'&&students[0]&&<section className="panel profile-panel"><span className="avatar large">{students[0].name[0]}</span><div><p className="eyebrow">MY PROFILE</p><h2>{students[0].name}</h2><p className="muted">{students[0].grade} • {students[0].email}</p><p>Today's selected attendance: <b>{students[0].status||'Not marked'}</b></p></div></section>}
    {showAdd&&isAdmin&&<form className="add-form" onSubmit={saveStudent}><h2>{editId?'Edit student':'New student'}</h2><div><Field label="Full name" required maxLength={100} value={form.name} onChange={name=>setForm({...form,name})}/><label>Grade<Grade value={form.grade} onChange={grade=>setForm({...form,grade})}/></label><Field label="Sample email" type="email" required value={form.email} onChange={email=>setForm({...form,email})}/></div><button className="primary" disabled={busy}>Save student</button> <button type="button" onClick={()=>{setShowAdd(false);setEditId(null)}}>Cancel</button></form>}
    {!isStudent&&['Overview','Students','Attendance'].includes(tab)&&register}
    {tab==='Attendance'&&(isStudent||historyStudent)&&historyPanel}
    {isStudent&&tab==='Overview'&&historyPanel}
    {tab==='Accounts'&&isAdmin&&<>
      <section className="panel form-section"><h2>{editAccount?'Edit account':'Create teacher or student login'}</h2><p className="muted">Only the Super Admin can create, update or revoke staff and student accounts.</p>
      <form onSubmit={saveAccount} className="form-grid"><Field label="Display name" required value={accountForm.name} onChange={name=>setAccountForm({...accountForm,name})}/><Field label="Username (lowercase)" required disabled={!!editAccount} value={accountForm.username} onChange={username=>setAccountForm({...accountForm,username})}/><label>Role<select value={accountForm.role} disabled={!!editAccount} onChange={e=>setAccountForm({...accountForm,role:e.target.value})}><option value="teacher">Teacher</option><option value="student">Student</option></select></label>
      {accountForm.role==='teacher'?<label>Assigned grade<Grade value={accountForm.grade} onChange={grade=>setAccountForm({...accountForm,grade})}/></label>:<label>Linked student<select required disabled={!!editAccount} value={accountForm.student_id} onChange={e=>setAccountForm({...accountForm,student_id:e.target.value})}><option value="">Select a student</option>{students.map(s=><option key={s.id} value={s.id}>{s.name} • {s.grade}</option>)}</select></label>}
      <Field label={editAccount?'New password (optional)':'Temporary sample password'} type="password" minLength={10} required={!editAccount} value={accountForm.password} onChange={password=>setAccountForm({...accountForm,password})}/>
      <div className="form-actions"><button className="primary" disabled={busy}>Save account</button>{editAccount&&<button type="button" onClick={()=>{setEditAccount(null);setAccountForm(initialAccount)}}>Cancel</button>}</div></form></section>
      <section className="panel"><div className="panel-head"><h2>Teacher & student accounts ({accounts.length})</h2></div><div className="table-wrap"><table><thead><tr><th>Name / username</th><th>Role</th><th>Assignment</th><th>Actions</th></tr></thead><tbody>{accounts.map(a=><tr key={a.id}><td><b>{a.name}</b><br/><small>{a.username}</small></td><td>{labels[a.role]}</td><td>{a.grade||students.find(s=>s.id===a.student_id)?.name||'Linked student'}</td><td><button className="text-button" onClick={()=>editUser(a)}>Edit</button><button className="remove" disabled={busy} onClick={()=>removeAccount(a.id)}>Remove</button></td></tr>)}</tbody></table>{!accounts.length&&<p className="empty">No teacher or student accounts yet.</p>}</div></section>
    </>}
    {tab==='Assignments'&&<>
      {!isStudent&&<section className="panel form-section"><h2>Publish class assignment</h2><p className="muted">Assignments are available only to students in the selected grade.</p><form className="form-grid" onSubmit={createAssignment}><Field label="Title" required value={assignmentForm.title} onChange={title=>setAssignmentForm({...assignmentForm,title})}/><label>Grade<Grade disabled={!isAdmin} value={isAdmin?assignmentForm.grade:user.grade} onChange={grade=>setAssignmentForm({...assignmentForm,grade})}/></label><Field label="Due date" type="date" required value={assignmentForm.due_date} onChange={due_date=>setAssignmentForm({...assignmentForm,due_date})}/><label className="full-span">Instructions<textarea value={assignmentForm.description} required maxLength={2000} onChange={e=>setAssignmentForm({...assignmentForm,description:e.target.value})}/></label><div className="form-actions"><button className="primary" disabled={busy}>Publish assignment</button></div></form></section>}
      <section className="panel form-section"><h2>{isStudent?'My assignments':'Class assignments'}</h2><div className="assignment-grid">{assignments.map(a=><article key={a.id} className="assignment"><div className="assignment-top"><span className="badge neutral">{a.grade}</span><small>Due {a.due_date}</small></div><h3>{a.title}</h3><p>{a.description}</p>{isStudent?<button className={a.completed?'completed':'primary'} disabled={busy} onClick={()=>setCompletion(a.id,!a.completed)}>{a.completed?'✓ Completed — undo':'Mark completed'}</button>:<div className="row-actions"><span>{a.submission_count} marked complete</span>{(isAdmin||a.author_id===user.id)&&<button className="remove" disabled={busy} onClick={()=>deleteAssignment(a.id)}>Remove</button>}</div>}</article>)}</div>{!assignments.length&&<p className="empty">No assignments yet.</p>}</section>
    </>}
    <footer>Portfolio demonstration • Fictional records only. Not for real school information.</footer></main></div>;
}
createRoot(document.getElementById('root')).render(<App/>);

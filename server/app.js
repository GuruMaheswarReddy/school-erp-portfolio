import express from 'express';
import { randomBytes } from 'node:crypto';
import { memoryRepository } from './repository.js';
import { hashPassword, checkPassword, publicAccount } from './accounts.js';
import { createLoginLimiter } from './login-limiter.js';

const validDate = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
const grades=Array.from({length:12},(_,i)=>'Grade '+(i+1));
const clean=(v,max)=>typeof v==='string'&&v.trim()&&v.trim().length<=max?v.trim():null;
const validPassword=p=>typeof p==='string'&&p.length>=10&&p.length<=128;
const fail=(res,status,error)=>res.status(status).json({error});

export function createApp({repository=memoryRepository(),password='demo1234',demo=true,loginLimiter=createLoginLimiter()}={}) {
  const app=express(), sessions=new Map();
  const adminHash=hashPassword(password);
  const admin={id:0,username:'admin',name:'School Administrator',role:'admin',grade:null,student_id:null};
  app.disable('x-powered-by');
  app.use(express.json({limit:'10kb'}));
  app.get('/api/health',(_,res)=>res.json({ok:true,mode:demo?'demo':'mysql'}));
  app.post('/api/login',async(req,res)=>{
    // Use the direct peer IP; do not trust a spoofable forwarded header.
    const attempt=loginLimiter.consume(req.ip || req.socket.remoteAddress || 'unknown');
    if(!attempt.allowed){
      res.set('Retry-After',String(attempt.retryAfter));
      return fail(res,429,'Too many login attempts. Please wait and try again.');
    }
    const {username,password:pw}=req.body||{};
    if(typeof username!=='string'||username.length>40||typeof pw!=='string')return fail(res,401,'Invalid username or password');
    const account=username==='admin'?{...admin,password_hash:adminHash}:await repository.account(username);
    // Check the same cost for an unknown account to limit username timing differences.
    const valid=checkPassword(pw,account?.password_hash||adminHash);
    if(!account||!valid)return fail(res,401,'Invalid username or password');
    const now=Date.now();for(const [key,session] of sessions)if(session.expiry<=now)sessions.delete(key);
    const token=randomBytes(32).toString('hex');sessions.set(token,{id:account.id,expiry:now+3600000});
    res.json({token,user:publicAccount(account)});
  });
  app.use('/api',async(req,res,next)=>{
    const token=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    const session=sessions.get(token);
    if(!session||session.expiry<=Date.now())return fail(res,401,'Please sign in again');
    const account=session.id===0?admin:await repository.accountById(session.id);
    if(!account){sessions.delete(token);return fail(res,401,'Account no longer available');}
    req.token=token;req.user=account;
    if(account.role==='student'){
      const student=await repository.student(account.student_id);
      if(!student)return fail(res,401,'Student record no longer available');
      req.student=student;
    }
    next();
  });
  const adminOnly=(req,res,next)=>req.user.role==='admin'?next():fail(res,403,'Super Admin only');
  const staffOnly=(req,res,next)=>req.user.role!=='student'?next():fail(res,403,'Staff only');
  const userGrade=req=>req.user.role==='student'?req.student.grade:req.user.role==='teacher'?req.user.grade:null;
  function editable(req,student){return req.user.role==='admin'||(req.user.role==='teacher'&&req.user.grade===student.grade);}
  function studentData(body){
    const name=clean(body?.name,100),email=clean(body?.email,150)?.toLowerCase(),grade=body?.grade;
    return name&&email&&grades.includes(grade)&&/^\S+@\S+\.\S+$/.test(email)?{name,grade,email}:null;
  }
  app.get('/api/me',(req,res)=>res.json({...publicAccount(req.user),student:req.student||null}));
  app.post('/api/logout',(req,res)=>{sessions.delete(req.token);res.sendStatus(204);});
  app.get('/api/students',async(req,res)=>{
    const date=req.query.date;if(!validDate(date))return fail(res,400,'Choose a valid date');
    const list=await repository.list(date);
    res.json(list.filter(s=>req.user.role==='admin'||(req.user.role==='teacher'?s.grade===req.user.grade:s.id===req.student.id)));
  });
  app.post('/api/students',adminOnly,async(req,res)=>{
    const data=studentData(req.body);if(!data)return fail(res,400,'Enter a valid name, grade and email');
    res.status(201).json(await repository.add(data));
  });
  app.put('/api/students/:id',adminOnly,async(req,res)=>{
    const data=studentData(req.body);if(!data)return fail(res,400,'Enter a valid name, grade and email');
    if(!await repository.update(Number(req.params.id),data))return fail(res,404,'Student not found');res.json({ok:true});
  });
  app.delete('/api/students/:id',adminOnly,async(req,res)=>{
    if(!await repository.remove(Number(req.params.id)))return fail(res,404,'Student not found');res.sendStatus(204);
  });
  app.get('/api/students/:id/history',async(req,res)=>{
    const student=await repository.student(Number(req.params.id));if(!student)return fail(res,404,'Student not found');
    if(!editable(req,student)&&!(req.user.role==='student'&&req.student.id===student.id))return fail(res,403,'Access denied');
    res.json(await repository.history(student.id));
  });
  app.put('/api/attendance/:id',staffOnly,async(req,res)=>{
    const {date,status}=req.body||{};
    if(!validDate(date)||!['Present','Absent','Late'].includes(status))return fail(res,400,'Invalid date or attendance status');
    const student=await repository.student(Number(req.params.id));
    if(!student)return fail(res,404,'Student not found');
    if(!editable(req,student))return fail(res,403,'This student is outside your assigned class');
    await repository.mark(student.id,date,status);res.json({ok:true});
  });
  app.get('/api/accounts',adminOnly,async(req,res)=>res.json((await repository.accounts()).map(publicAccount)));
  app.post('/api/accounts',adminOnly,async(req,res)=>{
    const {username,role,grade,student_id,password:pw}=req.body||{};const name=clean(req.body?.name,100);
    if(!name||typeof username!=='string'||!/^[-a-z0-9_.]{3,40}$/.test(username)||username==='admin'||!['teacher','student'].includes(role)||!validPassword(pw))return fail(res,400,'Enter a name, unique lowercase username and password of 10–128 characters');
    let student=null;
    if(role==='teacher'&&!grades.includes(grade))return fail(res,400,'Select a teacher grade');
    if(role==='student'){student=await repository.student(Number(student_id));if(!student)return fail(res,400,'Select an existing student');}
    const account=await repository.addAccount({username,name,role,grade:role==='teacher'?grade:null,student_id:student?.id||null,password_hash:hashPassword(pw)});
    res.status(201).json(publicAccount(account));
  });
  app.put('/api/accounts/:id',adminOnly,async(req,res)=>{
    const account=await repository.accountById(Number(req.params.id));if(!account)return fail(res,404,'Account not found');
    const name=clean(req.body?.name,100),{grade,password:pw}=req.body||{};
    if(!name||(account.role==='teacher'&&!grades.includes(grade))||(pw&&!validPassword(pw)))return fail(res,400,'Invalid name, grade or password');
    await repository.updateAccount(account.id,{name,grade:account.role==='teacher'?grade:null,...(pw?{password_hash:hashPassword(pw)}:{})});
    if(pw)for(const [t,s] of sessions)if(s.id===account.id)sessions.delete(t);
    res.json({ok:true});
  });
  app.delete('/api/accounts/:id',adminOnly,async(req,res)=>{
    if(!await repository.removeAccount(Number(req.params.id)))return fail(res,404,'Account not found');
    for(const [t,s] of sessions)if(s.id===Number(req.params.id))sessions.delete(t);
    res.sendStatus(204);
  });
  app.get('/api/assignments',async(req,res)=>res.json((await repository.assignments(userGrade(req),req.student?.id||null)).map(a=>{
    if(req.user.role==='student'){const {submission_count,author_id,...safe}=a;return safe;}return a;
  })));
  app.post('/api/assignments',staffOnly,async(req,res)=>{
    const title=clean(req.body?.title,150),description=clean(req.body?.description,2000),due_date=req.body?.due_date;
    const grade=req.user.role==='teacher'?req.user.grade:req.body?.grade;
    if(!title||!description||!validDate(due_date)||!grades.includes(grade))return fail(res,400,'Enter title, instructions, grade and due date');
    res.status(201).json(await repository.addAssignment({title,description,grade,due_date,author_id:req.user.role==='admin'?null:req.user.id}));
  });
  app.delete('/api/assignments/:id',staffOnly,async(req,res)=>{
    const assignment=await repository.assignment(Number(req.params.id));if(!assignment)return fail(res,404,'Assignment not found');
    if(req.user.role!=='admin'&&(assignment.author_id!==req.user.id||assignment.grade!==req.user.grade))return fail(res,403,'Only assignment owner or Super Admin may remove it');
    await repository.removeAssignment(assignment.id);res.sendStatus(204);
  });
  app.put('/api/assignments/:id/completion',async(req,res)=>{
    if(req.user.role!=='student')return fail(res,403,'Student only');
    const assignment=await repository.assignment(Number(req.params.id));
    if(!assignment||assignment.grade!==req.student.grade)return fail(res,404,'Assignment not available to your class');
    if(typeof req.body?.completed!=='boolean')return fail(res,400,'Invalid completion status');
    await repository.submit(assignment.id,req.student.id,req.body.completed);res.json({ok:true});
  });
  app.use('/api',(_,res)=>fail(res,404,'Endpoint not found'));
  app.use((err,req,res,next)=>{if(res.headersSent)return next(err);fail(res,err.status||500,err.status&&err.status<500?err.message:'Server error');});
  return app;
}

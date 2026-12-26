import express from 'express';
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto';
import {memoryRepository} from './repository.js';
const digest=value=>createHash('sha256').update(String(value)).digest();
const validDate=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
const grades=Array.from({length:12},(_,i)=>'Grade '+(i+1));
export function createApp({repository=memoryRepository(),password='demo1234',demo=true}={}) {
 const app=express(), sessions=new Map();
 app.disable('x-powered-by');
 app.use(express.json({limit:'10kb'}));
 app.get('/api/health',(_,res)=>res.json({ok:true,mode:demo?'demo':'mysql'}));
 app.post('/api/login',(req,res)=>{
  const {username,password:pw}=req.body||{};
  if(username!=='admin'||typeof pw!=='string'||!timingSafeEqual(digest(pw),digest(password)))return res.status(401).json({error:'Invalid username or password'});
  const now=Date.now();for(const [key,expiry] of sessions)if(expiry<=now)sessions.delete(key);
  const token=randomBytes(32).toString('hex');sessions.set(token,now+3600000);
  res.json({token});
 });
 app.use('/api',(req,res,next)=>{
 const token=req.headers.authorization?.replace(/^Bearer /,'');if(!token||sessions.get(token)<=Date.now()||!sessions.has(token))return res.status(401).json({error:'Please sign in again'});
 req.token=token;next();
 });
 app.post('/api/logout',(req,res)=>{sessions.delete(req.token);res.sendStatus(204);});
 app.get('/api/students',async(req,res)=>{const date=req.query.date;if(!validDate(date))return res.status(400).json({error:'Choose a valid date'});res.json(await repository.list(date));});
 app.post('/api/students',async(req,res)=>{
 const {name,grade,email}=req.body||{};
 if(typeof name!=='string'||!name.trim()||name.trim().length>100||!grades.includes(grade)||typeof email!=='string'||email.length>150||!/^\S+@\S+\.\S+$/.test(email))return res.status(400).json({error:'Enter a valid name, grade and email'});
 res.status(201).json(await repository.add({name:name.trim(),grade,email:email.trim().toLowerCase()}));
 });
 app.delete('/api/students/:id',async(req,res)=>{if(!await repository.remove(Number(req.params.id)))return res.status(404).json({error:'Student not found'});res.sendStatus(204);});
 app.put('/api/attendance/:id',async(req,res)=>{
 const {date,status}=req.body||{};if(!validDate(date)||!['Present','Absent','Late'].includes(status))return res.status(400).json({error:'Invalid date or attendance status'});
 if(!await repository.mark(Number(req.params.id),date,status))return res.status(404).json({error:'Student not found'});res.json({ok:true});
 });
 app.use('/api',(_,res)=>res.status(404).json({error:'Endpoint not found'}));
 app.use((err,req,res,next)=>{if(res.headersSent)return next(err);res.status(err.status||500).json({error:err.status&&err.status<500?err.message:'Server error'});});
 return app;
}
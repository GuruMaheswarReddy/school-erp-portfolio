import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { mysqlRepository } from '../server/repository.js';

test('MySQL repository persists attendance and enforces student foreign keys', {skip:!process.env.TEST_MYSQL_URL}, async()=>{
 const url=process.env.TEST_MYSQL_URL;
 const ca=process.env.TEST_MYSQL_CA_FILE ? await readFile(process.env.TEST_MYSQL_CA_FILE,'utf8') : undefined;
 const options={uri:url,...(ca?{ssl:{ca,rejectUnauthorized:true}}:{})};
 const connection=await mysql.createConnection({...options,multipleStatements:true});
 try{await connection.query(await readFile(new URL('../database/schema.sql',import.meta.url),'utf8'));}finally{await connection.end();}
 const repo=mysqlRepository({...options});
 let student;
 try {
  student=await repo.add({name:'Integration Demo',grade:'Grade 8',email:'integration-'+Date.now()+'@example.test'});
  assert.equal(await repo.mark(student.id,'2026-12-26','Late'),true);
  assert.equal((await repo.list('2026-12-26')).find(s=>s.id===student.id).status,'Late');
  assert.equal((await repo.list('2026-12-27')).find(s=>s.id===student.id).status,null);
  assert.equal(await repo.remove(student.id),true);
  assert.equal(await repo.mark(student.id,'2026-12-26','Present'),false);
 }finally{if(student) await repo.remove(student.id);await repo.close();}
});

test('MySQL persists teacher/student accounts, class assignments and completion', {skip:!process.env.TEST_MYSQL_URL}, async()=>{
 const url=process.env.TEST_MYSQL_URL;
 const ca=process.env.TEST_MYSQL_CA_FILE ? await readFile(process.env.TEST_MYSQL_CA_FILE,'utf8') : undefined;
 const options={uri:url,...(ca?{ssl:{ca,rejectUnauthorized:true}}:{})};
 const connection=await mysql.createConnection({...options,multipleStatements:true});
 try{await connection.query(await readFile(new URL('../database/schema.sql',import.meta.url),'utf8'));}finally{await connection.end();}
 const repo=mysqlRepository({...options});
 const stamp=Date.now();
 const {hashPassword,checkPassword}=await import('../server/accounts.js');
 let s,a,t,assignment;
 try{
  s=await repo.add({name:'Persistent Student',grade:'Grade 8',email:'role-'+stamp+'@example.test'});
  t=await repo.addAccount({name:'Persistent Teacher',username:'t'+stamp,role:'teacher',grade:'Grade 8',student_id:null,password_hash:hashPassword('temporary123')});
  a=await repo.addAccount({name:'Persistent Student',username:'s'+stamp,role:'student',grade:null,student_id:s.id,password_hash:hashPassword('temporary234')});
  assert.ok(checkPassword('temporary123',(await repo.account(t.username)).password_hash));
  assert.equal((await repo.accountById(a.id)).student_id,s.id);
  assignment=await repo.addAssignment({title:'MySQL assignment',description:'Sample instructions',grade:'Grade 8',due_date:'2027-01-10',author_id:t.id});
  await repo.submit(assignment.id,s.id,true);
  const record=(await repo.assignments('Grade 8',s.id)).find(x=>x.id===assignment.id);
  assert.equal(Number(record.completed),1);assert.equal(Number(record.submission_count),1);
  assert.equal((await repo.assignments('Grade 9',s.id)).some(x=>x.id===assignment.id),false);
  await repo.update(s.id,{name:'Edited Student',grade:'Grade 9',email:'role-'+stamp+'@example.test'});
  assert.equal((await repo.student(s.id)).grade,'Grade 9');
  await repo.remove(s.id);assert.equal(await repo.accountById(a.id),null);
  assert.equal(Number((await repo.assignments('Grade 8')).find(x=>x.id===assignment.id).submission_count),0);
 }finally{if(assignment)await repo.removeAssignment(assignment.id);if(t)await repo.removeAccount(t.id);if(s)await repo.remove(s.id);await repo.close();}
});
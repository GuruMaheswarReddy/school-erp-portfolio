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
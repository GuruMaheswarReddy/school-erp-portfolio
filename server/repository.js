import mysql from 'mysql2/promise';
import { hashPassword } from './accounts.js';

const duplicate = () => Object.assign(new Error('That email, username or student account already exists'), { status: 409 });
export function memoryRepository() {
  let nextStudent = 5, nextAccount = 3, nextAssignment = 2;
  const students = [
    {id:1,name:'Aarav Demo',grade:'Grade 8',email:'aarav@example.test'},
    {id:2,name:'Diya Demo',grade:'Grade 9',email:'diya@example.test'},
    {id:3,name:'Neel Demo',grade:'Grade 8',email:'neel@example.test'},
    {id:4,name:'Meera Demo',grade:'Grade 10',email:'meera@example.test'}
  ];
  const accounts = [
    {id:1,username:'teacher',name:'Priya Demo',role:'teacher',grade:'Grade 8',student_id:null,password_hash:hashPassword('teacher1234')},
    {id:2,username:'student',name:'Aarav Demo',role:'student',grade:null,student_id:1,password_hash:hashPassword('student1234')}
  ];
  const assignments = [{id:1,title:'Practice fractions',description:'Complete exercises 1–5 in your notebook.',grade:'Grade 8',due_date:'2027-01-15',author_id:1}];
  const attendance = new Map(), submissions = new Map();
  return {
    async list(date) { return students.map(s => ({...s,status:attendance.get(date+':'+s.id)||null})); },
    async student(id) { return students.find(s=>s.id===id)||null; },
    async add(s) {
      if (students.some(x=>x.email===s.email)) throw duplicate();
      const student={...s,id:nextStudent++}; students.push(student); return student;
    },
    async update(id,s) {
      const student=students.find(x=>x.id===id); if(!student)return false;
      if(students.some(x=>x.id!==id&&x.email===s.email))throw duplicate();
      Object.assign(student,s); return true;
    },
    async remove(id) {
      const i=students.findIndex(s=>s.id===id); if(i<0)return false;
      students.splice(i,1);
      for(let j=accounts.length-1;j>=0;j--)if(accounts[j].student_id===id)accounts.splice(j,1);
      for(const key of attendance.keys())if(key.endsWith(':'+id))attendance.delete(key);
      for(const key of submissions.keys())if(key.endsWith(':'+id))submissions.delete(key);
      return true;
    },
    async mark(id,date,status) {
      if(!students.some(s=>s.id===id))return false;
      attendance.set(date+':'+id,status); return true;
    },
    async history(id) {
      return [...attendance].filter(([k])=>k.endsWith(':'+id)).map(([k,status])=>({date:k.slice(0,10),status})).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,90);
    },
    async accounts() { return accounts.map(a=>({...a})); },
    async account(username) { return accounts.find(a=>a.username===username)||null; },
    async accountById(id) { return accounts.find(a=>a.id===id)||null; },
    async addAccount(a) {
      if(accounts.some(x=>x.username===a.username||(a.student_id!==null&&x.student_id===a.student_id)))throw duplicate();
      const account={...a,id:nextAccount++};accounts.push(account);return account;
    },
    async updateAccount(id,a) {
      const account=accounts.find(x=>x.id===id);if(!account)return false;
      Object.assign(account,a);return true;
    },
    async removeAccount(id) {
      const i=accounts.findIndex(a=>a.id===id);if(i<0)return false;
      accounts.splice(i,1);return true;
    },
    async assignments(grade=null,studentId=null) {
      return assignments.filter(a=>!grade||a.grade===grade).map(a=>({...a,completed:studentId?submissions.has(a.id+':'+studentId):false,submission_count:[...submissions.keys()].filter(key=>key.startsWith(a.id+':')).length}));
    },
    async assignment(id) { return assignments.find(a=>a.id===id)||null; },
    async addAssignment(a) { const record={...a,id:nextAssignment++};assignments.push(record);return record; },
    async removeAssignment(id) {
      const i=assignments.findIndex(a=>a.id===id);if(i<0)return false;
      assignments.splice(i,1);for(const k of submissions.keys())if(k.startsWith(id+':'))submissions.delete(k);return true;
    },
    async submit(id,studentId,completed) { const key=id+':'+studentId;if(completed)submissions.set(key,true);else submissions.delete(key); }
  };
}

export function mysqlRepository(options) {
  const pool=mysql.createPool(options);
  const rows=async(sql,args=[]) => (await pool.execute(sql,args))[0];
  const one=async(sql,args=[]) => (await rows(sql,args))[0]||null;
  const write=async(sql,args=[])=>{
    try { return await rows(sql,args); }
    catch(e){ if(e.code==='ER_DUP_ENTRY')throw duplicate();throw e; }
  };
  return {
    list:date=>rows('SELECT s.*,a.status FROM students s LEFT JOIN attendance a ON a.student_id=s.id AND a.attendance_date=? ORDER BY s.id',[date]),
    student:id=>one('SELECT * FROM students WHERE id=?',[id]),
    async add(s){const r=await write('INSERT INTO students(name,grade,email) VALUES (?,?,?)',[s.name,s.grade,s.email]);return {...s,id:r.insertId};},
    async update(id,s){return (await write('UPDATE students SET name=?,grade=?,email=? WHERE id=?',[s.name,s.grade,s.email,id])).affectedRows>0;},
    async remove(id){return (await write('DELETE FROM students WHERE id=?',[id])).affectedRows>0;},
    async mark(id,date,status){
      try {await write('INSERT INTO attendance(student_id,attendance_date,status) VALUES (?,?,?) ON DUPLICATE KEY UPDATE status=?',[id,date,status,status]);return true;}
      catch(e){if(e.code==='ER_NO_REFERENCED_ROW_2')return false;throw e;}
    },
    history:id=>rows("SELECT DATE_FORMAT(attendance_date,'%Y-%m-%d') AS date,status FROM attendance WHERE student_id=? ORDER BY attendance_date DESC LIMIT 90",[id]),
    accounts:()=>rows('SELECT * FROM portal_accounts ORDER BY id'),
    account:username=>one('SELECT * FROM portal_accounts WHERE username=?',[username]),
    accountById:id=>one('SELECT * FROM portal_accounts WHERE id=?',[id]),
    async addAccount(a){const r=await write('INSERT INTO portal_accounts(username,name,role,grade,student_id,password_hash) VALUES (?,?,?,?,?,?)',[a.username,a.name,a.role,a.grade,a.student_id,a.password_hash]);return {...a,id:r.insertId};},
    async updateAccount(id,a){const result=a.password_hash?await write('UPDATE portal_accounts SET name=?,grade=?,password_hash=? WHERE id=?',[a.name,a.grade,a.password_hash,id]):await write('UPDATE portal_accounts SET name=?,grade=? WHERE id=?',[a.name,a.grade,id]);return result.affectedRows>0;},
    async removeAccount(id){return (await write('DELETE FROM portal_accounts WHERE id=?',[id])).affectedRows>0;},
    async assignments(grade=null,studentId=null){
      return rows("SELECT a.id,a.title,a.description,a.grade,DATE_FORMAT(a.due_date,'%Y-%m-%d') AS due_date,a.author_id,EXISTS(SELECT 1 FROM assignment_completions c WHERE c.assignment_id=a.id AND c.student_id=?) AS completed,(SELECT COUNT(*) FROM assignment_completions c WHERE c.assignment_id=a.id) AS submission_count FROM assignments a WHERE (? IS NULL OR a.grade=?) ORDER BY a.due_date,a.id",[studentId,grade,grade]);
    },
    assignment:id=>one("SELECT id,title,description,grade,DATE_FORMAT(due_date,'%Y-%m-%d') AS due_date,author_id FROM assignments WHERE id=?",[id]),
    async addAssignment(a){const r=await write('INSERT INTO assignments(title,description,grade,due_date,author_id) VALUES (?,?,?,?,?)',[a.title,a.description,a.grade,a.due_date,a.author_id]);return {...a,id:r.insertId};},
    async removeAssignment(id){return (await write('DELETE FROM assignments WHERE id=?',[id])).affectedRows>0;},
    async submit(id,studentId,completed){if(completed)await write('INSERT IGNORE INTO assignment_completions(assignment_id,student_id) VALUES (?,?)',[id,studentId]);else await write('DELETE FROM assignment_completions WHERE assignment_id=? AND student_id=?',[id,studentId]);},
    close(){return pool.end();}
  };
}

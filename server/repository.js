import mysql from 'mysql2/promise';
export function memoryRepository() {
 let next=5;
 const students=[{id:1,name:'Aarav Demo',grade:'Grade 8',email:'aarav@example.test'},{id:2,name:'Diya Demo',grade:'Grade 9',email:'diya@example.test'},{id:3,name:'Neel Demo',grade:'Grade 8',email:'neel@example.test'},{id:4,name:'Meera Demo',grade:'Grade 10',email:'meera@example.test'}];
 const attendance=new Map();
 return {
 async list(date){return students.map(s=>({...s,status:attendance.get(date+':'+s.id)||null}));},
 async add(s){if(students.some(x=>x.email===s.email))throw Object.assign(new Error('Email already exists'),{status:409});const student={...s,id:next++};students.push(student);return student;},
 async remove(id){const i=students.findIndex(s=>s.id===id);if(i<0)return false;students.splice(i,1);return true;},
 async mark(id,date,status){if(!students.some(s=>s.id===id))return false;attendance.set(date+':'+id,status);return true;}
 };
}
export function mysqlRepository(url) {
 const pool=mysql.createPool(url);
 return {
 async list(date){const [rows]=await pool.execute('SELECT s.*, a.status FROM students s LEFT JOIN attendance a ON a.student_id=s.id AND a.attendance_date=? ORDER BY s.id',[date]);return rows;},
 async add(s){try{const [r]=await pool.execute('INSERT INTO students(name,grade,email) VALUES (?,?,?)',[s.name,s.grade,s.email]);return {...s,id:r.insertId};}catch(e){if(e.code==='ER_DUP_ENTRY')throw Object.assign(new Error('Email already exists'),{status:409});throw e;}},
 async remove(id){const [r]=await pool.execute('DELETE FROM students WHERE id=?',[id]);return r.affectedRows>0;},
 async mark(id,date,status){try{await pool.execute('INSERT INTO attendance(student_id,attendance_date,status) VALUES (?,?,?) ON DUPLICATE KEY UPDATE status=?',[id,date,status,status]);return true;}catch(e){if(e.code==='ER_NO_REFERENCED_ROW_2')return false;throw e;}},
 close(){return pool.end();}
 };
}
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attendanceCsv} from '../src/attendance-export.js';
test('exports only supplied rows with a date and attendance status, omitting emails',()=>{
 const csv=attendanceCsv([{name:'Aarav Demo',grade:'Grade 8',status:'Present',email:'not-needed@example.test'},{name:'Neel Demo',grade:'Grade 8',status:null}],'2026-12-26');
 assert.equal(csv,'"Date","Student","Grade","Attendance"\r\n"2026-12-26","Aarav Demo","Grade 8","Present"\r\n"2026-12-26","Neel Demo","Grade 8","Not marked"\r\n');
 assert.equal(csv.includes('not-needed@example.test'),false);
});
test('escapes quote and comma; neutralises formula cells including leading spaces',()=>{
 const csv=attendanceCsv([{name:'Demo, "quoted"',grade:'Grade 1',status:'Late'},{name:'  =1+1',grade:'Grade 2',status:'Absent'}],'2026-12-26');
 assert.ok(csv.includes('"Demo, ""quoted"""'));
 assert.ok(csv.includes('"\'  =1+1"'));
});

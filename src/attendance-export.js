// CSV values are quoted and escaped. A leading spreadsheet formula marker is
// prefixed with an apostrophe so a name such as "=..." stays literal text.
function cell(value) {
  let text=String(value??'');
  if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function attendanceCsv(rows,date) {
  const header=['Date','Student','Grade','Attendance'];
  return [header,...rows.map(s=>[date,s.name,s.grade,s.status||'Not marked'])]
    .map(record=>record.map(cell).join(',')).join('\r\n')+'\r\n';
}
export function downloadAttendance(rows,date) {
  const blob=new Blob(['\uFEFF',attendanceCsv(rows,date)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;
  link.download='attendance-'+date+'.csv';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

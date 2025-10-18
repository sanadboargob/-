// Keys
const LS_KEY = "law_students_v2";
const COUNTER_KEY = "law_students_counter_v2";
const ADMIN_CODE = "0000";

// Subjects (fixed)
const SUBJECTS = [
  "القانون الدستوري",
  "القانون الجنائي",
  "القانون المدني",
  "القانون التجاري"
];

// DOM helpers
const $ = id => document.getElementById(id);
const show = el => el.classList.remove('hidden');
const hide = el => el.classList.add('hidden');

// storage helpers
function loadStudents(){
  try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; }
  catch { return []; }
}
function saveStudents(list){ localStorage.setItem(LS_KEY, JSON.stringify(list)); }
function nextCounter(){
  let c = parseInt(localStorage.getItem(COUNTER_KEY) || "0", 10);
  c = c + 1;
  localStorage.setItem(COUNTER_KEY, String(c));
  return c;
}
function generateStudyId(){
  const d = new Date();
  const y = d.getFullYear();
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const dd = String(d.getDate()).padStart(2,'0');
  const counter = String(nextCounter()).padStart(4,'0');
  return `QL-${y}${mm}${dd}-${counter}`;
}

// grade calculation
function calculateGrades(grades){
  // grades: array of 4 numbers (or null)
  const numeric = grades.map(g => (g===null||g===undefined||g==="" ? null : Number(g)));
  const valid = numeric.filter(x => x !== null && !isNaN(x));
  if(valid.length === 0) return { sum: null, percent: null, gradeText: '-' };
  const sum = numeric.reduce((acc, v) => acc + (v===null ? 0 : v), 0);
  const percent = (sum / (SUBJECTS.length * 100)) * 100;
  let text = '';
  // تقدير: >=90 ممتاز, 80-89 جيد جداً, 70-79 جيد, 60-69 مقبول, <60 راسب
  if(percent >= 90) text = 'ممتاز';
  else if(percent >= 80) text = 'جيد جدًا';
  else if(percent >= 70) text = 'جيد';
  else if(percent >= 60) text = 'مقبول';
  else text = 'راسب';
  return { sum, percent: Number(percent.toFixed(2)), gradeText: text };
}

// UI state
const registerSection = $('registerSection');
const studentSection = $('studentSection');
const adminSection = $('adminSection');
const adminModal = $('adminModal');
const editModal = $('editModal');

function switchTo(section){
  // simple nav
  $('navRegister').classList.remove('active');
  $('navStudentView').classList.remove('active');
  $('navAdmin').classList.remove('active');
  if(section === 'register') { $('navRegister').classList.add('active'); show(registerSection); hide(studentSection); hide(adminSection); }
  if(section === 'student') { $('navStudentView').classList.add('active'); hide(registerSection); show(studentSection); hide(adminSection); }
  if(section === 'admin') { $('navAdmin').classList.add('active'); hide(registerSection); hide(studentSection); show(adminSection); }
}

// Navigation buttons
$('navRegister').addEventListener('click', ()=>switchTo('register'));
$('navStudentView').addEventListener('click', ()=>switchTo('student'));
$('navAdmin').addEventListener('click', ()=>switchTo('admin'));

// Register logic
$('registerBtn').addEventListener('click', ()=>{
  const name = $('studentName').value.trim();
  if(!name) { alert('الرجاء إدخال اسم الطالب'); return; }
  const id = generateStudyId();
  const students = loadStudents();
  const newStudent = {
    name,
    studyId: id,
    added: new Date().toLocaleString('ar-EG'),
    grades: [null,null,null,null] // initially empty
  };
  students.push(newStudent);
  saveStudents(students);
  // set session so that student can view only his record
  sessionStorage.setItem('currentStudentId', id);
  $('regMessage').textContent = `تم التسجيل بنجاح. رقمك الدراسي: ${id} — انتقل إلى "واجهة الطالب" لعرض صفحتك.`;
  $('studentName').value = '';
  renderStudentView(); // show student card immediately
  switchTo('student');
});

// Student view rendering
function renderStudentView(){
  const currentId = sessionStorage.getItem('currentStudentId');
  const container = $('studentCard');
  container.innerHTML = '';
  if(!currentId){ container.innerHTML = `<p class="muted">لم تقم بتسجيل الدخول كطالب بعد. سجّل أولاً لعرض صفحتك.</p>`; return; }
  const students = loadStudents();
  const s = students.find(x => x.studyId === currentId);
  if(!s){ container.innerHTML = `<p class="muted">لم يتم العثور على بياناتك. قد يكون تم حذفها.</p>`; return; }

  // build student UI
  const grades = s.grades || [null,null,null,null];
  const calc = calculateGrades(grades);
  // card content
  const frag = document.createElement('div');
  frag.innerHTML = `
    <h2>${escapeHtml(s.name)}</h2>
    <div class="muted">الرقم الدراسي: <strong>${escapeHtml(s.studyId)}</strong></div>
    <div class="muted">تاريخ التسجيل: ${escapeHtml(s.added)}</div>

    <div class="grades">
      <h3>درجات المواد</h3>
      <table class="students-table">
        <thead><tr><th>المادة</th><th>الدرجة</th></tr></thead>
        <tbody>
          ${SUBJECTS.map((sub,i) => `<tr><td>${escapeHtml(sub)}</td><td>${grades[i]===null || grades[i]===undefined ? '<span class="muted">لم تُسجل بعد</span>' : grades[i] + ' / 100'}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>

    <div class="result">
      <p>المجموع: <strong>${calc.sum===null?'-':calc.sum + ' / ' + (SUBJECTS.length*100)}</strong></p>
      <p>النسبة: <strong>${calc.percent===null?'-':calc.percent + '%'}</strong></p>
      <p>التقدير العام: <strong>${calc.sum===null?'-':calc.gradeText}</strong></p>
    </div>

    <div style="margin-top:12px">
      <button id="logoutStudentBtn" class="ghost">خروج الطالب (إنهاء الجلسة)</button>
    </div>
  `;
  container.appendChild(frag);

  // logout button
  $('logoutStudentBtn')?.addEventListener('click', ()=>{
    sessionStorage.removeItem('currentStudentId');
    renderStudentView();
    switchTo('register');
  });
}

// Admin modal logic
$('openAdminModal').addEventListener('click', ()=>{
  $('adminErr').classList.add('hidden');
  show(adminModal);
  $('adminPass').value = '';
  $('adminPass').focus();
});
$('adminCloseBtn').addEventListener('click', ()=>{ hide(adminModal); });

$('adminLoginBtn').addEventListener('click', ()=>{
  const pass = $('adminPass').value.trim();
  if(pass === ADMIN_CODE){
    hide(adminModal);
    $('adminStatus').textContent = 'متصل (أدمن)';
    // expose admin-only functions and render list
    renderAdminTable();
    switchTo('admin');
  } else {
    $('adminErr').classList.remove('hidden');
  }
});

// render admin table
function renderAdminTable(){
  const tbody = $('studentsTableBody');
  tbody.innerHTML = '';
  const students = loadStudents();
  if(students.length === 0){ tbody.innerHTML = `<tr><td colspan="6" class="muted" style="text-align:center">لا يوجد طلاب مسجّلين</td></tr>`; return; }

  // show newest first
  const rows = students.slice().reverse().map(s => {
    const calc = calculateGrades(s.grades || [null,null,null,null]);
    return `<tr>
      <td>${escapeHtml(s.name)}</td>
      <td>${escapeHtml(s.studyId)}</td>
      <td>${calc.sum===null?'-':calc.sum}</td>
      <td>${calc.percent===null?'-':calc.percent + '%'}</td>
      <td>${calc.sum===null?'-':calc.gradeText}</td>
      <td>
        <button class="ghost" onclick="adminView('${s.studyId}')">عرض</button>
        <button class="ghost" onclick="openEditGrades('${s.studyId}')">تعديل الدرجات</button>
        <button class="ghost" onclick="adminDelete('${s.studyId}')">حذف</button>
      </td>
    </tr>`;
  }).join('');
  tbody.innerHTML = rows;
}

// admin actions (exposed to global so inline onclick can call)
window.adminView = function(studyId){
  const students = loadStudents();
  const s = students.find(x=>x.studyId === studyId);
  if(!s) return alert('لم يتم العثور على الطالب');
  // show full details in alert (or could be modal). We'll use alert for simplicity.
  const calc = calculateGrades(s.grades || [null,null,null,null]);
  let msg = `الاسم: ${s.name}\nالرقم: ${s.studyId}\nتاريخ التسجيل: ${s.added}\n\nدرجات:\n`;
  SUBJECTS.forEach((sub,i)=>{
    msg += `${sub}: ${s.grades[i]===null?'-':s.grades[i]} / 100\n`;
  });
  msg += `\nالمجموع: ${calc.sum===null?'-':calc.sum}\nالنسبة: ${calc.percent===null?'-':calc.percent + '%'}\nالتقدير: ${calc.sum===null?'-':calc.gradeText}`;
  alert(msg);
};

window.adminDelete = function(studyId){
  if(!confirm('هل تريد حذف هذا الطالب نهائياً؟')) return;
  let students = loadStudents();
  students = students.filter(s=>s.studyId !== studyId);
  saveStudents(students);
  renderAdminTable();
  // if deleted student was current session student, clear session
  if(sessionStorage.getItem('currentStudentId') === studyId) sessionStorage.removeItem('currentStudentId');
};

// edit grades modal
let editTargetId = null;
window.openEditGrades = function(studyId){
  editTargetId = studyId;
  const students = loadStudents();
  const s = students.find(x=>x.studyId === studyId);
  if(!s) return alert('لم يتم العثور على الطالب');
  $('editStudentInfo').textContent = `${s.name} — ${s.studyId}`;
  // fill inputs
  const g = s.grades || [null,null,null,null];
  $('g1').value = g[0]===null?'':g[0];
  $('g2').value = g[1]===null?'':g[1];
  $('g3').value = g[2]===null?'':g[2];
  $('g4').value = g[3]===null?'':g[3];
  show(editModal);
};

$('closeEditBtn').addEventListener('click', ()=>{ hide(editModal); editTargetId = null; });
$('saveGradesBtn').addEventListener('click', ()=>{
  if(!editTargetId) return;
  const g1 = $('g1').value.trim();
  const g2 = $('g2').value.trim();
  const g3 = $('g3').value.trim();
  const g4 = $('g4').value.trim();
  // validate numbers or empty
  const arr = [g1,g2,g3,g4].map(v => v === '' ? null : Number(v));
  for(const v of arr){
    if(v !== null && (isNaN(v) || v<0 || v>100)){ alert('الدرجات يجب أن تكون أرقاماً بين 0 و100'); return; }
  }
  // save
  const students = loadStudents();
  const idx = students.findIndex(s=>s.studyId === editTargetId);
  if(idx === -1) { alert('الطالب غير موجود'); hide(editModal); return; }
  students[idx].grades = arr;
  saveStudents(students);
  hide(editModal);
  editTargetId = null;
  renderAdminTable();
  renderStudentView(); // in case current student viewed his page, update it
});

// init UI
switchTo('register');
renderStudentView();

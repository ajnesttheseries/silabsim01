/**
 * Virtual SI Lab → Google Sheet
 * Paste this whole file into Extensions → Apps Script of the results sheet, then deploy as a Web app
 * (Execute as: Me · Who has access: Anyone). Full steps: docs/google-sheets/README.md
 *
 * The web app only ADDS or UPDATES rows; it never returns data, so players cannot read the sheet.
 * Each row has an id: sending the same result again updates that row instead of adding a new one.
 */

var RESULTS = 'ผลการเล่น';
var QUIZ = 'แบบทดสอบสายอาชีพ';
var LABS = ['aiot', 'voice', 'aiot3', 'av', 'stream', 'av3', 'twin', 'scan', 'twin3', 'integrator', 'booth', 'int3', 'platform', 'clips', 'plat3'];
var CAREERS = ['aiot', 'av', 'twin', 'integrator', 'platform'];

var RESULT_HEADER = ['id', 'เวลาที่จบ', 'เวลาที่เริ่ม', 'รหัสด่าน', 'ด่าน', 'ชื่อเล่น', 'โรงเรียน', 'ใช้เวลา (นาที)', 'ภารกิจที่ผ่าน', 'รายการภารกิจ', 'คะแนนแบบทดสอบ', 'คะแนนเต็ม', 'โจทย์ท้าทาย/โหมด', 'คะแนนทดสอบอัตโนมัติ', 'ใช้คำใบ้ (ครั้ง)', 'ใช้โหมดพาทำ', 'อุปกรณ์', 'ภาษา', 'บันทึกเมื่อ'];
var QUIZ_HEADER = ['id', 'เวลา', 'สายที่เหมาะที่สุด', 'ลำดับความเหมาะ', 'ชื่อเล่น', 'โรงเรียน', 'อุปกรณ์', 'ภาษา', 'บันทึกเมื่อ'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var d = JSON.parse(e.postData.contents);
    if (d.type === 'result') saveResult_(d);
    else if (d.type === 'quiz') saveQuiz_(d);
    else return out_({ ok: false, error: 'unknown type' });
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** opening the /exec link in a browser shows that the service is up (no data is returned) */
function doGet() {
  return out_({ ok: true, service: 'Virtual SI Lab results' });
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name, header) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(header);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, header.length).setFontWeight('bold');
  }
  return sh;
}

/** text, cut to length; a leading = + - @ would make Sheets run it as a formula, so it is quoted */
function str_(v, n) {
  var s = String(v === null || v === undefined ? '' : v).slice(0, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function num_(v, lo, hi) {
  var x = Number(v);
  if (v === null || v === undefined || v === '' || !isFinite(x)) return '';
  return Math.min(hi, Math.max(lo, x));
}
function date_(v) {
  var t = Date.parse(String(v));
  return isFinite(t) ? new Date(t) : '';
}

/** update the row with this id, or add a new row */
function upsert_(sh, id, row) {
  var last = sh.getLastRow();
  if (last >= 2) {
    var ids = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === id) {
        sh.getRange(i + 2, 1, 1, row.length).setValues([row]);
        return;
      }
    }
  }
  sh.appendRow(row);
}

function saveResult_(d) {
  if (LABS.indexOf(d.lab) < 0) throw new Error('unknown lab');
  var id = str_(d.id, 60);
  if (!id) throw new Error('missing id');
  var row = [
    id,
    date_(d.finishedAt),
    date_(d.startedAt),
    d.lab,
    str_(d.labName, 80),
    str_(d.nickname, 30),
    str_(d.school, 60),
    num_(d.durationMin, 0, 600),
    num_(d.missionsPassed, 0, 10),
    str_(d.missionList, 40),
    num_(d.quizScore, 0, 20),
    num_(d.quizTotal, 0, 20),
    str_(d.challenge, 30),
    num_(d.autoScore, 0, 100),
    num_(d.hintsUsed, 0, 999),
    d.guided === true ? 'ใช่' : 'ไม่',
    str_(d.device, 20),
    str_(d.lang, 5),
    new Date(),
  ];
  upsert_(sheet_(RESULTS, RESULT_HEADER), id, row);
}

function saveQuiz_(d) {
  if (CAREERS.indexOf(d.top) < 0) throw new Error('unknown career');
  var id = str_(d.id, 60);
  if (!id) throw new Error('missing id');
  var row = [id, date_(d.at), d.top, str_(d.ranked, 80), str_(d.nickname, 30), str_(d.school, 60), str_(d.device, 20), str_(d.lang, 5), new Date()];
  upsert_(sheet_(QUIZ, QUIZ_HEADER), id, row);
}

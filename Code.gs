/**
 * Receives simulator cards and temporary title labels from the GitHub Pages app,
 * stores each image in Google Drive, then creates a Padlet post.
 * Bind this project to a Google Sheet before deploying it as a web app.
 * Required Script Properties: PADLET_API_KEY, PADLET_BOARD_ID, ROOM_CODE.
 */

function doGet(e) {
  try {
    requireRoomCode_(e && e.parameter ? e.parameter.room : '');
    return jsonOutput_({ ok: true, submissions: readSubmissions_() });
  } catch (error) {
    return jsonOutput_({ ok: false, error: safeError_(error) });
  }
}

function doPost(e) {
  var driveFile = null;
  try {
    var request = JSON.parse(e && e.postData ? e.postData.contents : '{}');
    requireRoomCode_(request.roomCode);
    if (request.action !== 'submit-padlet') throw new Error('不支援的操作');

    var submission = sanitizeSubmission_(request.submission);
    var imageBase64 = String(request.imageBase64 || '');
    var imageMimeType = String(request.imageMimeType || 'image/png');
    var allowedImageTypes = ['image/png', 'image/jpeg'];
    if (!allowedImageTypes.includes(imageMimeType) || !imageBase64 || imageBase64.length > 2800000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(imageBase64)) {
      throw new Error('圖片資料無效或超過大小限制');
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      var previous = findSubmission_(String(submission.id));
      if (previous && previous.padletPostUrl) {
        return jsonOutput_({ ok: true, padletPostUrl: previous.padletPostUrl, duplicate: true });
      }

      var properties = PropertiesService.getScriptProperties();
      var apiKey = properties.getProperty('PADLET_API_KEY');
      var boardId = properties.getProperty('PADLET_BOARD_ID');
      if (!apiKey || !boardId) throw new Error('教師尚未完成 Padlet API 設定');
      if (!/^[A-Za-z0-9_-]{16,22}$/.test(boardId)) throw new Error('PADLET_BOARD_ID 格式錯誤');

      var bytes = Utilities.base64Decode(imageBase64);
      var extension = imageMimeType === 'image/jpeg' ? '.jpg' : '.png';
      var imageName = 'pruning-' + String(submission.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) + extension;
      var blob = Utilities.newBlob(bytes, imageMimeType, imageName);
      driveFile = getImageFolder_().createFile(blob);
      driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      var imageUrl = 'https://drive.google.com/uc?export=view&id=' + driveFile.getId();

      var subject = buildPadletPostSubject_(
        submission,
        cleanPadletLabel_(request.studentName, 40) || '學生',
        cleanPadletLabel_(request.studentSeat, 20)
      );
      var year = Math.max(1, Number(submission.year) || 1);
      var naturalModes = ['vase', 'opencenter', 'spindle', 'conical', 'round'];
      var pruningTypeOptionId = naturalModes.indexOf(String(submission.modeId)) >= 0 ? 'qbQl0' : '39gH8';
      var content = {
        subject: subject,
        body: '植物整枝修剪互動模擬成果圖卡。透光率 ' + Number(submission.metrics && submission.metrics.light || 0) +
          '%，通風指數 ' + Number(submission.metrics && submission.metrics.vent || 0) +
          '%，樹型符合度 ' + Number(submission.metrics && submission.metrics.score || 0) + '%。',
        attachment: {
          url: imageUrl,
          caption: imageMimeType === 'image/jpeg' ? '學生上傳的成果照片' : '模擬器成果圖卡'
        }
      };
      var padletResponse = UrlFetchApp.fetch('https://api.padlet.dev/v1/boards/' + encodeURIComponent(boardId) + '/posts', {
        method: 'post',
        contentType: 'application/vnd.api+json',
        headers: {
          'X-API-KEY': apiKey,
          'Accept': 'application/vnd.api+json'
        },
        payload: JSON.stringify({
          data: {
            type: 'post',
            attributes: {
              content: content,
              color: 'green',
              // These field IDs and option IDs belong to the configured class Padlet.
              // The board marks all four fields as required for every post.
              customFields: {
                Nu6eFZnU: pruningTypeOptionId,
                eT7ebiEY: '完成第 ' + year + ' 年的' + String(submission.modeName || submission.modeId) + '整枝模擬，培育目標樹型。',
                gR4kUA2Y: '依據枝條結構與透光率、通風指數及樹型符合度進行修剪判斷。',
                QE9EfB9I: '植物整枝修剪互動模擬器（系統產生的匿名成果圖卡）'
              }
            }
          }
        }),
        muteHttpExceptions: true
      });

      var status = padletResponse.getResponseCode();
      if (status < 200 || status >= 300) {
        var responseDetail = padletResponse.getContentText() || '';
        driveFile.setTrashed(true);
        driveFile = null;
        throw new Error('Padlet API 回應錯誤（HTTP ' + status + '）' + formatPadletError_(responseDetail, apiKey));
      }

      var responseBody = JSON.parse(padletResponse.getContentText() || '{}');
      var postUrl = responseBody && responseBody.data && responseBody.data.attributes &&
        responseBody.data.attributes.webUrl && responseBody.data.attributes.webUrl.live;
      if (!postUrl) postUrl = 'https://padlet.com/tntcsh/padlet-s026ejztqkomsubu8djn';

      submission.padletPostUrl = postUrl;
      saveSubmission_(submission);
      return jsonOutput_({ ok: true, padletPostUrl: postUrl });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return jsonOutput_({ ok: false, error: safeError_(error) });
  }
}

/** Format optional student attribution for the Padlet title only. These labels are not saved in the sheet. */
function cleanPadletLabel_(value, maxLength) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function buildPadletPostSubject_(submission, studentName, studentSeat) {
  var name = cleanPadletLabel_(studentName, 40) || '學生';
  var seat = cleanPadletLabel_(studentSeat, 20);
  var nameAndSeat = [name, seat ? seat + '號' : ''].filter(Boolean).join('｜');
  var modeName = String(submission.modeName || submission.modeId).slice(0, 80);
  var year = Math.max(1, Number(submission.year) || 1);
  return '整枝修剪成果｜' + nameAndSeat + '｜' + modeName +
    '｜第 ' + year + ' 年｜' + String(submission.id).slice(-4);
}

/** Keep only non-identifying simulator data in the shared spreadsheet and gallery. */
function sanitizeSubmission_(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('作品資料不完整');
  var id = String(raw.id || '').slice(0, 80);
  var modeId = String(raw.modeId || '').slice(0, 40);
  if (!/^[A-Za-z0-9_-]+$/.test(id) || !/^[A-Za-z0-9_-]+$/.test(modeId)) {
    throw new Error('作品識別資料格式錯誤');
  }
  var metrics = raw.metrics && typeof raw.metrics === 'object' ? raw.metrics : {};
  var branches = raw.branches;
  if (!branches || typeof branches !== 'object') throw new Error('作品枝條資料不完整');
  return {
    id: id,
    studentName: '學生',
    seat: '',
    className: '',
    note: '',
    modeId: modeId,
    modeName: String(raw.modeName || modeId).slice(0, 80),
    year: Math.max(1, Math.min(20, Number(raw.year) || 1)),
    createdAt: String(raw.createdAt || new Date().toISOString()).slice(0, 40),
    metrics: {
      light: Number(metrics.light) || 0,
      vent: Number(metrics.vent) || 0,
      score: Number(metrics.score) || 0
    },
    branches: branches
  };
}

function requireRoomCode_(provided) {
  var expected = PropertiesService.getScriptProperties().getProperty('ROOM_CODE');
  if (!expected || expected.length < 12) throw new Error('教師尚未設定至少 12 字元的 ROOM_CODE');
  if (String(provided || '') !== expected) throw new Error('班級通行碼錯誤');
}

function getImageFolder_() {
  var properties = PropertiesService.getScriptProperties();
  var folderId = properties.getProperty('PADLET_IMAGE_FOLDER_ID');
  if (folderId) return DriveApp.getFolderById(folderId);
  var folder = DriveApp.createFolder('植物整枝修剪 Padlet 圖卡');
  properties.setProperty('PADLET_IMAGE_FOLDER_ID', folder.getId());
  return folder;
}

function getSheet_() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error('請從 Google 試算表的「擴充功能 → Apps Script」建立綁定指令碼');
  var sheet = spreadsheet.getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(['id', 'payload', 'updatedAt']);
  return sheet;
}

function findSubmission_(id) {
  var sheet = getSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var rows = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0]) === id && rows[i][1]) {
      try { return JSON.parse(rows[i][1]); } catch (error) { return null; }
    }
  }
  return null;
}

function readSubmissions_() {
  var sheet = getSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return sheet.getRange(2, 2, lastRow - 1, 1).getValues()
    .map(function (row) {
      try { return JSON.parse(row[0]); } catch (error) { return null; }
    })
    .filter(function (item) { return item !== null; });
}

function saveSubmission_(submission) {
  var sheet = getSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(submission.id)) {
        sheet.getRange(i + 2, 2, 1, 2).setValues([[JSON.stringify(submission), new Date()]]);
        return;
      }
    }
  }
  sheet.appendRow([String(submission.id), JSON.stringify(submission), new Date()]);
}

function jsonOutput_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function safeError_(error) {
  return String(error && error.message ? error.message : '發生未知錯誤').slice(0, 240);
}

function formatPadletError_(responseBody, apiKey) {
  var detail = String(responseBody || '').trim();
  if (!detail) return '，回應本文為空';
  try {
    var parsed = JSON.parse(detail);
    if (parsed && Array.isArray(parsed.errors) && parsed.errors.length) {
      detail = parsed.errors.map(function (item) {
        return [item.status, item.title, item.detail].filter(Boolean).join(' ');
      }).join(' | ');
    } else if (parsed && parsed.error) {
      detail = typeof parsed.error === 'string' ? parsed.error : JSON.stringify(parsed.error);
    } else {
      detail = JSON.stringify(parsed);
    }
  } catch (ignore) {}
  if (apiKey) detail = detail.split(apiKey).join('[已隱去]');
  detail = detail.replace(/\s+/g, ' ').slice(0, 420);
  return detail ? '，原因：' + detail : '，未提供錯誤細節';
}

// RedBud Lawn Maintenance LLC — Free 2-Phone Cloud Sync (Google Sheets Backend)
// 1. Open a new Google Sheet in redbudmaintenancellc@gmail.com
// 2. Click Extensions -> Apps Script, paste this code, and click Save
// 3. Click Deploy -> New deployment -> Select type: Web app
//    - Execute as: Me (redbudmaintenancellc@gmail.com)
//    - Who has access: Anyone
// 4. Copy the Web App URL and paste it into Tab 5 of the RedBud App on Jesse's S26 Ultra & Jen's phone!

function doGet(e) {
  var prop = PropertiesService.getScriptProperties().getProperty('REDBUD_STATE');
  return ContentService.createTextOutput(prop || '{}').setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var body = e.postData.contents;
  PropertiesService.getScriptProperties().setProperty('REDBUD_STATE', body);
  return ContentService.createTextOutput(JSON.stringify({ status: 'ok', syncedAt: new Date().toISOString() }))
    .setMimeType(ContentService.MimeType.JSON);
}

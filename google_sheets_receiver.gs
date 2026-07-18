/**
 * ClinBioSciences — Google Sheets CRM receiver
 * ---------------------------------------------
 * SETUP:
 * 1. Go to sheets.google.com → create a new blank spreadsheet
 *    Name it "ClinBioSciences Leads"
 * 2. In Row 1, add these column headers exactly:
 *    Timestamp | Name | Phone | Email | Qualification | Course | Preferred Time | Source | Status
 * 3. Click Extensions → Apps Script
 * 4. Delete any starter code, paste ALL of this file in
 * 5. Click Deploy → New deployment → type: Web app
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 6. Click Deploy → copy the Web App URL it gives you
 *    (looks like: https://script.google.com/macros/s/XXXXX/exec)
 * 7. Paste that URL into the bot's SHEET_WEBHOOK_URL environment variable (see index.js)
 */

function doPost(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Sheet1")
      || SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];

    const data = JSON.parse(e.postData.contents);

    sheet.appendRow([
      new Date(),
      data.name || "",
      data.phone || "",
      data.email || "",
      data.qualification || "",
      data.course || "",
      data.time || "",
      data.source || "WhatsApp Bot",
      "New"
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ status: "success" }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: "error", message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Optional: lets you test the deployment by visiting the URL directly in a browser
function doGet(e) {
  return ContentService
    .createTextOutput(JSON.stringify({ status: "ClinBioSciences lead receiver is live" }))
    .setMimeType(ContentService.MimeType.JSON);
}

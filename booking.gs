/**
 * SMILE STORIES: BOOKING SHEET (free, Google Apps Script)
 *
 * SETUP (about 10 minutes)
 * 1. Create a Google Sheet called "Smile Stories Bookings".
 * 2. Open Extensions > Apps Script, delete the sample code and paste this whole file.
 * 3. Project Settings > set Time zone to Asia/Kolkata.
 * 4. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone.
 *    Click Deploy, approve access, and copy the Web app URL.
 * 5. Paste that URL into script.js where it says BOOKING_ENDPOINT.
 * 6. Share the Sheet with both doctors so they can see requests on their phones.
 *
 * WHAT HAPPENS
 * - Every request becomes a row in the "Bookings" tab.
 * - If the chosen doctor already has a booking at that date and time, the request is refused
 *   and the patient is asked to choose another time.
 * - With "No preference", the request goes to whichever doctor is free.
 * - Doctors update the Status column (Requested, Confirmed, Completed or Cancelled).
 *   A Cancelled booking frees its time slot again.
 * - The clinic inbox receives an email for every new request.
 */

// ---------- SETTINGS ----------
const CONFIG = {
  sheetName: 'Bookings',
  clinicEmail: 'pravaldesign@gmail.com',
  timeZone: 'Asia/Kolkata',
  doctors: ['Dr. Chirag', 'Dr. Priyanka'],
  // Optional: paste each doctor's Google Calendar ID to see bookings in their calendar app
  calendarIds: { 'Dr. Chirag': '', 'Dr. Priyanka': '' }
};

const HEADERS = ['Received', 'Name', 'Phone', 'Email', 'Treatment', 'Doctor', 'Date', 'Time', 'Status', 'Notes'];
const COL = { doctor: 5, date: 6, time: 7, status: 8 };

// ---------- WEBSITE REQUESTS ----------
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const d = JSON.parse(e.postData.contents);
    if (d._honey) return reply({ ok: true });

    const sheet = getSheet();
    const booked = readBookings(sheet);
    const wanted = d.doctor === 'No preference' ? CONFIG.doctors : [d.doctor];
    const free = wanted.filter((doc) => !booked.some((b) => b.doctor === doc && b.date === d.date && b.time === d.time));
    if (!free.length) {
      return reply({ ok: false, message: 'Sorry, that time is already booked. Please choose another time or doctor.' });
    }

    const doctor = free[0];
    const note = d.doctor === 'No preference' ? 'Patient had no preference' : '';
    sheet.appendRow([new Date(), d.name, d.phone, d.email || '', d.treatment, doctor, d.date, d.time, 'Requested', note]);
    addToCalendar(doctor, d);
    MailApp.sendEmail(CONFIG.clinicEmail, 'New appointment request: ' + d.name,
      `Name: ${d.name}\nPhone: ${d.phone}\nEmail: ${d.email || '-'}\nTreatment: ${d.treatment}\nDoctor: ${doctor}\nDate: ${d.date}\nTime: ${d.time}`);
    return reply({ ok: true, doctor: doctor });
  } catch (err) {
    return reply({ ok: false, message: 'Something went wrong. Please call the clinic to book.' });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

// Opening the Web app link in a browser shows a simple status message
function doGet() {
  return reply({ ok: true, message: 'Booking service is running.' });
}

// ---------- SHEET HELPERS ----------
function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.sheetName) || ss.insertSheet(CONFIG.sheetName);
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  return sheet;
}

function readBookings(sheet) {
  return sheet.getDataRange().getValues().slice(1)
    .filter((row) => row[COL.doctor] && String(row[COL.status]) !== 'Cancelled')
    .map((row) => ({
      doctor: String(row[COL.doctor]),
      date: dateKey(row[COL.date]),
      time: timeKey(row[COL.time])
    }));
}

// Google Sheets turns dates and times into date objects, so both sides are compared as text
function dateKey(value) {
  return value instanceof Date ? Utilities.formatDate(value, CONFIG.timeZone, 'yyyy-MM-dd') : String(value).trim();
}

function timeKey(value) {
  return value instanceof Date
    ? Utilities.formatDate(value, CONFIG.timeZone, 'h:mm a').toUpperCase()
    : String(value).trim().toUpperCase();
}

// ---------- CALENDAR (OPTIONAL) ----------
function addToCalendar(doctor, d) {
  const calendarId = CONFIG.calendarIds[doctor];
  if (!calendarId) return;
  const calendar = CalendarApp.getCalendarById(calendarId);
  if (!calendar) return;
  const start = slotStart(d.date, d.time);
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  calendar.createEvent(`${d.treatment}: ${d.name}`, start, end, { description: `Phone: ${d.phone}` });
}

function slotStart(date, time) {
  const m = time.match(/(\d+):(\d+)\s*(AM|PM)/i);
  let hour = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') hour += 12;
  const parts = date.split('-').map(Number);
  return new Date(parts[0], parts[1] - 1, parts[2], hour, Number(m[2]));
}

function reply(object) {
  return ContentService.createTextOutput(JSON.stringify(object)).setMimeType(ContentService.MimeType.JSON);
}

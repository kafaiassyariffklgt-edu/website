/**
 * code.gs — Portal Sistem KAFAI As-Syariff untuk Google Apps Script.
 *
 * Deploy: Deploy → New deployment → Web app
 *   Execute as: Me
 *   Who has access: Myself / Anyone with Google account (pilih yang paling terhad)
 *
 * Prinsip keselamatan:
 *   - Portal ini TIDAK menyimpan atau memaparkan kata laluan staf.
 *   - Direktori staf hanya dimuatkan jika STAFF_SHEET_ID dikonfigurasi DAN
 *     e-mel penonton tersenarai dalam ALLOWED_EMAILS.
 *   - Hanya nama, username dan peranan dihantar ke pelayar.
 */

const PROPS = PropertiesService.getScriptProperties();

function doGet(e) {
  const view = e && e.parameter && e.parameter.view === 'portal' ? 'index' : 'akses';
  return HtmlService.createHtmlOutputFromFile(view)
    .setTitle('Portal Sistem KAFAI As-Syariff (BYT1005)')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

/** Konfigurasi awam yang selamat (tiada rahsia). */
function getPortalConfig() {
  const adminWa = PROPS.getProperty('ADMIN_WA') || '018-215 0108';
  const digit = adminWa.replace(/\D/g, '').replace(/^0/, '60');
  return {
    monogram: PROPS.getProperty('PORTAL_MONOGRAM') || 'KAFAI',
    tajuk: PROPS.getProperty('PORTAL_TAJUK') || 'Portal Sistem KAFA Integrasi As-Syariff',
    subtajuk: PROPS.getProperty('PORTAL_SUBTAJUK') || 'Telok Datok · Kod JAKIM BYT1005 · Reka Bentuk Lencana',
    loginUrl:
      PROPS.getProperty('LOGIN_URL') ||
      'https://kafaiassyariffklgt-edu.github.io/website/pages/papan.html?login=1',
    adminWa,
    adminWaUrl: digit ? `https://wasap.my/${digit}` : 'https://wasap.my/60182150108',
  };
}

/** Benar hanya jika penonton tersenarai dalam ALLOWED_EMAILS. */
function isAuthorized_() {
  const allowed = String(PROPS.getProperty('ALLOWED_EMAILS') || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (!allowed.length) return false;
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  return Boolean(email) && allowed.includes(email);
}

/**
 * Direktori staf tanpa kata laluan.
 * Lembaran: lajur `nama`, `username`, `peranan` (lajur lain diabaikan).
 */
function getStaffDirectory() {
  if (!isAuthorized_()) return [];

  const sheetId = PROPS.getProperty('STAFF_SHEET_ID');
  if (!sheetId) return [];

  try {
    const sheetName = PROPS.getProperty('STAFF_SHEET_NAME') || 'Staf';
    const sheet = SpreadsheetApp.openById(sheetId).getSheetByName(sheetName);
    if (!sheet) return [];

    const values = sheet.getDataRange().getValues();
    if (values.length < 2) return [];

    const head = values[0].map((h) => String(h).trim().toLowerCase());
    const iNama = head.indexOf('nama');
    const iUser = head.indexOf('username');
    const iPeranan = head.indexOf('peranan');
    if (iNama < 0 || iUser < 0) return [];

    return values
      .slice(1)
      .filter((row) => String(row[iUser] || '').trim())
      .map((row) => ({
        nama: String(row[iNama] || '').trim(),
        username: String(row[iUser] || '').trim().toLowerCase(),
        peranan: iPeranan >= 0 ? String(row[iPeranan] || 'guru').trim() : 'guru',
      }))
      .slice(0, 200);
  } catch (error) {
    console.error('getStaffDirectory:', error);
    return [];
  }
}

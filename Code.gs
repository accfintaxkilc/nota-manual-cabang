/**
 * Google Apps Script — Backend Pengajuan Nota Manual Cabang (Language Center)
 *
 * Fitur Utama:
 * 1. Mendukung 11 cabang dengan kode terbaru:
 *    Pare (PARE), Bogor (BGR), Bandung (BDG), Jogja (DIY), Lampung (LPG),
 *    Serang (SRG), Medan (MDN), Makassar (MKS), Surabaya (SBY), Semarang (SMG), Bekasi (BKS).
 * 2. Alias otomatis untuk sheet lama ("Yogya" <-> "Jogja") & kode tiket lama ("PAR", "YGY").
 * 3. Action `edit_nota` lengkap:
 *    - Menolak edit bila status tiket sudah diverifikasi/disetujui.
 *    - Memperbarui baris eksisting di Spreadsheet berdasarkan `id` (fallback `ticketNumber` + `namaPengaju`).
 *    - Mengunggah / mengganti file bukti pembayaran baru ke Google Drive dan memperbarui URL di kolom Drive & JSON `items`.
 *    - Menghapus URL bukti yang dihapus oleh pengaju/admin.
 *    - Menyimpan riwayat edit (`publicEditCount`, `adminEditCount`, `lastEditedBy`, `lastEditedAtIso`, `lastEditedAtText`).
 * 4. Kompatibel dengan `submit_nota` (termasuk flag `isEdit`/`forceUpdate`), `approve_nota`, `upload_paraf`, `get_all`, dan `get_ticket`.
 *
 * Cara Pasang:
 * 1. Buka Google Sheets -> Extensions -> Apps Script.
 * 2. Ganti seluruh isi Code.gs dengan file ini.
 * 3. (Opsional) Isi `DRIVE_FOLDER_ID` dengan ID folder Google Drive tujuan penyimpanan bukti.
 * 4. Klik Deploy -> Manage deployments -> Edit (ikon pensil) -> Version: New version -> Deploy.
 *    (Menggunakan Manage deployments mempertahankan URL /exec yang sama!)
 */

const DRIVE_FOLDER_ID = ""; // Kosongkan jika ingin otomatis membuat/memakai folder "Bukti Nota Manual Cabang"
const DEFAULT_DRIVE_FOLDER_NAME = "Bukti Nota Manual Cabang";

const BRANCH_LIST = [
  "Pare",
  "Bogor",
  "Bandung",
  "Jogja",
  "Lampung",
  "Serang",
  "Medan",
  "Makassar",
  "Surabaya",
  "Semarang",
  "Bekasi",
];

const BRANCH_CODES = {
  Pare: "PARE",
  Bogor: "BGR",
  Bandung: "BDG",
  Jogja: "DIY",
  Lampung: "LPG",
  Serang: "SRG",
  Medan: "MDN",
  Makassar: "MKS",
  Surabaya: "SBY",
  Semarang: "SMG",
  Bekasi: "BKS",
};

const BRANCH_LEGACY_CODES = {
  Pare: ["PAR"],
  Jogja: ["YGY"],
};

const BRANCH_ALIASES = {
  pare: "Pare",
  par: "Pare",
  bogor: "Bogor",
  bgr: "Bogor",
  bandung: "Bandung",
  bdg: "Bandung",
  jogja: "Jogja",
  yogya: "Jogja",
  yogyakarta: "Jogja",
  diy: "Jogja",
  ygy: "Jogja",
  lampung: "Lampung",
  lpg: "Lampung",
  serang: "Serang",
  srg: "Serang",
  medan: "Medan",
  mdn: "Medan",
  makassar: "Makassar",
  mks: "Makassar",
  surabaya: "Surabaya",
  sby: "Surabaya",
  semarang: "Semarang",
  smg: "Semarang",
  bekasi: "Bekasi",
  bks: "Bekasi",
};

const HEADERS = [
  "id",
  "ticketNumber",
  "nomorNotaManual",
  "cabang",
  "tanggalNota",
  "namaPengaju",
  "namaKacab",
  "namaVendor",
  "alamatVendor",
  "noPonselVendor",
  "metodePembayaran",
  "itemsSummary",
  "grandTotal",
  "status",
  "approvedAtText",
  "quotaCycle",
  "branchSeq",
  "createdAtIso",
  "approvedAtIso",
  "approvedSeq",
  "parafPengaju",
  "parafKacab",
  "items",
  "linkBuktiDrive",
  "publicEditCount",
  "adminEditCount",
  "lastEditedBy",
  "lastEditedAtIso",
  "lastEditedAtText",
];

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function resolveBranch_(raw) {
  const key = String(raw || "").trim().toLowerCase();
  if (!key) return "";
  return BRANCH_ALIASES[key] || String(raw || "").trim();
}

function getCandidateSheetNames_(cabang, extraAliases) {
  const names = [];
  const add = function (v) {
    const s = String(v || "").trim();
    if (s && names.indexOf(s) === -1) names.push(s);
  };
  if (Array.isArray(extraAliases)) {
    extraAliases.forEach(add);
  }
  const canonical = resolveBranch_(cabang);
  add(cabang);
  add(canonical);
  if (canonical === "Jogja") add("Yogya");
  return names;
}

function ensureSheetHeaders_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    return HEADERS.slice();
  }
  const existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
    return String(h || "").trim();
  });
  const missing = HEADERS.filter(function (h) {
    return existing.indexOf(h) === -1;
  });
  if (missing.length > 0) {
    const startCol = existing.length + 1;
    sheet.getRange(1, startCol, 1, missing.length).setValues([missing]);
    return existing.concat(missing);
  }
  return existing;
}

function getOrCreateBranchSheet_(ss, sheetName) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  ensureSheetHeaders_(sheet);
  return sheet;
}

function getBranchSheetsForRead_(ss) {
  return ss.getSheets().filter(function (s) {
    const name = s.getName().trim().toLowerCase();
    return Boolean(BRANCH_ALIASES[name]) || name === "solo";
  });
}

function getOrCreateDriveFolder_() {
  if (DRIVE_FOLDER_ID) {
    try {
      return DriveApp.getFolderById(DRIVE_FOLDER_ID);
    } catch (e) {
      // Fallback ke pencarian nama folder
    }
  }
  const folders = DriveApp.getFoldersByName(DEFAULT_DRIVE_FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(DEFAULT_DRIVE_FOLDER_NAME);
}

function getOrCreateSubFolder_(parentFolder, name) {
  const safeName = String(name || "Umum").trim() || "Umum";
  const it = parentFolder.getFoldersByName(safeName);
  if (it.hasNext()) return it.next();
  return parentFolder.createFolder(safeName);
}

function parseDataUrl_(dataUrl) {
  const s = String(dataUrl || "");
  const m = s.match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (!m) return null;
  return { mimeType: m[1], base64: m[2] };
}

function saveProofToDrive_(proofFile, cabang, ticketNumber) {
  const parsed = parseDataUrl_(proofFile && proofFile.buktiBase64);
  if (!parsed) return "";
  const rootFolder = getOrCreateDriveFolder_();
  const branchFolder = getOrCreateSubFolder_(rootFolder, resolveBranch_(cabang) || cabang);
  const rawName = String((proofFile && proofFile.buktiNama) || "bukti-nota.jpg").replace(
    /[^\w.\- ]+/g,
    "_"
  );
  const ts = Utilities.formatDate(new Date(), "Asia/Jakarta", "yyyyMMdd_HHmmss");
  const fileName = ticketNumber + "_" + ts + "_" + rawName;
  const blob = Utilities.newBlob(
    Utilities.base64Decode(parsed.base64),
    (proofFile && proofFile.buktiType) || parsed.mimeType || "image/jpeg",
    fileName
  );
  const file = branchFolder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // Abaikan jika kebijakan domain membatasi sharing publik
  }
  return "https://drive.google.com/file/d/" + file.getId() + "/view?usp=sharing";
}

function isRowVerified_(rowObj) {
  const statusRaw = String(rowObj.status || "").trim().toLowerCase();
  if (
    statusRaw &&
    !/\b(belum|menunggu|perlu|pending|draft|ditolak)\b/.test(statusRaw) &&
    (statusRaw.indexOf("disetujui") !== -1 ||
      statusRaw.indexOf("diverifikasi") !== -1 ||
      statusRaw.indexOf("terverifikasi") !== -1 ||
      statusRaw === "verified" ||
      statusRaw === "approved")
  ) {
    return true;
  }
  const approvedAtText = String(rowObj.approvedAtText || "").trim();
  if (approvedAtText && approvedAtText !== "-" && approvedAtText.toLowerCase() !== "null") {
    return true;
  }
  const approvedAtIso = String(rowObj.approvedAtIso || "").trim();
  if (approvedAtIso && approvedAtIso !== "-" && approvedAtIso.toLowerCase() !== "null") {
    return true;
  }
  const nomorNota = String(rowObj.nomorNotaManual || "").trim();
  if (nomorNota && !/menunggu\s+persetujuan/i.test(nomorNota) && /^KILC\//i.test(nomorNota)) {
    return true;
  }
  return false;
}

function readSheetRows_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(function (h) {
    return String(h || "").trim();
  });
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const obj = { _rowIndex: i + 1, _sheetName: sheet.getName() };
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (key) obj[key] = values[i][c];
    }
    if (!obj.cabang) obj.cabang = sheet.getName();
    rows.push(obj);
  }
  return rows;
}

function serializeRowForClient_(rowObj) {
  const copy = Object.assign({}, rowObj);
  copy.sheetName = rowObj._sheetName || copy.cabang;
  delete copy._rowIndex;
  delete copy._sheetName;
  if (typeof copy.items === "string" && copy.items.trim().charAt(0) === "[") {
    try {
      copy.items = JSON.parse(copy.items);
    } catch (e) {
      copy.items = [];
    }
  }
  if (copy.tanggalNota instanceof Date) {
    copy.tanggalNota = Utilities.formatDate(copy.tanggalNota, "Asia/Jakarta", "yyyy-MM-dd");
  }
  return copy;
}

function findMatchingRow_(ss, payload) {
  const targetId = String(payload.id || "").trim();
  const targetTicket = String(payload.ticketNumber || "").trim().toUpperCase();
  const targetPengaju = String(payload.namaPengaju || "").trim().toLowerCase();

  const candidateNames = getCandidateSheetNames_(payload.sheetName || payload.cabang, payload.aliasSheetNames);
  const allSheets = getBranchSheetsForRead_(ss);
  const orderedSheets = [];

  candidateNames.forEach(function (name) {
    const found = ss.getSheetByName(name);
    if (found && orderedSheets.indexOf(found) === -1) orderedSheets.push(found);
  });
  allSheets.forEach(function (s) {
    if (orderedSheets.indexOf(s) === -1) orderedSheets.push(s);
  });

  // Prioritas 1: cocok persis berdasarkan id
  if (targetId) {
    for (let sIdx = 0; sIdx < orderedSheets.length; sIdx++) {
      const sheet = orderedSheets[sIdx];
      const rows = readSheetRows_(sheet);
      for (let rIdx = 0; rIdx < rows.length; rIdx++) {
        if (String(rows[rIdx].id || "").trim() === targetId) {
          return { sheet: sheet, row: rows[rIdx] };
        }
      }
    }
  }

  // Prioritas 2: fallback ticketNumber + namaPengaju (aman untuk duplikat beda pengaju)
  if (targetTicket) {
    for (let sIdx = 0; sIdx < orderedSheets.length; sIdx++) {
      const sheet = orderedSheets[sIdx];
      const rows = readSheetRows_(sheet);
      const matches = rows.filter(function (r) {
        return String(r.ticketNumber || "").trim().toUpperCase() === targetTicket;
      });
      if (matches.length === 1) {
        return { sheet: sheet, row: matches[0] };
      }
      if (matches.length > 1 && targetPengaju) {
        const byPengaju = matches.find(function (r) {
          return String(r.namaPengaju || "").trim().toLowerCase() === targetPengaju;
        });
        if (byPengaju) return { sheet: sheet, row: byPengaju };
      }
    }
  }

  return null;
}

function writeRowObject_(sheet, rowIndex, obj) {
  const headers = ensureSheetHeaders_(sheet);
  const rowValues = headers.map(function (h) {
    const val = obj[h];
    if (val === undefined || val === null) return "";
    if (h === "noPonselVendor" && val !== "") {
      return "'" + String(val).replace(/^'+/, "");
    }
    return val;
  });
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([rowValues]);
}

function safeParseItems_(rawItems) {
  if (Array.isArray(rawItems)) return rawItems.slice();
  if (typeof rawItems === "string" && rawItems.trim().charAt(0) === "[") {
    try {
      const parsed = JSON.parse(rawItems);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {}
  }
  return [];
}

function mergeItemsWithDriveProofs_(incomingItems, existingItems, proofFiles, removedProofIds, cabang, ticketNumber) {
  const removedSet = {};
  (removedProofIds || []).forEach(function (id) {
    removedSet[String(id || "").trim()] = true;
  });
  const proofMap = {};
  (proofFiles || []).forEach(function (pf) {
    if (pf && pf.itemId) proofMap[String(pf.itemId).trim()] = pf;
  });

  let driveUpdated = false;
  const driveLinks = [];

  const finalItems = incomingItems.map(function (it, idx) {
    const itemId = String((it && it.id) || "item-" + (idx + 1)).trim();
    const prev = existingItems.find(function (e) {
      return e && String(e.id || "").trim() === itemId;
    });
    const out = Object.assign({}, it, { id: itemId });
    const qty = Math.max(1, Math.floor(Number(out.qty) || 0));
    const hargaSatuan = Math.max(0, Math.floor(Number(out.hargaSatuan) || 0));
    out.qty = qty;
    out.hargaSatuan = hargaSatuan;
    out.total = qty * hargaSatuan;

    if (proofMap[itemId] && proofMap[itemId].buktiBase64) {
      const uploadedUrl = saveProofToDrive_(proofMap[itemId], cabang, ticketNumber);
      if (uploadedUrl) {
        out.buktiUrl = uploadedUrl;
        out.buktiNama = proofMap[itemId].buktiNama || out.buktiNama || "bukti-nota.jpg";
        out.buktiType = proofMap[itemId].buktiType || out.buktiType || "image/jpeg";
        out.buktiBase64 = ""; // Hemat kuota sel spreadsheet karena file aman di Google Drive
        driveUpdated = true;
      }
    } else if (removedSet[itemId]) {
      out.buktiUrl = "";
      out.buktiNama = "";
      out.buktiType = "";
      out.buktiBase64 = "";
      driveUpdated = true;
    } else if (!out.buktiUrl && prev && prev.buktiUrl) {
      out.buktiUrl = prev.buktiUrl;
      out.buktiNama = out.buktiNama || prev.buktiNama || "";
      out.buktiType = out.buktiType || prev.buktiType || "";
    }

    if (out.buktiUrl) driveLinks.push(String(out.buktiUrl));
    return out;
  });

  return {
    items: finalItems,
    linkBuktiDrive: driveLinks.join("\n"),
    driveUpdated: driveUpdated,
  };
}

function formatRupiahSimple_(amount) {
  const safe = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return "Rp " + safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function buildItemsSummary_(items) {
  return (items || [])
    .map(function (it) {
      return (
        it.namaItem +
        " (" +
        it.qty +
        " x " +
        formatRupiahSimple_(it.hargaSatuan) +
        " = " +
        formatRupiahSimple_(it.total) +
        ")"
      );
    })
    .join("; ");
}

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const params = (e && e.parameter) || {};
    const action = String(params.action || "get_all").trim().toLowerCase();

    if (action === "get_ticket") {
      const targetTicket = String(params.ticketNumber || "").trim().toUpperCase();
      const targetId = String(params.id || "").trim();
      const result = [];
      getBranchSheetsForRead_(ss).forEach(function (sheet) {
        readSheetRows_(sheet).forEach(function (row) {
          const t = String(row.ticketNumber || "").trim().toUpperCase();
          const id = String(row.id || "").trim();
          if ((targetId && id === targetId) || (targetTicket && t === targetTicket)) {
            result.push(serializeRowForClient_(row));
          }
        });
      });
      return jsonResponse_({ status: "success", data: result });
    }

    const all = [];
    getBranchSheetsForRead_(ss).forEach(function (sheet) {
      readSheetRows_(sheet).forEach(function (row) {
        if (String(row.ticketNumber || "").trim()) {
          all.push(serializeRowForClient_(row));
        }
      });
    });
    return jsonResponse_({ status: "success", data: all });
  } catch (err) {
    return jsonResponse_({ status: "error", message: String(err && err.message ? err.message : err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    const body = e && e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {};
    const action = String(body.action || "").trim().toLowerCase();
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "edit_nota" || ((action === "submit_nota") && (body.isEdit === true || body.forceUpdate === true || body.mode === "update"))) {
      return handleEditNota_(ss, body);
    }
    if (action === "submit_nota") {
      return handleSubmitNota_(ss, body);
    }
    if (action === "approve_nota") {
      return handleApproveNota_(ss, body);
    }
    if (action === "upload_paraf") {
      return handleUploadParaf_(ss, body);
    }
    return jsonResponse_({ status: "error", message: "Unknown action: " + action });
  } catch (err) {
    return jsonResponse_({ status: "error", message: String(err && err.message ? err.message : err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (e) {}
  }
}

function handleEditNota_(ss, body) {
  const found = findMatchingRow_(ss, body);
  if (!found) {
    return jsonResponse_({
      status: "error",
      updated: false,
      message: "Tiket tidak ditemukan di Spreadsheet untuk diperbarui.",
    });
  }
  const sheet = found.sheet;
  const existingRow = found.row;
  if (isRowVerified_(existingRow)) {
    return jsonResponse_({
      status: "error",
      updated: false,
      message: "Nota sudah diverifikasi oleh Finance sehingga tidak dapat diedit.",
    });
  }

  const incomingData = (body.data && typeof body.data === "object") ? body.data : body;
  const existingItems = safeParseItems_(existingRow.items);
  const incomingItems = safeParseItems_(incomingData.items || body.items);
  const mergedItemsResult = mergeItemsWithDriveProofs_(
    incomingItems.length > 0 ? incomingItems : existingItems,
    existingItems,
    body.proofFiles || [],
    body.removedProofItemIds || [],
    existingRow.cabang || body.cabang || sheet.getName(),
    String(existingRow.ticketNumber || body.ticketNumber || "")
  );

  const grandTotal = mergedItemsResult.items.reduce(function (sum, it) {
    return sum + (Number(it.total) || 0);
  }, 0);

  const lastEditedAtIso = String(body.lastEditedAtIso || new Date().toISOString());
  const nextRowObj = Object.assign({}, existingRow, {
    tanggalNota: body.tanggalNota !== undefined ? body.tanggalNota : existingRow.tanggalNota,
    namaPengaju: body.namaPengaju !== undefined ? body.namaPengaju : existingRow.namaPengaju,
    namaKacab: body.namaKacab !== undefined ? body.namaKacab : existingRow.namaKacab,
    namaVendor: body.namaVendor !== undefined ? body.namaVendor : existingRow.namaVendor,
    alamatVendor: body.alamatVendor !== undefined ? body.alamatVendor : existingRow.alamatVendor,
    noPonselVendor:
      body.noPonselVendor !== undefined ? body.noPonselVendor : existingRow.noPonselVendor,
    metodePembayaran:
      body.metodePembayaran !== undefined ? body.metodePembayaran : existingRow.metodePembayaran,
    itemsSummary: buildItemsSummary_(mergedItemsResult.items),
    grandTotal: grandTotal,
    items: JSON.stringify(mergedItemsResult.items),
    linkBuktiDrive: mergedItemsResult.linkBuktiDrive,
    publicEditCount: Math.max(
      Number(existingRow.publicEditCount) || 0,
      Number(body.publicEditCount) || 0
    ),
    adminEditCount: Math.max(
      Number(existingRow.adminEditCount) || 0,
      Number(body.adminEditCount) || 0
    ),
    lastEditedBy: body.lastEditedBy || existingRow.lastEditedBy || "",
    lastEditedAtIso: lastEditedAtIso,
    lastEditedAtText: body.lastEditedAtText || existingRow.lastEditedAtText || "",
  });

  writeRowObject_(sheet, existingRow._rowIndex, nextRowObj);

  return jsonResponse_({
    status: "success",
    updated: true,
    driveUpdated: mergedItemsResult.driveUpdated,
    id: String(existingRow.id || body.id || ""),
    ticketNumber: String(existingRow.ticketNumber || body.ticketNumber || ""),
    branchSeq: Number(existingRow.branchSeq) || Number(body.branchSeq) || 1,
    grandTotal: grandTotal,
    lastEditedAtIso: lastEditedAtIso,
    lastEditedAtText: nextRowObj.lastEditedAtText,
    linkBuktiDrive: mergedItemsResult.linkBuktiDrive,
    items: mergedItemsResult.items,
  });
}

function handleSubmitNota_(ss, body) {
  const canonicalBranch = resolveBranch_(body.cabang || body.sheetName);
  const sheetName = canonicalBranch || String(body.sheetName || body.cabang || "Bogor").trim();
  const sheet = getOrCreateBranchSheet_(ss, sheetName);
  const rows = readSheetRows_(sheet);

  // Cek idempotent: jika ID sudah ada, perbarui saja (jika belum diverifikasi) agar tidak dobel
  const existingById = body.id
    ? rows.find(function (r) {
        return String(r.id || "").trim() === String(body.id).trim();
      })
    : null;
  if (existingById) {
    return handleEditNota_(ss, body);
  }

  // Pastikan nomor tiket bebas tabrakan (termasuk kode lama PAR / YGY)
  const code = BRANCH_CODES[canonicalBranch] || "CAB";
  const matchCodes = [code].concat(BRANCH_LEGACY_CODES[canonicalBranch] || []);
  const seqPattern = new RegExp("^(?:" + matchCodes.join("|") + ")-\\d{6}-(\\d+)$");
  const usedTickets = {};
  let maxSeq = 0;
  rows.forEach(function (r) {
    const seqVal = Number(r.branchSeq) || 0;
    if (seqVal > maxSeq) maxSeq = seqVal;
    const tk = String(r.ticketNumber || "").trim().toUpperCase();
    if (tk) {
      usedTickets[tk] = true;
      const m = seqPattern.exec(tk);
      if (m) {
        const parsed = parseInt(m[1], 10);
        if (parsed > maxSeq) maxSeq = parsed;
      }
    }
  });

  let finalTicket = String(body.ticketNumber || "").trim().toUpperCase();
  let finalSeq = Number(body.branchSeq) || maxSeq + 1;
  if (!finalTicket || usedTickets[finalTicket]) {
    const now = new Date();
    const datePart = Utilities.formatDate(now, "Asia/Jakarta", "yyMMdd");
    finalSeq = Math.max(finalSeq, maxSeq + 1);
    finalTicket = code + "-" + datePart + "-" + String(finalSeq).padStart(3, "0");
    while (usedTickets[finalTicket]) {
      finalSeq += 1;
      finalTicket = code + "-" + datePart + "-" + String(finalSeq).padStart(3, "0");
    }
  }

  const incomingData = (body.data && typeof body.data === "object") ? body.data : body;
  const incomingItems = safeParseItems_(incomingData.items || body.items);
  const mergedItemsResult = mergeItemsWithDriveProofs_(
    incomingItems,
    [],
    body.proofFiles || [],
    [],
    canonicalBranch || sheetName,
    finalTicket
  );

  const grandTotal = mergedItemsResult.items.reduce(function (sum, it) {
    return sum + (Number(it.total) || 0);
  }, 0);

  const newRow = {
    id: String(body.id || "nota-" + Date.now()),
    ticketNumber: finalTicket,
    nomorNotaManual: body.nomorNotaManual || "MENUNGGU PERSETUJUAN ADMIN",
    cabang: canonicalBranch || sheetName,
    tanggalNota: body.tanggalNota || "",
    namaPengaju: body.namaPengaju || "",
    namaKacab: body.namaKacab || "",
    namaVendor: body.namaVendor || "",
    alamatVendor: body.alamatVendor || "",
    noPonselVendor: body.noPonselVendor || "",
    metodePembayaran: body.metodePembayaran || "Tunai",
    itemsSummary: buildItemsSummary_(mergedItemsResult.items),
    grandTotal: grandTotal,
    status: body.status || "Perlu Diperiksa",
    approvedAtText: body.approvedAtText || "",
    quotaCycle: Number(body.quotaCycle) || 1,
    branchSeq: finalSeq,
    createdAtIso: body.createdAtIso || new Date().toISOString(),
    approvedAtIso: body.approvedAtIso || "",
    approvedSeq: body.approvedSeq || "",
    parafPengaju: incomingData.parafPengaju || "",
    parafKacab: incomingData.parafKacab || "",
    items: JSON.stringify(mergedItemsResult.items),
    linkBuktiDrive: mergedItemsResult.linkBuktiDrive,
    publicEditCount: Number(body.publicEditCount) || 0,
    adminEditCount: Number(body.adminEditCount) || 0,
    lastEditedBy: body.lastEditedBy || "",
    lastEditedAtIso: body.lastEditedAtIso || "",
    lastEditedAtText: body.lastEditedAtText || "",
  };

  writeRowObject_(sheet, sheet.getLastRow() + 1, newRow);

  return jsonResponse_({
    status: "success",
    id: newRow.id,
    ticketNumber: finalTicket,
    branchSeq: finalSeq,
    linkBuktiDrive: mergedItemsResult.linkBuktiDrive,
    items: mergedItemsResult.items,
  });
}

function handleApproveNota_(ss, body) {
  const found = findMatchingRow_(ss, body);
  if (!found) {
    return jsonResponse_({ status: "error", message: "Tiket tidak ditemukan untuk disetujui." });
  }
  const sheet = found.sheet;
  const nextRow = Object.assign({}, found.row, {
    status: "Disetujui",
    approvedAtIso: body.approvedAtIso || new Date().toISOString(),
    approvedAtText: body.approvedAtText || "",
    nomorNotaManual: body.nomorNotaManual || found.row.nomorNotaManual,
  });
  writeRowObject_(sheet, found.row._rowIndex, nextRow);
  return jsonResponse_({ status: "success", updated: true, ticketNumber: nextRow.ticketNumber });
}

function handleUploadParaf_(ss, body) {
  const found = findMatchingRow_(ss, body);
  if (!found) {
    return jsonResponse_({ status: "error", message: "Tiket tidak ditemukan untuk upload paraf." });
  }
  const sheet = found.sheet;
  const nextRow = Object.assign({}, found.row, {
    parafPengaju:
      body.parafPengaju !== undefined ? body.parafPengaju || "" : found.row.parafPengaju,
    parafKacab: body.parafKacab !== undefined ? body.parafKacab || "" : found.row.parafKacab,
  });
  writeRowObject_(sheet, found.row._rowIndex, nextRow);
  return jsonResponse_({ status: "success", updated: true, ticketNumber: nextRow.ticketNumber });
}

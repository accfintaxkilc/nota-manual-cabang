import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRANCHES,
  BRANCH_CODES,
  MONTH_ABBR_ID,
  WHATSAPP_TARGET_NUMBER,
  formatThousands,
  parseRupiahDigits,
  formatRupiah,
  generateTicketNumber,
  generateManualNotaNumber,
  formatApprovalTimestampWIB,
  buildWhatsAppMessage,
  buildWhatsAppNotificationUrl,
  getActiveQuotaCount,
  hasBranchQuotaLimit,
  getApproverRoleLabel,
  isBranchQuotaLocked,
  getBranchLockState,
  applyBranchLockToggle,
  applyBranchQuotaReset,
  isAppsScriptUrlConfigured,
  isSubmissionLocalOnly,
  getPendingSyncSubmissions,
  markSubmissionSyncedInList,
  extractRemoteRows,
  normalizeRemoteSubmission,
  mergeRemoteAndLocalSubmissions,
  isValidImageSource,
  resolveProofImageSrc,
  buildSheetsSafeSubmission,
  isAllowedImageFile,
  removeSubmissionById,
  MIN_PREVIEW_ZOOM,
  MAX_PREVIEW_ZOOM,
  PREVIEW_ZOOM_STEP,
  clampPreviewZoom,
  stepPreviewZoom,
  buildCsvContent,
  formatYearMonthLabel,
  getAvailableReportYears,
  getMonthlyReportSummary,
  buildMonthlyReportCsv,
  computeReceiptPageDimensionsMm,
  type NotaSubmission,
} from './notaLogic';

test('branch codes map all 10 required branches accurately with Pare first', () => {
  assert.equal(BRANCHES.length, 10);
  assert.equal(BRANCHES[0], 'Pare');
  assert.equal(BRANCHES[1], 'Bogor');
  assert.equal(BRANCH_CODES.Pare, 'PAR');
  assert.equal(BRANCH_CODES.Bogor, 'BGR');
  assert.equal(BRANCH_CODES.Yogya, 'YGY');
  assert.equal(BRANCH_CODES.Lampung, 'LPG');
  assert.equal(BRANCH_CODES.Medan, 'MDN');
  assert.equal(BRANCH_CODES.Makassar, 'MKS');
  assert.equal(BRANCH_CODES.Bekasi, 'BKS');
  assert.equal(BRANCH_CODES.Semarang, 'SMG');
  assert.equal(BRANCH_CODES.Surabaya, 'SBY');
  assert.equal(BRANCH_CODES.Solo, 'SLO');
});

test('thousand separator and Rupiah parsing work reliably', () => {
  assert.equal(formatThousands('1500000'), '1.500.000');
  assert.equal(formatThousands('0'), '0');
  assert.equal(formatThousands(''), '');
  assert.equal(parseRupiahDigits('1.500.000'), 1500000);
  assert.equal(parseRupiahDigits('Rp 250.000'), 250000);
  assert.equal(formatRupiah(300000), 'Rp 300.000');
});

test('ticket number format matches [KODE_3_HURUF]-[YYMMDD]-[NO_URUT_3_DIGIT_PER_CABANG]', () => {
  const date = new Date(2026, 10, 27, 10, 0, 0);
  const first = generateTicketNumber('Bogor', date, []);
  assert.equal(first.ticketNumber, 'BGR-261127-001');
  assert.equal(first.branchSeq, 1);

  const second = generateTicketNumber('Bogor', date, [{ branchSeq: 1 }]);
  assert.equal(second.ticketNumber, 'BGR-261127-002');
  assert.equal(second.branchSeq, 2);

  const eleventh = generateTicketNumber('Bogor', date, [{ branchSeq: 10 }]);
  assert.equal(eleventh.ticketNumber, 'BGR-261127-011');
});

test('manual nota number format matches KILC/[CABANG]/NotMan/[YYYY]/[MMM]/[NO_URUT]', () => {
  assert.deepEqual([...MONTH_ABBR_ID], [
    'JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN',
    'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES',
  ]);

  const novDate = new Date(2026, 10, 27, 15, 5, 30);
  const res = generateManualNotaNumber('Bogor', novDate, []);
  assert.equal(res.nomorNotaManual, 'KILC/BOGOR/NotMan/2026/NOV/001');
  assert.equal(res.approvedSeq, 1);

  const mayDate = new Date(2026, 4, 12, 9, 0, 0);
  const resMay = generateManualNotaNumber('Surabaya', mayDate, [{ approvedSeq: 3 }]);
  assert.equal(resMay.nomorNotaManual, 'KILC/SURABAYA/NotMan/2026/MEI/004');
});

test('Indonesian approval timestamp formats cleanly', () => {
  const dt = new Date(2026, 10, 27, 15, 5, 30);
  assert.equal(formatApprovalTimestampWIB(dt), '27/11/2026, 15:05:30 WIB');
});

test('WhatsApp message contains only namaPengaju, ticketNumber, and cabang targeting 6285117497240', () => {
  assert.equal(WHATSAPP_TARGET_NUMBER, '6285117497240');
  const msg = buildWhatsAppMessage({
    namaPengaju: 'Rina Wulandari',
    ticketNumber: 'BGR-261130-001',
    cabang: 'Bogor',
  });
  assert.equal(msg.includes('Rina Wulandari'), true);
  assert.equal(msg.includes('BGR-261130-001'), true);
  assert.equal(msg.includes('Bogor'), true);
  assert.equal(msg.includes('Vendor'), false);
  assert.equal(msg.includes('Total'), false);

  const url = buildWhatsAppNotificationUrl({
    namaPengaju: 'Rina Wulandari',
    ticketNumber: 'BGR-261130-001',
    cabang: 'Bogor',
  });
  assert.equal(url.startsWith('https://wa.me/6285117497240?text='), true);
});

test('quota counting and 10x lock behave accurately per cycle', () => {
  const list = Array.from({ length: 10 }, (_, idx) => ({
    cabang: 'Bogor' as const,
    quotaCycle: 1,
    idx,
  }));
  assert.equal(getActiveQuotaCount(list, 'Bogor', 1), 10);
  assert.equal(isBranchQuotaLocked(10), true);
  assert.equal(getActiveQuotaCount(list, 'Bogor', 2), 0);
  assert.equal(isBranchQuotaLocked(0), false);
});

test('branch manual lock/unlock and quota reset operate independently', () => {
  assert.deepEqual(getBranchLockState(1, false), { isLocked: false, reason: 'none' });
  assert.deepEqual(getBranchLockState(1, true), { isLocked: true, reason: 'manual' });
  assert.deepEqual(getBranchLockState(10, false), { isLocked: true, reason: 'quota' });

  // Locking an active branch preserves cycle and sets manual lock
  assert.deepEqual(applyBranchLockToggle(1, 3, false), {
    nextCycle: 1,
    nextManualLocked: true,
  });

  // Unlocking a manually locked branch (< 10x) clears manual lock without resetting cycle
  assert.deepEqual(applyBranchLockToggle(1, 3, true), {
    nextCycle: 1,
    nextManualLocked: false,
  });

  // Unlocking a 10/10 quota-locked branch opens a fresh cycle so access actually unlocks
  assert.deepEqual(applyBranchLockToggle(1, 10, false), {
    nextCycle: 2,
    nextManualLocked: false,
  });

  // Resetting quota always increments cycle and clears manual lock
  assert.deepEqual(applyBranchQuotaReset(1), {
    nextCycle: 2,
    nextManualLocked: false,
  });
});

test('CSV export includes UTF-8 BOM, namaPengaju, namaKacab, and escapes commas and quotes', () => {
  const sample: NotaSubmission = {
    id: '1',
    cabang: 'Bogor',
    quotaCycle: 1,
    branchSeq: 1,
    ticketNumber: 'BGR-261127-001',
    nomorNotaManual: 'MENUNGGU PERSETUJUAN ADMIN',
    tanggalNota: '2026-11-27',
    namaPengaju: 'Rina Wulandari',
    namaKacab: 'Budi Santoso',
    namaVendor: 'CV "Maju, Jaya"',
    alamatVendor: 'Jl. Pajajaran No. 10, Bogor',
    noPonselVendor: '08123456789',
    metodePembayaran: 'Transfer',
    items: [
      { id: 'i1', namaItem: 'Kertas A4', qty: 2, hargaSatuan: 50000, total: 100000 },
    ],
    grandTotal: 100000,
    status: 'Perlu Diperiksa',
    createdAtIso: '2026-11-27T08:00:00.000Z',
    approvedAtIso: null,
    approvedAtText: null,
    approvedSeq: null,
    parafPengaju: null,
    parafKacab: null,
  };
  const csv = buildCsvContent([sample]);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.equal(csv.includes('"CV ""Maju, Jaya"""'), true);
  assert.equal(csv.includes('BGR-261127-001'), true);
  assert.equal(csv.includes('Rina Wulandari'), true);
  assert.equal(csv.includes('Budi Santoso'), true);
});

test('image-only upload check rejects PDFs and accepts image MIME types or extensions', () => {
  assert.equal(isAllowedImageFile('image/jpeg', 'nota.jpg'), true);
  assert.equal(isAllowedImageFile('image/png', 'bukti.png'), true);
  assert.equal(isAllowedImageFile('image/webp', 'foto.webp'), true);
  assert.equal(isAllowedImageFile('', 'struk.jpeg'), true);
  assert.equal(isAllowedImageFile('application/pdf', 'nota.pdf'), false);
  assert.equal(isAllowedImageFile('', 'dokumen.pdf'), false);
  assert.equal(isAllowedImageFile('text/plain', 'catatan.txt'), false);
});

test('removeSubmissionById removes only the matching record immutably', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const next = removeSubmissionById(list, 'b');
  assert.deepEqual(next, [{ id: 'a' }, { id: 'c' }]);
  assert.equal(list.length, 3);
});

test('preview zoom helpers clamp and step cleanly within 70%–160%', () => {
  assert.equal(clampPreviewZoom(1), 1);
  assert.equal(clampPreviewZoom(0.4), MIN_PREVIEW_ZOOM);
  assert.equal(clampPreviewZoom(2.5), MAX_PREVIEW_ZOOM);
  assert.equal(stepPreviewZoom(1, PREVIEW_ZOOM_STEP), 1.15);
  assert.equal(stepPreviewZoom(1, -PREVIEW_ZOOM_STEP), 0.85);
  assert.equal(stepPreviewZoom(MIN_PREVIEW_ZOOM, -PREVIEW_ZOOM_STEP), MIN_PREVIEW_ZOOM);
  assert.equal(stepPreviewZoom(MAX_PREVIEW_ZOOM, PREVIEW_ZOOM_STEP), MAX_PREVIEW_ZOOM);
});

function makeSubmission(overrides: Partial<NotaSubmission>): NotaSubmission {
  return {
    id: overrides.id ?? 'sub-1',
    cabang: overrides.cabang ?? 'Bogor',
    quotaCycle: overrides.quotaCycle ?? 1,
    branchSeq: overrides.branchSeq ?? 1,
    ticketNumber: overrides.ticketNumber ?? 'BGR-261127-001',
    nomorNotaManual: overrides.nomorNotaManual ?? 'MENUNGGU PERSETUJUAN ADMIN',
    tanggalNota: overrides.tanggalNota ?? '2026-11-27',
    namaPengaju: overrides.namaPengaju ?? 'Rina',
    namaKacab: overrides.namaKacab ?? 'Budi',
    namaVendor: overrides.namaVendor ?? 'CV Mitra',
    alamatVendor: overrides.alamatVendor ?? 'Jl. Pajajaran',
    noPonselVendor: overrides.noPonselVendor ?? '08123456',
    metodePembayaran: overrides.metodePembayaran ?? 'Tunai',
    items: overrides.items ?? [{ id: 'i1', namaItem: 'Kertas', qty: 1, hargaSatuan: 100000, total: 100000 }],
    grandTotal: overrides.grandTotal ?? 100000,
    status: overrides.status ?? 'Perlu Diperiksa',
    createdAtIso: overrides.createdAtIso ?? '2026-11-27T08:00:00.000Z',
    approvedAtIso: overrides.approvedAtIso ?? null,
    approvedAtText: overrides.approvedAtText ?? null,
    approvedSeq: overrides.approvedSeq ?? null,
    parafPengaju: overrides.parafPengaju ?? null,
    parafKacab: overrides.parafKacab ?? null,
    syncStatus: overrides.syncStatus,
    approvalSyncPending: overrides.approvalSyncPending,
    parafSyncPending: overrides.parafSyncPending,
    lastSyncedAtIso: overrides.lastSyncedAtIso,
  };
}

test('monthly report helpers aggregate branch counts, totals, shares, and empty months accurately', () => {
  assert.equal(formatYearMonthLabel('2026-11'), 'November 2026');
  assert.equal(formatYearMonthLabel('2025-02'), 'Februari 2025');

  const submissions: NotaSubmission[] = [
    makeSubmission({ id: '1', cabang: 'Bogor', tanggalNota: '2026-11-27', grandTotal: 465000, status: 'Perlu Diperiksa' }),
    makeSubmission({ id: '2', cabang: 'Yogya', tanggalNota: '2026-11-27', grandTotal: 350000, status: 'Disetujui' }),
    makeSubmission({ id: '3', cabang: 'Bogor', tanggalNota: '2026-11-10', grandTotal: 185000, status: 'Disetujui' }),
    makeSubmission({ id: '4', cabang: 'Medan', tanggalNota: '2026-10-15', grandTotal: 500000, status: 'Disetujui' }),
  ];

  const years = getAvailableReportYears(submissions, 2026);
  assert.deepEqual(years, ['2026']);

  const novAll = getMonthlyReportSummary(submissions, '2026-11', 'ALL');
  assert.equal(novAll.monthLabel, 'November 2026');
  assert.equal(novAll.totalCount, 3);
  assert.equal(novAll.approvedCount, 2);
  assert.equal(novAll.pendingCount, 1);
  assert.equal(novAll.totalNominal, 1000000);
  assert.equal(novAll.approvedNominal, 535000);
  assert.equal(novAll.pendingNominal, 465000);
  assert.equal(novAll.branchBreakdown.length, 10);
  assert.equal(novAll.branchBreakdown[0].cabang, 'Pare');
  assert.equal(novAll.branchBreakdown[1].cabang, 'Bogor');

  const bogorRow = novAll.branchBreakdown.find((b) => b.cabang === 'Bogor');
  assert.ok(bogorRow);
  assert.equal(bogorRow.totalCount, 2);
  assert.equal(bogorRow.totalNominal, 650000);
  assert.equal(bogorRow.sharePercent, 65);

  const yogyaRow = novAll.branchBreakdown.find((b) => b.cabang === 'Yogya');
  assert.ok(yogyaRow);
  assert.equal(yogyaRow.totalNominal, 350000);
  assert.equal(yogyaRow.sharePercent, 35);

  const novBogor = getMonthlyReportSummary(submissions, '2026-11', 'Bogor');
  assert.equal(novBogor.totalCount, 2);
  assert.equal(novBogor.branchBreakdown.length, 1);
  assert.equal(novBogor.branchBreakdown[0].sharePercent, 100);

  const emptyMonth = getMonthlyReportSummary(submissions, '2026-01', 'ALL');
  assert.equal(emptyMonth.totalCount, 0);
  assert.equal(emptyMonth.totalNominal, 0);
  assert.equal(emptyMonth.branchBreakdown.every((b) => b.sharePercent === 0), true);

  const csv = buildMonthlyReportCsv(novAll);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.equal(csv.includes('November 2026'), true);
  assert.equal(csv.includes('Bogor,BGR,2,1,1,185000,465000,650000,65.0%'), true);
  assert.equal(csv.includes('TOTAL,-,3,1,2,535000,465000,1000000,100.0%'), true);
});

test('background sync helpers identify local-only and pending-approval submissions while ignoring seeds', () => {
  assert.equal(isAppsScriptUrlConfigured('TEMPEL_URL_EXEC_ANDA_DISINI'), false);
  assert.equal(isAppsScriptUrlConfigured(''), false);
  assert.equal(isAppsScriptUrlConfigured('https://script.google.com/macros/s/abc/exec'), true);

  const seed = makeSubmission({ id: 'seed-bgr-1', syncStatus: 'seed' });
  const legacySeed = makeSubmission({ id: 'seed-ygy-1' });
  const localOnly = makeSubmission({ id: 'nota-1', syncStatus: 'local_only' });
  const legacyUser = makeSubmission({ id: 'nota-2' });
  const syncedPendingApproval = makeSubmission({
    id: 'nota-3',
    syncStatus: 'synced',
    status: 'Disetujui',
    approvalSyncPending: true,
  });
  const fullySynced = makeSubmission({
    id: 'nota-4',
    syncStatus: 'synced',
    status: 'Disetujui',
    approvalSyncPending: false,
  });

  assert.equal(isSubmissionLocalOnly(seed), false);
  assert.equal(isSubmissionLocalOnly(legacySeed), false);
  assert.equal(isSubmissionLocalOnly(localOnly), true);
  assert.equal(isSubmissionLocalOnly(legacyUser), true);
  assert.equal(isSubmissionLocalOnly(syncedPendingApproval), false);

  const queue = getPendingSyncSubmissions([
    seed,
    legacySeed,
    localOnly,
    legacyUser,
    syncedPendingApproval,
    fullySynced,
  ]);
  assert.deepEqual(
    queue.map((q) => ({ id: q.submission.id, syncType: q.syncType })),
    [
      { id: 'nota-1', syncType: 'submit_nota' },
      { id: 'nota-2', syncType: 'submit_nota' },
      { id: 'nota-3', syncType: 'approve_nota' },
    ]
  );

  const updated = markSubmissionSyncedInList(
    [localOnly, syncedPendingApproval],
    'nota-1',
    '2026-11-30T05:00:00.000Z'
  );
  assert.equal(updated[0].syncStatus, 'synced');
  assert.equal(updated[0].approvalSyncPending, false);
  assert.equal(updated[0].parafSyncPending, false);
  assert.equal(updated[0].lastSyncedAtIso, '2026-11-30T05:00:00.000Z');
  assert.equal(updated[1].approvalSyncPending, true);

  const pendingParaf = makeSubmission({
    id: 'nota-5',
    syncStatus: 'synced',
    parafSyncPending: true,
    parafPengaju: 'data:image/png;base64,AAA',
  });
  const parafQueue = getPendingSyncSubmissions([pendingParaf]);
  assert.deepEqual(
    parafQueue.map((q) => ({ id: q.submission.id, syncType: q.syncType })),
    [{ id: 'nota-5', syncType: 'upload_paraf' }]
  );
});

test('remote submission extraction, normalization, and merge preserve deleted tickets and pending local updates', () => {
  const rows = extractRemoteRows({
    status: 'success',
    data: [
      {
        ticketNumber: 'BGR-261130-002',
        cabang: 'Bogor',
        status: 'Disetujui',
        nomorNotaManual: 'KILC/BOGOR/NotMan/2026/NOV/001',
        approvedAtText: '30/11/2026, 10:00:00 WIB',
        items: JSON.stringify([{ id: 'i1', namaItem: 'Spidol', qty: 2, hargaSatuan: 15000, total: 30000 }]),
        namaPengaju: 'Ani',
        namaKacab: 'Budi',
        namaVendor: 'Toko Alat',
      },
      {
        ticketNumber: 'MDN-261130-001',
        cabang: 'Medan',
        status: 'Perlu Diperiksa',
        grandTotal: 120000,
      },
    ],
  });
  assert.equal(rows.length, 2);

  const norm = normalizeRemoteSubmission(rows[0]);
  assert.ok(norm);
  assert.equal(norm.grandTotal, 30000);
  assert.equal(norm.items[0].namaItem, 'Spidol');
  assert.equal(norm.status, 'Disetujui');

  const localExisting = makeSubmission({
    id: 'local-1',
    ticketNumber: 'BGR-261130-002',
    cabang: 'Bogor',
    status: 'Perlu Diperiksa',
    parafPengaju: 'data:image/png;base64,LOCALPARAF',
    parafSyncPending: true,
    syncStatus: 'synced',
  });

  const merged = mergeRemoteAndLocalSubmissions([localExisting], rows, ['MDN-261130-001']);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].status, 'Disetujui');
  assert.equal(merged[0].nomorNotaManual, 'KILC/BOGOR/NotMan/2026/NOV/001');
  assert.equal(merged[0].parafPengaju, 'data:image/png;base64,LOCALPARAF');
  assert.equal(merged[0].parafSyncPending, true);
});

test('isValidImageSource and buildSheetsSafeSubmission guard against broken images and >50k cell overflow', () => {
  assert.equal(isValidImageSource('data:image/png;base64,AAA'), true);
  assert.equal(isValidImageSource('/assets/aistudio/logo_notman-removebg-preview_018c3618.png'), true);
  assert.equal(isValidImageSource('https://example.com/a.png'), true);
  assert.equal(isValidImageSource(''), false);
  assert.equal(isValidImageSource('undefined'), false);
  assert.equal(isValidImageSource('Belum ada paraf'), false);

  const hugeBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(50000);
  const sub = makeSubmission({
    id: 'big-1',
    parafPengaju: hugeBase64,
    parafKacab: 'data:image/png;base64,SMALL',
    items: [
      {
        id: 'i1',
        namaItem: 'Spanduk',
        qty: 1,
        hargaSatuan: 100000,
        total: 100000,
        buktiNama: 'spanduk.jpg',
        buktiType: 'image/jpeg',
        buktiBase64: hugeBase64,
      },
    ],
  });
  const safe = buildSheetsSafeSubmission(sub, 45000);
  assert.equal(safe.parafPengaju, null);
  assert.equal(safe.parafKacab, 'data:image/png;base64,SMALL');
  assert.equal(safe.items[0].buktiNama, 'spanduk.jpg');
  assert.equal(safe.items[0].buktiBase64, '');
  assert.equal(sub.items[0].buktiBase64, hugeBase64);
});

test('computeReceiptPageDimensionsMm computes exact 80mm receipt width and dynamic height', () => {
  const normal = computeReceiptPageDimensionsMm(520);
  assert.equal(normal.pageWidthMm, 80);
  assert.equal(normal.marginMm, 2);
  assert.equal(normal.contentWidthMm, 76);
  // 520px * 25.4 / 96 = 137.58mm + 4mm margins + 6mm buffer = 148mm
  assert.equal(normal.pageHeightMm, 148);

  const tiny = computeReceiptPageDimensionsMm(100);
  assert.equal(tiny.pageHeightMm, 110);

  const invalid = computeReceiptPageDimensionsMm(NaN);
  assert.equal(invalid.pageWidthMm, 80);
  assert.ok(invalid.pageHeightMm >= 110);
});

test('resolveProofImageSrc converts Google Drive links to direct thumbnail URLs', () => {
  assert.equal(
    resolveProofImageSrc('https://drive.google.com/file/d/1AbCdEfG_123/view?usp=sharing'),
    'https://drive.google.com/thumbnail?id=1AbCdEfG_123&sz=w1600'
  );
  assert.equal(
    resolveProofImageSrc('https://drive.google.com/uc?export=view&id=9XyZ_77'),
    'https://drive.google.com/thumbnail?id=9XyZ_77&sz=w1600'
  );
  assert.equal(
    resolveProofImageSrc('data:image/jpeg;base64,ABC'),
    'data:image/jpeg;base64,ABC'
  );
});

test('mergeRemoteAndLocalSubmissions preserves local item buktiBase64 when remote strips it', () => {
  const localSub = makeSubmission({
    id: 'local-proof-1',
    ticketNumber: 'YGY-261207-002',
    cabang: 'Yogya',
    syncStatus: 'synced',
    items: [
      {
        id: 'item-1',
        namaItem: 'Sampah bulanan Desember',
        qty: 1,
        hargaSatuan: 50000,
        total: 50000,
        buktiNama: 'struk.jpg',
        buktiType: 'image/jpeg',
        buktiBase64: 'data:image/jpeg;base64,LOCAL_PROOF_DATA',
      },
    ],
  });

  const remoteRows = [
    {
      id: 'local-proof-1',
      ticketNumber: 'YGY-261207-002',
      cabang: 'Yogya',
      status: 'Disetujui',
      nomorNotaManual: 'KILC/YOGYA/NotMan/2026/DES/001',
      items: JSON.stringify([
        {
          id: 'item-1',
          namaItem: 'Sampah bulanan Desember',
          qty: 1,
          hargaSatuan: 50000,
          total: 50000,
          buktiNama: 'struk.jpg',
          buktiType: 'image/jpeg',
          buktiBase64: '',
        },
      ]),
    },
  ];

  const merged = mergeRemoteAndLocalSubmissions([localSub], remoteRows, []);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].status, 'Disetujui');
  assert.equal(merged[0].items[0].buktiBase64, 'data:image/jpeg;base64,LOCAL_PROOF_DATA');
});

test('buildSheetsSafeSubmission keeps smaller item proofs when dropping oversized item', () => {
  const sub = makeSubmission({
    items: [
      {
        id: 'small-1',
        namaItem: 'Item Kecil',
        qty: 1,
        hargaSatuan: 10000,
        total: 10000,
        buktiNama: 'kecil.jpg',
        buktiType: 'image/jpeg',
        buktiBase64: 'data:image/jpeg;base64,SMALL',
      },
      {
        id: 'big-2',
        namaItem: 'Item Besar',
        qty: 1,
        hargaSatuan: 20000,
        total: 20000,
        buktiNama: 'besar.jpg',
        buktiType: 'image/jpeg',
        buktiBase64: 'data:image/jpeg;base64,' + 'B'.repeat(46000),
      },
    ],
  });

  const safe = buildSheetsSafeSubmission(sub, 45000);
  assert.equal(safe.items[0].buktiBase64, 'data:image/jpeg;base64,SMALL');
  assert.equal(safe.items[1].buktiBase64, '');
});

test('Pare branch has Atasan Langsung label and no maximum submission quota limit', () => {
  assert.equal(getApproverRoleLabel('Pare'), 'Atasan Langsung');
  assert.equal(getApproverRoleLabel('Bogor'), 'Kacab');
  assert.equal(hasBranchQuotaLimit('Pare'), false);
  assert.equal(hasBranchQuotaLimit('Bogor'), true);

  assert.equal(isBranchQuotaLocked(25, 'Pare'), false);
  assert.deepEqual(getBranchLockState(25, false, 'Pare'), { isLocked: false, reason: 'none' });
  assert.deepEqual(getBranchLockState(25, true, 'Pare'), { isLocked: true, reason: 'manual' });
  assert.deepEqual(applyBranchLockToggle(1, 25, true, 'Pare'), {
    nextCycle: 1,
    nextManualLocked: false,
  });

  const pareTicket = generateTicketNumber('Pare', new Date(2026, 11, 10, 9, 0, 0), []);
  assert.equal(pareTicket.ticketNumber, 'PAR-261210-001');
  const pareNota = generateManualNotaNumber('Pare', new Date(2026, 11, 10, 9, 0, 0), []);
  assert.equal(pareNota.nomorNotaManual, 'KILC/PARE/NotMan/2026/DES/001');
});

test('generateTicketNumber skips highest sequence from ticketNumber even if branchSeq is stale', () => {
  const date = new Date(2026, 11, 7, 10, 0, 0);
  const existing = [
    { branchSeq: 1, cabang: 'Bogor' as const, ticketNumber: 'BGR-261207-001' },
    { branchSeq: 1, cabang: 'Bogor' as const, ticketNumber: 'BGR-261207-002' },
    { branchSeq: 3, cabang: 'Bogor' as const, ticketNumber: 'BGR-261207-003' },
  ];
  const next = generateTicketNumber('Bogor', date, existing);
  assert.equal(next.branchSeq, 4);
  assert.equal(next.ticketNumber, 'BGR-261207-004');
});

test('mergeRemoteAndLocalSubmissions preserves both submissions and isolates proofs when ticketNumber collides across different pengaju', () => {
  const remoteRows = [
    {
      id: 'nota-bogor-002-haekal',
      ticketNumber: 'BGR-261207-002',
      cabang: 'Bogor',
      branchSeq: 2,
      namaPengaju: 'Haekal',
      namaKacab: 'Kholifatu',
      status: 'Perlu Diperiksa',
      items: JSON.stringify([
        {
          id: 'item-h1',
          namaItem: 'Paket Mentai',
          qty: 2,
          hargaSatuan: 11000,
          total: 22000,
          buktiNama: 'haekal.jpg',
          buktiUrl: 'https://drive.google.com/file/d/HAEKAL_FILE/view',
        },
      ]),
    },
    {
      id: 'nota-bogor-002-dina',
      ticketNumber: 'BGR-261207-002',
      cabang: 'Bogor',
      branchSeq: 2,
      namaPengaju: 'Dina',
      namaKacab: 'Kholifatu',
      status: 'Disetujui',
      nomorNotaManual: 'KILC/BOGOR/NotMan/2026/DES/002',
      items: JSON.stringify([
        {
          id: 'item-d1',
          namaItem: 'Bensin Operasional',
          qty: 1,
          hargaSatuan: 50000,
          total: 50000,
          buktiNama: 'dina.jpg',
          buktiUrl: 'https://drive.google.com/file/d/DINA_FILE/view',
        },
      ]),
    },
  ];

  // Even when a local pending submission shares BGR-261207-003 with another remote pengaju, both survive without proof bleeding
  const localPending = makeSubmission({
    id: 'nota-bogor-003-local',
    ticketNumber: 'BGR-261207-003',
    cabang: 'Bogor',
    branchSeq: 3,
    namaPengaju: 'Rina Lokal',
    syncStatus: 'local_only',
    items: [
      {
        id: 'item-r1',
        namaItem: 'Fotokopi',
        qty: 1,
        hargaSatuan: 15000,
        total: 15000,
        buktiNama: 'rina.jpg',
        buktiType: 'image/jpeg',
        buktiBase64: 'data:image/jpeg;base64,RINA_LOCAL_PROOF',
      },
    ],
  });

  const remoteDuplicate003WithoutId = {
    ticketNumber: 'BGR-261207-003',
    cabang: 'Bogor',
    branchSeq: 3,
    namaPengaju: 'Siti Sheet',
    status: 'Perlu Diperiksa',
    items: JSON.stringify([
      {
        id: 'item-s1',
        namaItem: 'Air Galon',
        qty: 2,
        hargaSatuan: 20000,
        total: 40000,
        buktiNama: 'siti.jpg',
        buktiUrl: 'https://drive.google.com/file/d/SITI_FILE/view',
      },
    ]),
  };

  const merged = mergeRemoteAndLocalSubmissions(
    [localPending],
    [...remoteRows, remoteDuplicate003WithoutId],
    [],
    []
  );

  assert.equal(merged.length, 4);

  const haekal = merged.find((s) => s.namaPengaju === 'Haekal');
  const dina = merged.find((s) => s.namaPengaju === 'Dina');
  const rina = merged.find((s) => s.namaPengaju === 'Rina Lokal');
  const siti = merged.find((s) => s.namaPengaju === 'Siti Sheet');

  assert.ok(haekal && dina && rina && siti);
  assert.equal(haekal.items[0].buktiUrl, 'https://drive.google.com/file/d/HAEKAL_FILE/view');
  assert.equal(dina.items[0].buktiUrl, 'https://drive.google.com/file/d/DINA_FILE/view');
  assert.equal(rina.items[0].buktiBase64, 'data:image/jpeg;base64,RINA_LOCAL_PROOF');
  assert.equal(siti.items[0].buktiUrl, 'https://drive.google.com/file/d/SITI_FILE/view');

  // Deleting only Haekal by id preserves Dina even though both share BGR-261207-002
  const afterDeleteHaekal = mergeRemoteAndLocalSubmissions(
    [],
    remoteRows,
    [],
    ['nota-bogor-002-haekal']
  );
  assert.equal(afterDeleteHaekal.length, 1);
  assert.equal(afterDeleteHaekal[0].namaPengaju, 'Dina');
});

test('markSubmissionSyncedInList updates reassigned ticketNumber and Drive proof URLs by submission id', () => {
  const sub = makeSubmission({
    id: 'nota-race-1',
    ticketNumber: 'BGR-261217-002',
    branchSeq: 2,
    syncStatus: 'local_only',
    items: [
      {
        id: 'item-1',
        namaItem: 'Spidol',
        qty: 1,
        hargaSatuan: 12000,
        total: 12000,
        buktiNama: 'spidol.jpg',
        buktiType: 'image/jpeg',
        buktiBase64: 'data:image/jpeg;base64,SPIDOL',
      },
    ],
  });

  const updated = markSubmissionSyncedInList([sub], 'nota-race-1', '2026-12-17T08:00:00.000Z', {
    ticketNumber: 'BGR-261217-003',
    branchSeq: 3,
    items: [{ id: 'item-1', buktiUrl: 'https://drive.google.com/file/d/SPIDOL_DRIVE/view' }],
  });

  assert.equal(updated[0].ticketNumber, 'BGR-261217-003');
  assert.equal(updated[0].branchSeq, 3);
  assert.equal(updated[0].syncStatus, 'synced');
  assert.equal(updated[0].items[0].buktiUrl, 'https://drive.google.com/file/d/SPIDOL_DRIVE/view');
});





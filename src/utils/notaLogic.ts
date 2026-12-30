export const BRANCHES = [
  'Pare',
  'Bogor',
  'Bandung',
  'Jogja',
  'Lampung',
  'Serang',
  'Medan',
  'Makassar',
  'Surabaya',
  'Semarang',
  'Bekasi',
] as const;

export type BranchName = (typeof BRANCHES)[number];

export const BRANCH_CODES: Record<BranchName, string> = {
  Pare: 'PARE',
  Bogor: 'BGR',
  Bandung: 'BDG',
  Jogja: 'DIY',
  Lampung: 'LPG',
  Serang: 'SRG',
  Medan: 'MDN',
  Makassar: 'MKS',
  Surabaya: 'SBY',
  Semarang: 'SMG',
  Bekasi: 'BKS',
};

export const BRANCH_LEGACY_CODES: Partial<Record<BranchName, readonly string[]>> = {
  Pare: ['PAR'],
  Jogja: ['YGY'],
};

const BRANCH_ALIAS_MAP: Record<string, BranchName> = {
  pare: 'Pare',
  par: 'Pare',
  bogor: 'Bogor',
  bgr: 'Bogor',
  bandung: 'Bandung',
  bdg: 'Bandung',
  jogja: 'Jogja',
  yogya: 'Jogja',
  yogyakarta: 'Jogja',
  diy: 'Jogja',
  ygy: 'Jogja',
  lampung: 'Lampung',
  lpg: 'Lampung',
  serang: 'Serang',
  srg: 'Serang',
  medan: 'Medan',
  mdn: 'Medan',
  makassar: 'Makassar',
  mks: 'Makassar',
  surabaya: 'Surabaya',
  sby: 'Surabaya',
  semarang: 'Semarang',
  smg: 'Semarang',
  bekasi: 'Bekasi',
  bks: 'Bekasi',
};

export function resolveBranchName(raw: string | null | undefined): BranchName | null {
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return null;
  if (BRANCH_ALIAS_MAP[key]) return BRANCH_ALIAS_MAP[key];
  const direct = BRANCHES.find((b) => b.toLowerCase() === key);
  return direct || null;
}

export function getBranchSheetAliases(cabang: string | null | undefined): string[] {
  const resolved = resolveBranchName(cabang);
  if (!resolved) {
    const trimmed = String(cabang || '').trim();
    return trimmed ? [trimmed] : [];
  }
  if (resolved === 'Jogja') return ['Jogja', 'Yogya'];
  return [resolved];
}

export const MONTH_ABBR_ID = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MEI',
  'JUN',
  'JUL',
  'AGU',
  'SEP',
  'OKT',
  'NOV',
  'DES',
] as const;

export const MAX_BRANCH_QUOTA = 10;
export const WHATSAPP_TARGET_NUMBER = '6285117497240';

export interface NotaItem {
  id: string;
  namaItem: string;
  qty: number;
  hargaSatuan: number;
  total: number;
  buktiNama?: string;
  buktiType?: string;
  buktiBase64?: string;
  buktiUrl?: string;
}

export const MAX_PUBLIC_EDITS = 1;

export interface DeletedSubmissionRecord {
  id: string;
  ticketNumber: string;
  cabang: string;
  namaPengaju?: string;
  deletedAtIso: string;
  deletedAtText: string;
  reason?: string;
}

export interface NotaSubmission {
  id: string;
  cabang: BranchName;
  quotaCycle: number;
  branchSeq: number;
  ticketNumber: string;
  nomorNotaManual: string;
  tanggalNota: string;
  namaPengaju: string;
  namaKacab: string;
  namaVendor: string;
  alamatVendor: string;
  noPonselVendor: string;
  metodePembayaran: 'Tunai' | 'Transfer' | 'QRIS';
  items: NotaItem[];
  grandTotal: number;
  status: 'Perlu Diperiksa' | 'Disetujui';
  createdAtIso: string;
  approvedAtIso: string | null;
  approvedAtText: string | null;
  approvedSeq: number | null;
  parafPengaju: string | null;
  parafKacab: string | null;
  syncStatus?: 'synced' | 'local_only' | 'seed';
  approvalSyncPending?: boolean;
  parafSyncPending?: boolean;
  editSyncPending?: boolean;
  publicEditCount?: number;
  adminEditCount?: number;
  lastEditedAtIso?: string | null;
  lastEditedAtText?: string | null;
  lastEditedBy?: 'public' | 'admin' | null;
  lastSyncedAtIso?: string | null;
  sheetName?: string;
}

export interface PublicEditState {
  allowed: boolean;
  used: number;
  remaining: number;
  maxEdits: number;
  lockedByVerification: boolean;
  lockReason: 'none' | 'verified' | 'limit';
}

export function isSubmissionVerified(
  sub:
    | Partial<Pick<NotaSubmission, 'status' | 'approvedAtIso' | 'approvedAtText' | 'nomorNotaManual'>>
    | Record<string, unknown>
    | null
    | undefined
): boolean {
  if (!sub || typeof sub !== 'object') return false;
  const statusRaw = String((sub as Record<string, unknown>).status ?? '')
    .trim()
    .toLowerCase();
  if (
    statusRaw &&
    !/\b(belum|menunggu|perlu|pending|draft|ditolak)\b/.test(statusRaw) &&
    (statusRaw === 'disetujui' ||
      statusRaw === 'diverifikasi' ||
      statusRaw === 'terverifikasi' ||
      statusRaw === 'verified' ||
      statusRaw === 'approved' ||
      statusRaw.includes('disetujui') ||
      statusRaw.includes('diverifikasi') ||
      statusRaw.includes('terverifikasi'))
  ) {
    return true;
  }
  const approvedAtIso = String((sub as Record<string, unknown>).approvedAtIso ?? '').trim();
  if (approvedAtIso && approvedAtIso !== '-' && approvedAtIso.toLowerCase() !== 'null') {
    return true;
  }
  const approvedAtText = String((sub as Record<string, unknown>).approvedAtText ?? '').trim();
  if (approvedAtText && approvedAtText !== '-' && approvedAtText.toLowerCase() !== 'null') {
    return true;
  }
  const nomorNota = String((sub as Record<string, unknown>).nomorNotaManual ?? '').trim();
  if (
    nomorNota &&
    !/menunggu\s+persetujuan/i.test(nomorNota) &&
    nomorNota !== '-' &&
    /^KILC\//i.test(nomorNota)
  ) {
    return true;
  }
  return false;
}

export function getPublicEditState(
  sub:
    | (Pick<NotaSubmission, 'publicEditCount'> &
        Partial<Pick<NotaSubmission, 'status' | 'approvedAtIso' | 'approvedAtText' | 'nomorNotaManual'>>)
    | null
    | undefined,
  persistedCount?: number
): PublicEditState {
  const fromSub = Math.max(0, Math.floor(Number(sub?.publicEditCount) || 0));
  const fromStore = Math.max(0, Math.floor(Number(persistedCount) || 0));
  const used = Math.max(fromSub, fromStore);
  const remaining = Math.max(0, MAX_PUBLIC_EDITS - used);
  const lockedByVerification = isSubmissionVerified(sub);
  const lockReason: PublicEditState['lockReason'] = lockedByVerification
    ? 'verified'
    : remaining <= 0
      ? 'limit'
      : 'none';
  return {
    allowed: !lockedByVerification && remaining > 0,
    used,
    remaining,
    maxEdits: MAX_PUBLIC_EDITS,
    lockedByVerification,
    lockReason,
  };
}

export function normalizeIndonesianPhone(raw: string | number | null | undefined): string {
  const trimmed = String(raw ?? '')
    .trim()
    .replace(/^'+/, '');
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0062')) return '+62' + digits.slice(4);
  if (digits.startsWith('62')) return '+62' + digits.slice(2);
  if (digits.startsWith('0')) return '+62' + digits.slice(1);
  if (!hasPlus && digits.startsWith('8')) return '+62' + digits;
  if (hasPlus) return '+' + digits;
  return digits;
}

export interface SubmissionEditPatch {
  tanggalNota?: string;
  namaPengaju?: string;
  namaKacab?: string;
  namaVendor?: string;
  alamatVendor?: string;
  noPonselVendor?: string;
  metodePembayaran?: 'Tunai' | 'Transfer' | 'QRIS';
  items?: NotaItem[];
}

export function applySubmissionEdit(
  sub: NotaSubmission,
  patch: SubmissionEditPatch,
  editorRole: 'public' | 'admin',
  nowIso: string,
  nowText: string,
  persistedPublicCount?: number
): { ok: true; submission: NotaSubmission } | { ok: false; error: string } {
  const currentPublicState = getPublicEditState(sub, persistedPublicCount);
  if (currentPublicState.lockedByVerification) {
    return {
      ok: false,
      error:
        'Nota sudah diverifikasi oleh Finance sehingga tidak dapat diedit.',
    };
  }
  if (editorRole === 'public' && !currentPublicState.allowed) {
    return {
      ok: false,
      error:
        'Batas edit pengaju (1x) sudah digunakan. Hubungi Administrator untuk perubahan lanjutan.',
    };
  }

  const nextMetode: NotaSubmission['metodePembayaran'] =
    patch.metodePembayaran === 'Transfer' ||
    patch.metodePembayaran === 'QRIS' ||
    patch.metodePembayaran === 'Tunai'
      ? patch.metodePembayaran
      : sub.metodePembayaran;

  const sourceItems = Array.isArray(patch.items) && patch.items.length > 0 ? patch.items : sub.items;
  const normalizedItems: NotaItem[] = sourceItems.map((it, idx) => {
    const qty = Math.max(1, Math.floor(Number(it.qty) || 0));
    const hargaSatuan = Math.max(0, Math.floor(Number(it.hargaSatuan) || 0));
    return {
      id: String(it.id || `item-edit-${idx + 1}`),
      namaItem: String(it.namaItem || '').trim(),
      qty,
      hargaSatuan,
      total: qty * hargaSatuan,
      buktiNama: it.buktiNama || '',
      buktiType: it.buktiType || '',
      buktiBase64: it.buktiBase64 || '',
      buktiUrl: it.buktiUrl || '',
    };
  });

  const grandTotal = normalizedItems.reduce((sum, it) => sum + it.total, 0);
  const prevAdminEdits = Math.max(0, Math.floor(Number(sub.adminEditCount) || 0));

  return {
    ok: true,
    submission: {
      ...sub,
      tanggalNota:
        patch.tanggalNota !== undefined ? String(patch.tanggalNota).trim() : sub.tanggalNota,
      namaPengaju:
        patch.namaPengaju !== undefined ? String(patch.namaPengaju).trim() : sub.namaPengaju,
      namaKacab: patch.namaKacab !== undefined ? String(patch.namaKacab).trim() : sub.namaKacab,
      namaVendor:
        patch.namaVendor !== undefined ? String(patch.namaVendor).trim() : sub.namaVendor,
      alamatVendor:
        patch.alamatVendor !== undefined ? String(patch.alamatVendor).trim() : sub.alamatVendor,
      noPonselVendor:
        patch.noPonselVendor !== undefined
          ? normalizeIndonesianPhone(patch.noPonselVendor)
          : normalizeIndonesianPhone(sub.noPonselVendor),
      metodePembayaran: nextMetode,
      items: normalizedItems,
      grandTotal,
      publicEditCount:
        editorRole === 'public' ? currentPublicState.used + 1 : currentPublicState.used,
      adminEditCount: editorRole === 'admin' ? prevAdminEdits + 1 : prevAdminEdits,
      lastEditedAtIso: nowIso,
      lastEditedAtText: nowText,
      lastEditedBy: editorRole,
      editSyncPending: true,
    },
  };
}

export function findDeletedRecordsByTicket(
  deletedRecords: DeletedSubmissionRecord[],
  ticketNumber: string
): DeletedSubmissionRecord[] {
  const target = String(ticketNumber || '').trim().toUpperCase();
  if (!target || !Array.isArray(deletedRecords)) return [];
  return deletedRecords.filter(
    (rec) => String(rec?.ticketNumber || '').trim().toUpperCase() === target
  );
}

export function restoreTicketsFromDeletedLists(
  ticketsToRestore: string[],
  deletedTickets: string[],
  deletedIds: string[],
  deletedRecords: DeletedSubmissionRecord[],
  extraIdsToRestore: string[] = []
): {
  deletedTickets: string[];
  deletedIds: string[];
  deletedRecords: DeletedSubmissionRecord[];
  restoredCount: number;
} {
  const targetSet = new Set(
    (ticketsToRestore || []).map((t) => String(t || '').trim().toUpperCase()).filter(Boolean)
  );
  const removedIds = new Set<string>(
    (extraIdsToRestore || []).map((id) => String(id || '').trim()).filter(Boolean)
  );
  if (targetSet.size === 0 && removedIds.size === 0) {
    return { deletedTickets, deletedIds, deletedRecords, restoredCount: 0 };
  }

  const nextRecords = (deletedRecords || []).filter((rec) => {
    const t = String(rec?.ticketNumber || '').trim().toUpperCase();
    const recId = rec?.id ? String(rec.id).trim() : '';
    if (targetSet.has(t) || (recId && removedIds.has(recId))) {
      if (recId) removedIds.add(recId);
      return false;
    }
    return true;
  });

  const nextTickets = (deletedTickets || []).filter(
    (t) => !targetSet.has(String(t || '').trim().toUpperCase())
  );

  const nextIds = (deletedIds || []).filter((id) => {
    const raw = String(id || '').trim();
    if (removedIds.has(raw)) return false;
    const upper = raw.toUpperCase();
    for (const target of targetSet) {
      if (upper.includes(target)) return false;
    }
    return true;
  });

  const restoredCount =
    (deletedTickets.length - nextTickets.length) +
    (deletedIds.length - nextIds.length) +
    (deletedRecords.length - nextRecords.length);

  return {
    deletedTickets: nextTickets,
    deletedIds: nextIds,
    deletedRecords: nextRecords,
    restoredCount,
  };
}

export function pad3(num: number): string {
  return String(Math.max(0, Math.floor(num))).padStart(3, '0');
}

export function pad2(num: number): string {
  return String(Math.max(0, Math.floor(num))).padStart(2, '0');
}

export function formatThousands(value: number | string): string {
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function parseRupiahDigits(value: string | number): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  }
  const digits = String(value).replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return 'Rp ' + safe.toLocaleString('id-ID');
}

export function formatNumericId(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return safe.toLocaleString('id-ID');
}

export function formatYYMMDD(date: Date): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = pad2(date.getMonth() + 1);
  const dd = pad2(date.getDate());
  return `${yy}${mm}${dd}`;
}

export function generateTicketNumber(
  cabang: BranchName,
  date: Date,
  existingBranchSubmissions: Array<
    Pick<NotaSubmission, 'branchSeq'> &
      Partial<Pick<NotaSubmission, 'cabang' | 'ticketNumber'>>
  >
): { ticketNumber: string; branchSeq: number } {
  const code = BRANCH_CODES[cabang];
  const matchCodes = [code, ...(BRANCH_LEGACY_CODES[cabang] || [])];
  const codePattern = new RegExp(`^(?:${matchCodes.join('|')})-\\d{6}-(\\d+)$`);
  const datePart = formatYYMMDD(date);
  const relevant = existingBranchSubmissions.filter(
    (item) => !item.cabang || resolveBranchName(item.cabang) === cabang
  );
  const usedTickets = new Set<string>();
  let maxSeq = 0;

  for (const item of relevant) {
    const seqVal = Number(item.branchSeq) || 0;
    if (seqVal > maxSeq) maxSeq = seqVal;
    const ticket = String(item.ticketNumber || '').trim().toUpperCase();
    if (ticket) {
      usedTickets.add(ticket);
      const match = codePattern.exec(ticket);
      if (match) {
        const parsedSeq = parseInt(match[1], 10);
        if (Number.isFinite(parsedSeq) && parsedSeq > maxSeq) {
          maxSeq = parsedSeq;
        }
      }
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = `${code}-${datePart}-${pad3(nextSeq)}`;
  while (usedTickets.has(candidate)) {
    nextSeq += 1;
    candidate = `${code}-${datePart}-${pad3(nextSeq)}`;
  }

  return {
    ticketNumber: candidate,
    branchSeq: nextSeq,
  };
}

export function generateManualNotaNumber(
  cabang: BranchName,
  approvalDate: Date,
  existingApprovedBranchSubmissions: Pick<NotaSubmission, 'approvedSeq'>[]
): { nomorNotaManual: string; approvedSeq: number } {
  const branchUpper = cabang.toUpperCase();
  const year = approvalDate.getFullYear();
  const monthAbbr = MONTH_ABBR_ID[approvalDate.getMonth()];
  const maxSeq = existingApprovedBranchSubmissions.reduce(
    (max, item) => ((item.approvedSeq ?? 0) > max ? (item.approvedSeq ?? 0) : max),
    0
  );
  const nextSeq = maxSeq + 1;
  return {
    nomorNotaManual: `KILC/${branchUpper}/NotMan/${year}/${monthAbbr}/${pad3(nextSeq)}`,
    approvedSeq: nextSeq,
  };
}

export function formatApprovalTimestampWIB(date: Date): string {
  const dd = pad2(date.getDate());
  const mm = pad2(date.getMonth() + 1);
  const yyyy = date.getFullYear();
  const hh = pad2(date.getHours());
  const min = pad2(date.getMinutes());
  const ss = pad2(date.getSeconds());
  return `${dd}/${mm}/${yyyy}, ${hh}:${min}:${ss} WIB`;
}

export function buildWhatsAppMessage(params: {
  namaPengaju: string;
  ticketNumber: string;
  cabang: string;
}): string {
  return [
    'Halo Admin Finance, berikut pengajuan Nota Manual Cabang baru:',
    `- Nama Pengaju: ${params.namaPengaju}`,
    `- Nomor Tiket: ${params.ticketNumber}`,
    `- Cabang: ${params.cabang}`,
  ].join('\n');
}

export function buildWhatsAppNotificationUrl(params: {
  namaPengaju: string;
  ticketNumber: string;
  cabang: string;
}): string {
  const text = buildWhatsAppMessage(params);
  return `https://wa.me/${WHATSAPP_TARGET_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function getCurrentYearMonth(referenceDate: Date = new Date()): string {
  const yyyy = referenceDate.getFullYear();
  const mm = pad2(referenceDate.getMonth() + 1);
  return `${yyyy}-${mm}`;
}

export function getSubmissionQuotaYearMonth(
  sub: Partial<Pick<NotaSubmission, 'approvedAtIso' | 'tanggalNota' | 'createdAtIso'>>
): string {
  const iso = String(sub.approvedAtIso || '').trim();
  if (/^\d{4}-\d{2}/.test(iso)) return iso.slice(0, 7);
  const notaDate = String(sub.tanggalNota || '').trim();
  if (/^\d{4}-\d{2}/.test(notaDate)) return notaDate.slice(0, 7);
  const created = String(sub.createdAtIso || '').trim();
  if (/^\d{4}-\d{2}/.test(created)) return created.slice(0, 7);
  return '';
}

export function getActiveQuotaCount(
  submissions: Array<
    Pick<NotaSubmission, 'cabang' | 'quotaCycle'> &
      Partial<Pick<NotaSubmission, 'status' | 'approvedAtIso' | 'tanggalNota' | 'createdAtIso'>>
  >,
  cabang: BranchName,
  currentCycle: number,
  targetYearMonth?: string
): number {
  const ym = targetYearMonth || getCurrentYearMonth();
  return submissions.filter(
    (s) =>
      s.cabang === cabang &&
      s.quotaCycle === currentCycle &&
      s.status === 'Disetujui' &&
      getSubmissionQuotaYearMonth(s) === ym
  ).length;
}

export function getSubmissionIncomingYearMonth(
  sub: Partial<Pick<NotaSubmission, 'createdAtIso' | 'tanggalNota' | 'approvedAtIso'>>
): string {
  const created = String(sub.createdAtIso || '').trim();
  if (/^\d{4}-\d{2}/.test(created)) return created.slice(0, 7);
  const notaDate = String(sub.tanggalNota || '').trim();
  if (/^\d{4}-\d{2}/.test(notaDate)) return notaDate.slice(0, 7);
  const approved = String(sub.approvedAtIso || '').trim();
  if (/^\d{4}-\d{2}/.test(approved)) return approved.slice(0, 7);
  return '';
}

export function getBranchIncomingCount(
  submissions: Array<
    Pick<NotaSubmission, 'cabang'> &
      Partial<Pick<NotaSubmission, 'createdAtIso' | 'tanggalNota' | 'approvedAtIso'>>
  >,
  cabang: BranchName,
  targetYearMonth?: string
): number {
  const ym = targetYearMonth || getCurrentYearMonth();
  return submissions.filter(
    (s) => s.cabang === cabang && getSubmissionIncomingYearMonth(s) === ym
  ).length;
}

export function getBranchMonthlyNotmanStats(
  submissions: Array<
    Pick<NotaSubmission, 'cabang' | 'quotaCycle'> &
      Partial<Pick<NotaSubmission, 'status' | 'approvedAtIso' | 'tanggalNota' | 'createdAtIso'>>
  >,
  cabang: BranchName,
  currentCycle: number,
  targetYearMonth?: string
): { approvedCount: number; incomingCount: number; yearMonth: string } {
  const ym = targetYearMonth || getCurrentYearMonth();
  return {
    approvedCount: getActiveQuotaCount(submissions, cabang, currentCycle, ym),
    incomingCount: getBranchIncomingCount(submissions, cabang, ym),
    yearMonth: ym,
  };
}

export function hasBranchQuotaLimit(cabang?: string | null): boolean {
  return String(cabang || '').trim().toLowerCase() !== 'pare';
}

export function getApproverRoleLabel(cabang?: string | null): 'Atasan Langsung' | 'Kacab' {
  return String(cabang || '').trim().toLowerCase() === 'pare' ? 'Atasan Langsung' : 'Kacab';
}

export function isBranchQuotaLocked(activeCount: number, cabang?: string | null): boolean {
  if (!hasBranchQuotaLimit(cabang)) return false;
  return activeCount >= MAX_BRANCH_QUOTA;
}

export type BranchLockReason = 'none' | 'manual' | 'quota';

export interface BranchLockState {
  isLocked: boolean;
  reason: BranchLockReason;
}

export function getBranchLockState(
  activeCount: number,
  isManuallyLocked: boolean,
  cabang?: string | null
): BranchLockState {
  if (isManuallyLocked) {
    return { isLocked: true, reason: 'manual' };
  }
  if (hasBranchQuotaLimit(cabang) && activeCount >= MAX_BRANCH_QUOTA) {
    return { isLocked: true, reason: 'quota' };
  }
  return { isLocked: false, reason: 'none' };
}

export function applyBranchLockToggle(
  currentCycle: number,
  activeCount: number,
  isManuallyLocked: boolean,
  cabang?: string | null
): { nextCycle: number; nextManualLocked: boolean } {
  const safeCycle = Number.isInteger(currentCycle) && currentCycle >= 1 ? currentCycle : 1;
  const { isLocked } = getBranchLockState(activeCount, isManuallyLocked, cabang);
  if (!isLocked) {
    return { nextCycle: safeCycle, nextManualLocked: true };
  }
  if (hasBranchQuotaLimit(cabang) && activeCount >= MAX_BRANCH_QUOTA) {
    return { nextCycle: safeCycle + 1, nextManualLocked: false };
  }
  return { nextCycle: safeCycle, nextManualLocked: false };
}

export const DEFAULT_DISABLED_BRANCHES: readonly BranchName[] = ['Bandung', 'Serang'];

export function createDefaultBranchLocks(): Record<BranchName, boolean> {
  const locks = {} as Record<BranchName, boolean>;
  for (const branch of BRANCHES) {
    locks[branch] = DEFAULT_DISABLED_BRANCHES.includes(branch);
  }
  return locks;
}

export function mergeInitialDisabledBranches(
  existing: Partial<Record<string, boolean>> | null | undefined,
  alreadyMigrated: boolean
): Record<BranchName, boolean> {
  const result = {} as Record<BranchName, boolean>;
  for (const branch of BRANCHES) {
    result[branch] = Boolean(existing && existing[branch]);
  }
  if (!alreadyMigrated) {
    for (const branch of DEFAULT_DISABLED_BRANCHES) {
      result[branch] = true;
    }
  }
  return result;
}

export function isBranchAccessDisabled(
  branchLocks: Partial<Record<string, boolean>> | null | undefined,
  cabang?: string | null
): boolean {
  if (!branchLocks || !cabang) return false;
  const resolved = resolveBranchName(cabang);
  if (!resolved) return false;
  return Boolean(branchLocks[resolved]);
}

export function applyBranchQuotaReset(currentCycle: number): {
  nextCycle: number;
  nextManualLocked: boolean;
} {
  const safeCycle = Number.isInteger(currentCycle) && currentCycle >= 1 ? currentCycle : 1;
  return { nextCycle: safeCycle + 1, nextManualLocked: false };
}

export function isAppsScriptUrlConfigured(url: string | null | undefined): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed || trimmed === 'TEMPEL_URL_EXEC_ANDA_DISINI') return false;
  return /^https?:\/\//i.test(trimmed);
}

export function isSubmissionLocalOnly(
  sub: Pick<NotaSubmission, 'id' | 'syncStatus'>
): boolean {
  if (sub.syncStatus === 'seed' || String(sub.id || '').startsWith('seed-')) {
    return false;
  }
  return sub.syncStatus !== 'synced';
}

export type PendingSyncTask<T> = {
  submission: T;
  syncType: 'submit_nota' | 'approve_nota' | 'upload_paraf' | 'edit_nota';
};

export function getPendingSyncSubmissions<
  T extends Pick<
    NotaSubmission,
    'id' | 'syncStatus' | 'status' | 'approvalSyncPending' | 'parafSyncPending' | 'editSyncPending'
  >
>(submissions: T[]): PendingSyncTask<T>[] {
  const queue: PendingSyncTask<T>[] = [];
  for (const sub of submissions) {
    if (isSubmissionLocalOnly(sub)) {
      queue.push({ submission: sub, syncType: 'submit_nota' });
    } else if (sub.status === 'Disetujui' && sub.approvalSyncPending === true) {
      queue.push({ submission: sub, syncType: 'approve_nota' });
    } else if (sub.parafSyncPending === true) {
      queue.push({ submission: sub, syncType: 'upload_paraf' });
    } else if (sub.editSyncPending === true) {
      queue.push({ submission: sub, syncType: 'edit_nota' });
    }
  }
  return queue;
}

export function isRemoteEditConfirmed(
  localSub: Pick<NotaSubmission, 'lastEditedAtIso'> | null | undefined,
  responseData: Record<string, unknown> | null | undefined
): boolean {
  if (!responseData || typeof responseData !== 'object') return false;
  if (
    responseData.status === 'error' ||
    responseData.ok === false ||
    responseData.updated === false ||
    responseData.duplicate === true
  ) {
    return false;
  }
  if (responseData.updated === true) return true;
  const localTs = String(localSub?.lastEditedAtIso || '').trim();
  const remoteTs = String(
    responseData.lastEditedAtIso ??
      (responseData.data && typeof responseData.data === 'object'
        ? (responseData.data as Record<string, unknown>).lastEditedAtIso
        : '') ??
      ''
  ).trim();
  if (localTs && remoteTs && localTs === remoteTs) return true;
  return false;
}

export function shouldPreserveLocalEdit(
  existing: Pick<NotaSubmission, 'editSyncPending' | 'lastEditedAtIso'> | null | undefined,
  remote: Pick<NotaSubmission, 'lastEditedAtIso'> | null | undefined
): boolean {
  if (!existing) return false;
  if (existing.editSyncPending === true) return true;
  const localTs = String(existing.lastEditedAtIso || '').trim();
  if (!localTs) return false;
  const remoteTs = String(remote?.lastEditedAtIso || '').trim();
  if (!remoteTs) return true;
  return localTs > remoteTs;
}

export function markSubmissionSyncedInList<T extends NotaSubmission>(
  submissions: T[],
  targetId: string,
  syncedAtIso: string,
  serverSyncMeta?: {
    ticketNumber?: string;
    branchSeq?: number;
    items?: Array<Partial<NotaItem>>;
    clearEditPending?: boolean;
  }
): T[] {
  return submissions.map((sub) => {
    if (sub.id !== targetId) return sub;
    let nextItems = sub.items;
    const serverItems = serverSyncMeta?.items;
    if (Array.isArray(serverItems) && serverItems.length > 0 && Array.isArray(sub.items)) {
      nextItems = sub.items.map((localIt, idx) => {
        const srvIt =
          serverItems.find((x) => x && x.id && x.id === localIt.id) || serverItems[idx];
        if (srvIt && srvIt.buktiUrl) {
          return {
            ...localIt,
            buktiUrl: String(srvIt.buktiUrl),
          };
        }
        return localIt;
      });
    }
    const nextTicket = serverSyncMeta?.ticketNumber
      ? String(serverSyncMeta.ticketNumber).trim()
      : sub.ticketNumber;
    const nextSeq =
      typeof serverSyncMeta?.branchSeq === 'number' &&
      Number.isFinite(serverSyncMeta.branchSeq) &&
      serverSyncMeta.branchSeq >= 1
        ? serverSyncMeta.branchSeq
        : sub.branchSeq;
    const clearEdit =
      serverSyncMeta?.clearEditPending !== undefined
        ? Boolean(serverSyncMeta.clearEditPending)
        : true;
    return {
      ...sub,
      ticketNumber: nextTicket || sub.ticketNumber,
      branchSeq: nextSeq,
      items: nextItems,
      syncStatus: 'synced',
      approvalSyncPending: false,
      parafSyncPending: false,
      editSyncPending: clearEdit ? false : Boolean(sub.editSyncPending),
      lastSyncedAtIso: syncedAtIso,
    };
  });
}

export function extractRemoteRows(payload: unknown): Record<string, unknown>[] {
  if (!payload) return [];
  if (Array.isArray(payload)) {
    return payload.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'));
  }
  if (typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.data)) {
      return obj.data.filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'));
    }
    if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
      return [obj.data as Record<string, unknown>];
    }
    if (obj.ticket && typeof obj.ticket === 'object' && !Array.isArray(obj.ticket)) {
      return [obj.ticket as Record<string, unknown>];
    }
    if (typeof obj.ticketNumber === 'string' && obj.ticketNumber.trim() !== '') {
      return [obj];
    }
  }
  return [];
}

export function normalizeRemoteSubmission(raw: Record<string, unknown>): NotaSubmission | null {
  const ticketNumber = String(raw.ticketNumber || raw.ticket_number || '').trim();
  const cabangRaw = String(raw.cabang || raw.sheetName || '').trim();
  const matchedBranch = resolveBranchName(cabangRaw);
  if (!ticketNumber || !matchedBranch) return null;

  let parsedItems: NotaItem[] = [];
  if (Array.isArray(raw.items)) {
    parsedItems = raw.items as NotaItem[];
  } else if (typeof raw.items === 'string' && raw.items.trim().startsWith('[')) {
    try {
      const candidate = JSON.parse(raw.items);
      if (Array.isArray(candidate)) parsedItems = candidate as NotaItem[];
    } catch {
      parsedItems = [];
    }
  }

  const normalizedItems: NotaItem[] = parsedItems.map((it, idx) => {
    const qty = Number(it?.qty) || 0;
    const hargaSatuan = Number(it?.hargaSatuan) || 0;
    const total = Number(it?.total) || qty * hargaSatuan;
    return {
      id: String(it?.id || `remote-item-${idx + 1}`),
      namaItem: String(it?.namaItem || ''),
      qty,
      hargaSatuan,
      total,
      buktiNama: it?.buktiNama ? String(it.buktiNama) : '',
      buktiType: it?.buktiType ? String(it.buktiType) : '',
      buktiBase64: it?.buktiBase64 ? String(it.buktiBase64) : '',
      buktiUrl: it?.buktiUrl ? String(it.buktiUrl) : '',
    };
  });

  const computedTotal = normalizedItems.reduce((sum, it) => sum + (Number(it.total) || 0), 0);
  const grandTotal = Number(raw.grandTotal) || computedTotal;
  const status: NotaSubmission['status'] = isSubmissionVerified(raw)
    ? 'Disetujui'
    : 'Perlu Diperiksa';
  const metodeRaw = String(raw.metodePembayaran || 'Tunai').trim();
  const metodePembayaran: NotaSubmission['metodePembayaran'] =
    metodeRaw === 'Transfer' || metodeRaw === 'QRIS' ? metodeRaw : 'Tunai';

  return {
    id: String(raw.id || `remote-${ticketNumber}`),
    cabang: matchedBranch,
    quotaCycle: Math.max(1, parseInt(String(raw.quotaCycle ?? 1), 10) || 1),
    branchSeq: Math.max(1, parseInt(String(raw.branchSeq ?? 1), 10) || 1),
    ticketNumber,
    nomorNotaManual: String(raw.nomorNotaManual || 'MENUNGGU PERSETUJUAN ADMIN'),
    tanggalNota: String(raw.tanggalNota || '').slice(0, 10),
    namaPengaju: String(raw.namaPengaju || ''),
    namaKacab: String(raw.namaKacab || ''),
    namaVendor: String(raw.namaVendor || ''),
    alamatVendor: String(raw.alamatVendor || ''),
    noPonselVendor: normalizeIndonesianPhone(raw.noPonselVendor as string | number | null | undefined),
    metodePembayaran,
    items: normalizedItems,
    grandTotal,
    status,
    createdAtIso: String(raw.createdAtIso || new Date().toISOString()),
    approvedAtIso: raw.approvedAtIso ? String(raw.approvedAtIso) : null,
    approvedAtText: raw.approvedAtText ? String(raw.approvedAtText) : null,
    approvedSeq:
      raw.approvedSeq !== null && raw.approvedSeq !== undefined && raw.approvedSeq !== ''
        ? Number(raw.approvedSeq) || null
        : null,
    parafPengaju: raw.parafPengaju ? String(raw.parafPengaju) : null,
    parafKacab: raw.parafKacab ? String(raw.parafKacab) : null,
    syncStatus: 'synced',
    approvalSyncPending: false,
    parafSyncPending: false,
    editSyncPending: false,
    publicEditCount: Math.max(0, parseInt(String(raw.publicEditCount ?? 0), 10) || 0),
    adminEditCount: Math.max(0, parseInt(String(raw.adminEditCount ?? 0), 10) || 0),
    lastEditedAtIso: raw.lastEditedAtIso ? String(raw.lastEditedAtIso) : null,
    lastEditedAtText: raw.lastEditedAtText ? String(raw.lastEditedAtText) : null,
    lastEditedBy:
      raw.lastEditedBy === 'public' || raw.lastEditedBy === 'admin' ? raw.lastEditedBy : null,
    lastSyncedAtIso: raw.lastSyncedAtIso ? String(raw.lastSyncedAtIso) : null,
    sheetName: raw.sheetName ? String(raw.sheetName).trim() : cabangRaw || matchedBranch,
  };
}

function hasExplicitSubmissionId(id: string | null | undefined): boolean {
  const s = String(id || '').trim();
  return Boolean(s && !s.startsWith('remote-') && !s.startsWith('sheet-'));
}

export function mergeRemoteAndLocalSubmissions(
  localList: NotaSubmission[],
  remoteRows: Record<string, unknown>[],
  deletedTickets: string[] = [],
  deletedIds: string[] = []
): NotaSubmission[] {
  const deletedSet = new Set(deletedTickets.map((t) => String(t || '').trim().toUpperCase()));
  const deletedIdSet = new Set(deletedIds.map((id) => String(id || '').trim()).filter(Boolean));
  const byId = new Map<string, NotaSubmission>();
  const order: string[] = [];
  const claimedIds = new Set<string>();

  for (let i = 0; i < localList.length; i++) {
    const local = localList[i];
    if (!local || !local.ticketNumber) continue;
    const localId = String(local.id || '').trim() || `local-${i + 1}-${local.ticketNumber.trim().toUpperCase()}`;
    const normalizedLocal = local.id === localId ? local : { ...local, id: localId };
    if (!byId.has(localId)) {
      byId.set(localId, normalizedLocal);
      order.push(localId);
    }
  }

  for (let j = 0; j < remoteRows.length; j++) {
    const row = remoteRows[j];
    const remote = normalizeRemoteSubmission(row);
    if (!remote) continue;
    const ticketKey = remote.ticketNumber.trim().toUpperCase();
    if (deletedIdSet.has(remote.id) || deletedSet.has(ticketKey)) continue;

    const remoteExplicitId = hasExplicitSubmissionId(remote.id);
    const remotePengaju = String(remote.namaPengaju || '').trim().toLowerCase();
    let matchedId: string | null = null;

    if (remoteExplicitId) {
      if (byId.has(remote.id) && !claimedIds.has(remote.id)) {
        matchedId = remote.id;
      } else if (!byId.has(remote.id)) {
        for (const candidateId of order) {
          if (claimedIds.has(candidateId) || hasExplicitSubmissionId(candidateId)) continue;
          const candidate = byId.get(candidateId);
          if (!candidate || candidate.ticketNumber.trim().toUpperCase() !== ticketKey) continue;
          const candPengaju = String(candidate.namaPengaju || '').trim().toLowerCase();
          if (remotePengaju && candPengaju && remotePengaju !== candPengaju) continue;
          matchedId = candidateId;
          break;
        }
      }
    } else {
      const candidates: string[] = [];
      for (const candidateId of order) {
        if (claimedIds.has(candidateId)) continue;
        const candidate = byId.get(candidateId);
        if (!candidate || candidate.ticketNumber.trim().toUpperCase() !== ticketKey) continue;
        const candPengaju = String(candidate.namaPengaju || '').trim().toLowerCase();
        if (
          candidate.syncStatus === 'local_only' &&
          candPengaju &&
          remotePengaju &&
          candPengaju !== remotePengaju
        ) {
          continue;
        }
        candidates.push(candidateId);
      }
      if (candidates.length > 0) {
        const samePengajuMatch = remotePengaju
          ? candidates.find((cid) => {
              const cand = byId.get(cid);
              return cand && String(cand.namaPengaju || '').trim().toLowerCase() === remotePengaju;
            })
          : undefined;
        matchedId =
          samePengajuMatch ||
          (candidates.includes(remote.id) ? remote.id : candidates[0]);
      }
    }

    if (!matchedId) {
      let uniqueId = remote.id;
      let dupCounter = j + 1;
      while (byId.has(uniqueId) || claimedIds.has(uniqueId)) {
        uniqueId = `${remote.id}-dup-${dupCounter}`;
        dupCounter += 1;
      }
      byId.set(uniqueId, uniqueId === remote.id ? remote : { ...remote, id: uniqueId });
      order.unshift(uniqueId);
      claimedIds.add(uniqueId);
    } else {
      const existing = byId.get(matchedId)!;
      claimedIds.add(matchedId);
      const keepLocalPending =
        existing.syncStatus === 'local_only' ||
        existing.approvalSyncPending === true ||
        existing.parafSyncPending === true ||
        existing.editSyncPending === true;

      const preserveLocalEdit = shouldPreserveLocalEdit(existing, remote);
      const mergedItems: NotaItem[] = preserveLocalEdit
        ? existing.items
        : remote.items.length > 0
          ? remote.items.map((rItem, idx) => {
              const localMatch =
                existing.items.find((lItem) => lItem.id && lItem.id === rItem.id) ||
                existing.items.find(
                  (lItem) =>
                    lItem.namaItem &&
                    rItem.namaItem &&
                    lItem.namaItem.trim().toLowerCase() === rItem.namaItem.trim().toLowerCase()
                ) ||
                (existing.items.length === remote.items.length ? existing.items[idx] : undefined);
              if (!localMatch) return rItem;
              const hasRemoteProof = Boolean(rItem.buktiUrl || rItem.buktiBase64);
              if (hasRemoteProof) return rItem;
              return {
                ...rItem,
                buktiNama: rItem.buktiNama || localMatch.buktiNama || '',
                buktiType: rItem.buktiType || localMatch.buktiType || '',
                buktiBase64: localMatch.buktiBase64 || '',
                buktiUrl: localMatch.buktiUrl || '',
              };
            })
          : existing.items;

      const mergedPublicEditCount = Math.max(
        Math.floor(Number(existing.publicEditCount) || 0),
        Math.floor(Number(remote.publicEditCount) || 0)
      );
      const mergedAdminEditCount = Math.max(
        Math.floor(Number(existing.adminEditCount) || 0),
        Math.floor(Number(remote.adminEditCount) || 0)
      );

      byId.set(matchedId, {
        ...remote,
        id: existing.id || remote.id,
        tanggalNota: preserveLocalEdit ? existing.tanggalNota : remote.tanggalNota,
        namaPengaju: preserveLocalEdit ? existing.namaPengaju : remote.namaPengaju,
        namaKacab: preserveLocalEdit ? existing.namaKacab : remote.namaKacab,
        namaVendor: preserveLocalEdit ? existing.namaVendor : remote.namaVendor,
        alamatVendor: preserveLocalEdit ? existing.alamatVendor : remote.alamatVendor,
        noPonselVendor: preserveLocalEdit ? existing.noPonselVendor : remote.noPonselVendor,
        metodePembayaran: preserveLocalEdit ? existing.metodePembayaran : remote.metodePembayaran,
        grandTotal: preserveLocalEdit ? existing.grandTotal : remote.grandTotal,
        items: mergedItems,
        parafPengaju: existing.parafSyncPending
          ? existing.parafPengaju
          : remote.parafPengaju || existing.parafPengaju,
        parafKacab: existing.parafSyncPending
          ? existing.parafKacab
          : remote.parafKacab || existing.parafKacab,
        status:
          existing.approvalSyncPending || isSubmissionVerified(existing) || isSubmissionVerified(remote)
            ? 'Disetujui'
            : remote.status,
        approvedAtIso:
          existing.approvalSyncPending || (isSubmissionVerified(existing) && !remote.approvedAtIso)
            ? existing.approvedAtIso
            : remote.approvedAtIso || existing.approvedAtIso,
        approvedAtText:
          existing.approvalSyncPending || (isSubmissionVerified(existing) && !remote.approvedAtText)
            ? existing.approvedAtText
            : remote.approvedAtText || existing.approvedAtText,
        nomorNotaManual:
          existing.approvalSyncPending ||
          (isSubmissionVerified(existing) && /menunggu\s+persetujuan/i.test(remote.nomorNotaManual))
            ? existing.nomorNotaManual
            : remote.nomorNotaManual,
        approvedSeq:
          existing.approvalSyncPending || (isSubmissionVerified(existing) && !remote.approvedSeq)
            ? existing.approvedSeq
            : remote.approvedSeq || existing.approvedSeq,
        syncStatus: keepLocalPending && existing.syncStatus === 'local_only' ? 'local_only' : 'synced',
        approvalSyncPending: Boolean(existing.approvalSyncPending),
        parafSyncPending: Boolean(existing.parafSyncPending),
        editSyncPending: Boolean(existing.editSyncPending),
        publicEditCount: mergedPublicEditCount,
        adminEditCount: mergedAdminEditCount,
        lastEditedAtIso: preserveLocalEdit
          ? existing.lastEditedAtIso || null
          : remote.lastEditedAtIso || existing.lastEditedAtIso || null,
        lastEditedAtText: preserveLocalEdit
          ? existing.lastEditedAtText || null
          : remote.lastEditedAtText || existing.lastEditedAtText || null,
        lastEditedBy: preserveLocalEdit
          ? existing.lastEditedBy || null
          : remote.lastEditedBy || existing.lastEditedBy || null,
      });
    }
  }

  return order
    .map((id) => byId.get(id))
    .filter((x): x is NotaSubmission => Boolean(x));
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function isValidImageSource(src: string | null | undefined): boolean {
  const s = String(src || '').trim();
  if (!s) return false;
  return (
    s.startsWith('data:image/') ||
    s.startsWith('https://') ||
    s.startsWith('http://') ||
    s.startsWith('/')
  );
}

export function resolveProofImageSrc(src: string | null | undefined): string {
  const s = String(src || '').trim();
  if (!s) return '';
  const driveMatch =
    s.match(/https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    s.match(/https?:\/\/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([a-zA-Z0-9_-]+)/i);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w1600`;
  }
  return s;
}

export function buildSheetsSafeSubmission(
  sub: NotaSubmission,
  maxCellChars: number = 45000
): NotaSubmission {
  const safeParafPengaju =
    sub.parafPengaju && sub.parafPengaju.length <= maxCellChars ? sub.parafPengaju : null;
  const safeParafKacab =
    sub.parafKacab && sub.parafKacab.length <= maxCellChars ? sub.parafKacab : null;

  const safeItems = sub.items.map((it) => ({ ...it }));
  while (JSON.stringify(safeItems).length > maxCellChars) {
    let largestIdx = -1;
    let largestLen = 0;
    for (let i = 0; i < safeItems.length; i++) {
      const len = String(safeItems[i].buktiBase64 || '').length;
      if (len > largestLen) {
        largestLen = len;
        largestIdx = i;
      }
    }
    if (largestIdx === -1) break;
    safeItems[largestIdx] = {
      ...safeItems[largestIdx],
      buktiBase64: '',
    };
  }

  return {
    ...sub,
    items: safeItems,
    parafPengaju: safeParafPengaju,
    parafKacab: safeParafKacab,
  };
}

export function isAllowedImageFile(mimeType: string, fileName?: string): boolean {
  const normalizedMime = String(mimeType || '').trim().toLowerCase();
  if (normalizedMime.startsWith('image/')) return true;
  if (!normalizedMime && fileName) {
    return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(fileName.trim());
  }
  return false;
}

export function removeSubmissionById<T extends { id: string }>(
  submissions: T[],
  targetId: string
): T[] {
  return submissions.filter((s) => s.id !== targetId);
}

export const MIN_PREVIEW_ZOOM = 0.7;
export const MAX_PREVIEW_ZOOM = 1.6;
export const PREVIEW_ZOOM_STEP = 0.15;

export function clampPreviewZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  const clamped = Math.min(MAX_PREVIEW_ZOOM, Math.max(MIN_PREVIEW_ZOOM, zoom));
  return Math.round(clamped * 100) / 100;
}

export function stepPreviewZoom(currentZoom: number, delta: number): number {
  return clampPreviewZoom(currentZoom + delta);
}

export function buildCsvContent(submissions: NotaSubmission[]): string {
  const headers = [
    'Nomor Tiket',
    'Nomor Nota Manual',
    'Cabang',
    'Tanggal Nota',
    'Nama Pengaju',
    'Nama Kacab',
    'Status',
    'Waktu Persetujuan',
    'Nama Vendor',
    'Alamat Vendor',
    'No Ponsel Vendor',
    'Metode Pembayaran',
    'Rincian Item',
    'Grand Total',
  ];
  const rows = submissions.map((s) => {
    const itemSummary = s.items
      .map((it) => `${it.namaItem} (${it.qty} x ${formatRupiah(it.hargaSatuan)} = ${formatRupiah(it.total)})`)
      .join('; ');
    return [
      s.ticketNumber,
      s.nomorNotaManual,
      s.cabang,
      s.tanggalNota,
      s.namaPengaju,
      s.namaKacab,
      s.status,
      s.approvedAtText ?? '-',
      s.namaVendor,
      s.alamatVendor,
      s.noPonselVendor,
      s.metodePembayaran,
      itemSummary,
      s.grandTotal,
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export interface MonthlyBranchStat {
  cabang: BranchName;
  code: string;
  totalCount: number;
  pendingCount: number;
  approvedCount: number;
  totalNominal: number;
  approvedNominal: number;
  pendingNominal: number;
  sharePercent: number;
}

export interface MonthlyReportSummary {
  yearMonth: string;
  monthLabel: string;
  branchFilter: 'ALL' | BranchName;
  totalCount: number;
  approvedCount: number;
  pendingCount: number;
  totalNominal: number;
  approvedNominal: number;
  pendingNominal: number;
  branchBreakdown: MonthlyBranchStat[];
  records: NotaSubmission[];
}

export function formatYearMonthLabel(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(String(yearMonth || '').trim());
  if (!match) return yearMonth || '-';
  const monthIdx = parseInt(match[2], 10) - 1;
  const monthName = MONTH_NAMES_ID[monthIdx] || match[2];
  return `${monthName} ${match[1]}`;
}

export function getAvailableReportYears(
  submissions: Pick<NotaSubmission, 'tanggalNota' | 'createdAtIso'>[],
  referenceYear: number = new Date().getFullYear()
): string[] {
  const yearSet = new Set<string>([String(referenceYear)]);
  for (const s of submissions) {
    const raw = (s.tanggalNota || s.createdAtIso || '').slice(0, 4);
    if (/^\d{4}$/.test(raw)) {
      yearSet.add(raw);
    }
  }
  return Array.from(yearSet).sort((a, b) => b.localeCompare(a));
}

export function getMonthlyReportSummary(
  submissions: NotaSubmission[],
  yearMonth: string,
  branchFilter: 'ALL' | BranchName = 'ALL'
): MonthlyReportSummary {
  const targetYm = String(yearMonth || '').trim();
  const matching = submissions
    .filter((s) => {
      const ym = (s.tanggalNota || s.createdAtIso || '').slice(0, 7);
      if (ym !== targetYm) return false;
      if (branchFilter !== 'ALL' && s.cabang !== branchFilter) return false;
      return true;
    })
    .slice()
    .sort((a, b) => {
      const dateCmp = (b.tanggalNota || '').localeCompare(a.tanggalNota || '');
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAtIso || '').localeCompare(a.createdAtIso || '');
    });

  let totalNominal = 0;
  let approvedCount = 0;
  let pendingCount = 0;
  let approvedNominal = 0;
  let pendingNominal = 0;

  for (const s of matching) {
    const amt = Number.isFinite(s.grandTotal) ? s.grandTotal : 0;
    totalNominal += amt;
    if (s.status === 'Disetujui') {
      approvedCount += 1;
      approvedNominal += amt;
    } else {
      pendingCount += 1;
      pendingNominal += amt;
    }
  }

  const targetBranches: readonly BranchName[] =
    branchFilter === 'ALL' ? BRANCHES : [branchFilter];

  const branchBreakdown: MonthlyBranchStat[] = targetBranches.map((branch) => {
    const branchRecords = matching.filter((s) => s.cabang === branch);
    let bTotal = 0;
    let bApprovedCount = 0;
    let bPendingCount = 0;
    let bApprovedNominal = 0;
    let bPendingNominal = 0;

    for (const s of branchRecords) {
      const amt = Number.isFinite(s.grandTotal) ? s.grandTotal : 0;
      bTotal += amt;
      if (s.status === 'Disetujui') {
        bApprovedCount += 1;
        bApprovedNominal += amt;
      } else {
        bPendingCount += 1;
        bPendingNominal += amt;
      }
    }

    const sharePercent =
      totalNominal > 0 ? Math.round((bTotal / totalNominal) * 1000) / 10 : 0;

    return {
      cabang: branch,
      code: BRANCH_CODES[branch],
      totalCount: branchRecords.length,
      pendingCount: bPendingCount,
      approvedCount: bApprovedCount,
      totalNominal: bTotal,
      approvedNominal: bApprovedNominal,
      pendingNominal: bPendingNominal,
      sharePercent,
    };
  });

  return {
    yearMonth: targetYm,
    monthLabel: formatYearMonthLabel(targetYm),
    branchFilter,
    totalCount: matching.length,
    approvedCount,
    pendingCount,
    totalNominal,
    approvedNominal,
    pendingNominal,
    branchBreakdown,
    records: matching,
  };
}

export function buildMonthlyReportCsv(summary: MonthlyReportSummary): string {
  const titleLines = [
    ['Laporan Bulanan Nota Manual Cabang', summary.monthLabel],
    ['Filter Cabang', summary.branchFilter === 'ALL' ? 'Semua Cabang' : summary.branchFilter],
    ['Total Nota', summary.totalCount],
    ['Disetujui', summary.approvedCount],
    ['Perlu Diperiksa', summary.pendingCount],
    ['Total Nominal', summary.totalNominal],
    [],
  ];
  const headers = [
    'Cabang',
    'Kode',
    'Jumlah Nota',
    'Perlu Diperiksa',
    'Disetujui',
    'Nominal Disetujui',
    'Nominal Perlu Diperiksa',
    'Total Nominal',
    'Porsi (%)',
  ];
  const rows = summary.branchBreakdown.map((b) =>
    [
      b.cabang,
      b.code,
      b.totalCount,
      b.pendingCount,
      b.approvedCount,
      b.approvedNominal,
      b.pendingNominal,
      b.totalNominal,
      `${b.sharePercent.toFixed(1)}%`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  const totalRow = [
    'TOTAL',
    '-',
    summary.totalCount,
    summary.pendingCount,
    summary.approvedCount,
    summary.approvedNominal,
    summary.pendingNominal,
    summary.totalNominal,
    summary.totalNominal > 0 ? '100.0%' : '0.0%',
  ]
    .map(escapeCsvCell)
    .join(',');

  return (
    '\uFEFF' +
    [
      ...titleLines.map((r) => r.map(escapeCsvCell).join(',')),
      headers.map(escapeCsvCell).join(','),
      ...rows,
      totalRow,
    ].join('\r\n')
  );
}

export interface ReceiptPageDimensions {
  pageWidthMm: number;
  contentWidthMm: number;
  marginMm: number;
  pageHeightMm: number;
}

export function computeReceiptPageDimensionsMm(
  contentHeightPx: number,
  options?: {
    pageWidthMm?: number;
    marginMm?: number;
    extraBufferMm?: number;
    minHeightMm?: number;
  }
): ReceiptPageDimensions {
  const pageWidthMm = options?.pageWidthMm ?? 80;
  const marginMm = options?.marginMm ?? 2;
  const extraBufferMm = options?.extraBufferMm ?? 6;
  const minHeightMm = options?.minHeightMm ?? 110;
  const contentWidthMm = Math.max(40, pageWidthMm - marginMm * 2);
  const safeHeightPx =
    Number.isFinite(contentHeightPx) && contentHeightPx > 0 ? contentHeightPx : 420;
  const contentHeightMm = (safeHeightPx * 25.4) / 96;
  const pageHeightMm = Math.max(
    minHeightMm,
    Math.ceil(contentHeightMm + marginMm * 2 + extraBufferMm)
  );
  return {
    pageWidthMm,
    contentWidthMm,
    marginMm,
    pageHeightMm,
  };
}


import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Phone,
  Percent,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
  RotateCcw,
  CalendarDays,
  Clock,
  UserCheck,
  Users2,
} from 'lucide-react';
import { staffAPI, appSettingAPI, attendanceAPI } from '../services/api';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import ExportButtons from '../components/ui/ExportButtons';
import { useToast } from '../components/ui/Toast';
import { numberSetting, getLocalIsoDate } from '../utils/bookingHelpers';
import { exportToExcel, exportToPdf, fileStamp, tanggal, jam, durasi } from '../utils/exportUtils';

/**
 * Normalize a stored commission rate into a percentage for display/editing.
 * Returns '' when empty (meaning "inherit the global default").
 */
const toCommissionPercent = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return String(n > 1 ? n : n * 100);
};

const formatMinutes = (mins) => {
  if (!mins) return '0 jam';
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h === 0) return `${m} menit`;
  if (m === 0) return `${h} jam`;
  return `${h} jam ${m} menit`;
};

const daysAgoIso = (n) => getLocalIsoDate(new Date(Date.now() - n * 86400000));

export default function StaffManagement() {
  const { showToast } = useToast();
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [globalCommissionPct, setGlobalCommissionPct] = useState(5);
  const [activeTab, setActiveTab] = useState('TIM');
  const [showInactive, setShowInactive] = useState(false);

  // Create / edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [staffForm, setStaffForm] = useState({
    username: '',
    password: '',
    fullName: '',
    phone: '',
    address: '',
    position: 'Detailer',
    commissionRate: '',
    isActive: true,
  });

  // Deactivate / reactivate
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Attendance (per day) + recap (last 30 days)
  const [attendanceDate, setAttendanceDate] = useState(getLocalIsoDate());
  const [attendanceRows, setAttendanceRows] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [recapRows, setRecapRows] = useState([]);
  const [recapLoading, setRecapLoading] = useState(false);
  const [exportBusy, setExportBusy] = useState('');

  const fetchStaff = useCallback(async () => {
    try {
      const [staffRes, settingsRes] = await Promise.all([
        staffAPI.getAll(),
        appSettingAPI.getAll().catch(() => ({ data: [] })),
      ]);
      setStaffList(staffRes.data || []);

      const settingsMap = Object.fromEntries(
        (settingsRes.data || []).map((s) => [s.settingKey, s.settingValue])
      );
      const raw = numberSetting(settingsMap, 'commission_rate', 0.05);
      setGlobalCommissionPct(raw > 1 ? raw : raw * 100);
    } catch {
      showToast('Gagal memuat data staf', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const loadAttendanceForDate = useCallback(
    async (date) => {
      setAttendanceLoading(true);
      try {
        const res = await attendanceAPI.getAll({ date });
        setAttendanceRows(res.data || []);
      } catch {
        showToast('Gagal memuat data absensi', 'error');
      } finally {
        setAttendanceLoading(false);
      }
    },
    [showToast]
  );

  const loadRecap = useCallback(async () => {
    if (!staffList.length) {
      setRecapRows([]);
      return;
    }
    setRecapLoading(true);
    try {
      const fromIso = daysAgoIso(29);
      const results = await Promise.all(
        staffList.map((s) => attendanceAPI.getAll({ staffId: s.id }).catch(() => ({ data: [] })))
      );
      const rows = staffList.map((s, i) => {
        const history = results[i].data || [];
        const inRange = history.filter((r) => r.attendanceDate >= fromIso);
        const incomplete = inRange.filter((r) => r.checkInAt && !r.checkOutAt).length;
        const totalMinutes = inRange.reduce((acc, r) => {
          if (!r.checkInAt || !r.checkOutAt) return acc;
          const mins = (new Date(r.checkOutAt) - new Date(r.checkInAt)) / 60000;
          return acc + Math.max(0, mins);
        }, 0);
        const last = [...history].sort((a, b) =>
          String(b.attendanceDate).localeCompare(String(a.attendanceDate))
        )[0];
        return {
          staffId: s.id,
          name: s.fullName,
          position: s.position,
          hadir: inRange.length,
          incomplete,
          totalMinutes,
          lastDate: last?.attendanceDate || null,
        };
      });
      setRecapRows(rows);
    } catch {
      showToast('Gagal memuat rekap absensi', 'error');
    } finally {
      setRecapLoading(false);
    }
  }, [staffList, showToast]);

  useEffect(() => {
    if (activeTab === 'ABSENSI') {
      loadAttendanceForDate(attendanceDate);
      loadRecap();
    }
  }, [activeTab, attendanceDate, loadAttendanceForDate, loadRecap]);

  const handleOpenCreate = () => {
    setEditingStaff(null);
    setShowPassword(false);
    setStaffForm({
      username: '',
      password: '',
      fullName: '',
      phone: '',
      address: '',
      position: 'Detailer',
      commissionRate: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (s) => {
    setEditingStaff(s);
    setShowPassword(false);
    setStaffForm({
      username: s.username,
      password: '',
      fullName: s.fullName,
      phone: s.phone || '',
      address: s.address || '',
      position: s.position || 'Detailer',
      commissionRate: toCommissionPercent(s.commissionRate),
      isActive: s.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      ...staffForm,
      commissionRate:
        staffForm.commissionRate === '' || staffForm.commissionRate === null
          ? null
          : parseFloat(staffForm.commissionRate),
    };

    try {
      if (editingStaff) {
        await staffAPI.update(editingStaff.id, payload);
        showToast('Data staf berhasil diperbarui', 'success');
      } else {
        await staffAPI.create(payload);
        showToast('Staf baru berhasil didaftarkan', 'success');
      }
      setModalOpen(false);
      fetchStaff();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menyimpan data staf', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async () => {
    if (!confirmTarget) return;
    const staff = confirmTarget;
    setActionLoading(true);
    try {
      await staffAPI.update(staff.id, {
        fullName: staff.fullName,
        phone: staff.phone,
        address: staff.address,
        homeArea: staff.homeArea,
        position: staff.position,
        commissionRate: staff.commissionRate,
        isActive: !staff.isActive,
      });
      showToast(
        staff.isActive
          ? `${staff.fullName} dinonaktifkan`
          : `${staff.fullName} diaktifkan kembali`,
        'success'
      );
      setConfirmTarget(null);
      fetchStaff();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mengubah status staf', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Merge staff list with the selected day's attendance records.
  const dayRecords = useMemo(() => {
    const map = new Map(attendanceRows.map((r) => [r.staffId, r]));
    return staffList.map((s) => {
      const rec = map.get(s.id) || null;
      return {
        staffId: s.id,
        name: s.fullName,
        position: s.position,
        checkInAt: rec?.checkInAt || null,
        checkOutAt: rec?.checkOutAt || null,
        note: rec?.note || '',
        status: !rec?.checkInAt
          ? 'Belum absen'
          : rec?.checkOutAt
            ? 'Lengkap'
            : 'Belum absen pulang',
      };
    });
  }, [staffList, attendanceRows]);

  const activeStaff = staffList.filter((s) => s.isActive);
  const inactiveStaff = staffList.filter((s) => !s.isActive);
  const visibleStaff = showInactive ? staffList : activeStaff;

  const attendanceColumns = [
    { header: 'Tanggal', value: () => tanggal(attendanceDate) },
    { header: 'Nama Teknisi', key: 'name' },
    { header: 'Posisi', key: 'position' },
    { header: 'Jam Masuk', value: (r) => jam(r.checkInAt) },
    { header: 'Jam Pulang', value: (r) => jam(r.checkOutAt) },
    { header: 'Durasi Kerja', value: (r) => durasi(r.checkInAt, r.checkOutAt) },
    { header: 'Status', key: 'status' },
    { header: 'Catatan', key: 'note' },
  ];

  const recapColumns = [
    { header: 'Nama Teknisi', key: 'name' },
    { header: 'Posisi', key: 'position' },
    { header: 'Jumlah Hari Hadir', value: (r) => `${r.hadir} hari` },
    { header: 'Belum Absen Pulang', value: (r) => `${r.incomplete} kali` },
    { header: 'Total Jam Kerja', value: (r) => formatMinutes(r.totalMinutes) },
    { header: 'Terakhir Absen', value: (r) => (r.lastDate ? tanggal(r.lastDate) : '-') },
  ];

  const runExport = async (kind, type, rows, columns, baseName, title, subtitle) => {
    setExportBusy(`${kind}-${type}`);
    try {
      if (type === 'excel') {
        await exportToExcel({ filename: baseName, sheetName: 'Laporan', columns, rows });
      } else {
        await exportToPdf({ filename: baseName, title, subtitle, columns, rows });
      }
      showToast('File laporan berhasil diunduh', 'success');
    } catch {
      showToast('Gagal membuat file laporan', 'error');
    } finally {
      setExportBusy('');
    }
  };

  const exportAttendance = (type) =>
    runExport(
      'absensi',
      type,
      dayRecords,
      attendanceColumns,
      `Absensi-Staf-${attendanceDate}`,
      'Laporan Absensi Staf',
      `Tanggal: ${tanggal(attendanceDate)} · GLAZ.ID Premium Auto Detail`
    );

  const exportRecap = (type) =>
    runExport(
      'rekap',
      type,
      recapRows,
      recapColumns,
      `Rekap-Absensi-Staf-${fileStamp()}`,
      'Rekap Absensi Staf (30 Hari Terakhir)',
      `Periode: ${tanggal(daysAgoIso(29))} - ${tanggal(getLocalIsoDate())} · GLAZ.ID`
    );

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-xs text-text-muted">
        <Loader2 className="w-7 h-7 text-primary animate-spin mb-3" />
        Memuat data staf…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Tim Teknisi &amp; Absensi Staf
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Kelola data staf, pantau kehadiran harian, dan lihat rekap absensi studio
          </p>
        </div>

        {activeTab === 'TIM' && (
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Staf</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        {[
          { key: 'TIM', label: 'Tim & Staf', icon: Users2 },
          { key: 'ABSENSI', label: 'Absensi & Rekap', icon: CalendarDays },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
              activeTab === t.key
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* ================= TAB: TIM & STAF ================= */}
      {activeTab === 'TIM' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-text-muted">
              {activeStaff.length} staf aktif
              {inactiveStaff.length > 0 && ` · ${inactiveStaff.length} nonaktif`}
            </span>
            {inactiveStaff.length > 0 && (
              <button
                onClick={() => setShowInactive((v) => !v)}
                className="text-[11px] font-label text-text-secondary hover:text-text-primary underline cursor-pointer"
              >
                {showInactive ? 'Sembunyikan staf nonaktif' : 'Tampilkan staf nonaktif'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleStaff.map((s) => (
              <div
                key={s.id}
                className={`p-5 rounded-xl bg-card-bg border border-border/80 flex flex-col justify-between shadow-sm transition-colors ${
                  s.isActive ? 'hover:border-emerald-500/55' : 'opacity-70 hover:border-border-light'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-full bg-primary/36 border border-primary/50 flex items-center justify-center text-sm font-heading font-bold text-secondary">
                      {s.fullName
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenEdit(s)}
                        className="p-1.5 rounded bg-card-bg-alt border border-border hover:border-border-light text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                        title="Ubah Data"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setConfirmTarget(s)}
                        className={`p-1.5 rounded bg-card-bg-alt border border-border transition-colors cursor-pointer ${
                          s.isActive
                            ? 'hover:border-danger/60 text-danger hover:bg-danger/18'
                            : 'hover:border-success/60 text-success hover:bg-success/18'
                        }`}
                        title={s.isActive ? 'Nonaktifkan staf' : 'Aktifkan kembali'}
                      >
                        {s.isActive ? (
                          <Trash2 className="w-3.5 h-3.5" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-heading font-bold text-text-primary">
                      {s.fullName}
                    </h3>
                    {!s.isActive && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-label font-semibold bg-card-bg-alt text-text-muted border border-border">
                        Nonaktif
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-emerald-400 font-label mt-0.5">{s.position}</p>
                  <p className="text-[11px] text-text-muted mt-0.5 font-mono">@{s.username}</p>

                  <div className="mt-4 pt-3 border-t border-border/60 space-y-1.5 text-xs text-text-secondary">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-text-muted" />
                      <span>{s.phone || '-'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Percent className="w-3.5 h-3.5 text-emerald-400" />
                      <span>
                        {toCommissionPercent(s.commissionRate) === ''
                          ? `Komisi: ${globalCommissionPct}% (default)`
                          : `Komisi: ${toCommissionPercent(s.commissionRate)}% (custom)`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between text-xs">
                  <span className="text-text-muted text-[11px]">Total Pekerjaan:</span>
                  <span className="font-mono font-bold text-text-primary px-2 py-0.5 rounded bg-card-bg-alt border border-border">
                    {s.assignedTasksCount} Tugas
                  </span>
                </div>
              </div>
            ))}

            {visibleStaff.length === 0 && (
              <div className="col-span-full p-8 rounded-xl bg-card-bg border border-border/80 text-center text-xs text-text-muted">
                Belum ada staf terdaftar.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB: ABSENSI & REKAP ================= */}
      {activeTab === 'ABSENSI' && (
        <div className="space-y-6">
          {/* Daily attendance */}
          <div className="rounded-xl bg-card-bg border border-border/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-border/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" />
                <div>
                  <h3 className="text-sm font-heading font-bold text-text-primary">
                    Absensi Harian
                  </h3>
                  <p className="text-[11px] text-text-muted">
                    Kehadiran seluruh staf pada tanggal terpilih
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
                />
                <ExportButtons
                  busy={
                    exportBusy.startsWith('absensi')
                      ? exportBusy.replace('absensi-', '')
                      : ''
                  }
                  disabled={attendanceLoading || dayRecords.length === 0}
                  onExcel={() => exportAttendance('excel')}
                  onPdf={() => exportAttendance('pdf')}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                    <th className="py-3 px-5">Nama Teknisi</th>
                    <th className="py-3 px-5">Posisi</th>
                    <th className="py-3 px-5">Jam Masuk</th>
                    <th className="py-3 px-5">Jam Pulang</th>
                    <th className="py-3 px-5">Durasi Kerja</th>
                    <th className="py-3 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {attendanceLoading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-text-muted">
                        <Loader2 className="w-5 h-5 animate-spin inline-block" />
                      </td>
                    </tr>
                  ) : dayRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-text-muted">
                        Belum ada staf terdaftar.
                      </td>
                    </tr>
                  ) : (
                    dayRecords.map((r) => (
                      <tr key={r.staffId} className="hover:bg-card-bg/60 transition-colors">
                        <td className="py-3.5 px-5 font-heading font-medium text-text-primary">
                          {r.name}
                        </td>
                        <td className="py-3.5 px-5 text-text-secondary">{r.position}</td>
                        <td className="py-3.5 px-5 font-mono text-text-primary">
                          {jam(r.checkInAt)}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-text-primary">
                          {jam(r.checkOutAt)}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-text-secondary">
                          {durasi(r.checkInAt, r.checkOutAt)}
                        </td>
                        <td className="py-3.5 px-5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-label font-semibold border ${
                              r.status === 'Lengkap'
                                ? 'bg-success/20 text-success border-success/45'
                                : r.status === 'Belum absen pulang'
                                  ? 'bg-warning/24 text-warning border-warning/45'
                                  : 'bg-card-bg-alt text-text-muted border-border'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 30-day recap */}
          <div className="rounded-xl bg-card-bg border border-border/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-border/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-primary" />
                <div>
                  <h3 className="text-sm font-heading font-bold text-text-primary">
                    Rekap 30 Hari Terakhir
                  </h3>
                  <p className="text-[11px] text-text-muted">
                    Ringkasan kehadiran per staf untuk laporan bulanan
                  </p>
                </div>
              </div>
              <ExportButtons
                busy={exportBusy.startsWith('rekap') ? exportBusy.replace('rekap-', '') : ''}
                disabled={recapLoading || recapRows.length === 0}
                onExcel={() => exportRecap('excel')}
                onPdf={() => exportRecap('pdf')}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                    <th className="py-3 px-5">Nama Teknisi</th>
                    <th className="py-3 px-5">Posisi</th>
                    <th className="py-3 px-5 text-center">Hari Hadir</th>
                    <th className="py-3 px-5 text-center">Belum Absen Pulang</th>
                    <th className="py-3 px-5">Total Jam Kerja</th>
                    <th className="py-3 px-5">Terakhir Absen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {recapLoading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-text-muted">
                        <Loader2 className="w-5 h-5 animate-spin inline-block" />
                      </td>
                    </tr>
                  ) : recapRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-text-muted">
                        Belum ada data absensi.
                      </td>
                    </tr>
                  ) : (
                    recapRows.map((r) => (
                      <tr key={r.staffId} className="hover:bg-card-bg/60 transition-colors">
                        <td className="py-3.5 px-5 font-heading font-medium text-text-primary">
                          {r.name}
                        </td>
                        <td className="py-3.5 px-5 text-text-secondary">{r.position}</td>
                        <td className="py-3.5 px-5 text-center font-mono font-bold text-text-primary">
                          {r.hadir}
                        </td>
                        <td className="py-3.5 px-5 text-center font-mono text-text-secondary">
                          {r.incomplete}
                        </td>
                        <td className="py-3.5 px-5 font-mono text-text-secondary">
                          {formatMinutes(r.totalMinutes)}
                        </td>
                        <td className="py-3.5 px-5 text-text-secondary">
                          {r.lastDate ? tanggal(r.lastDate) : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT STAFF MODAL */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStaff ? `Ubah Data: ${editingStaff.fullName}` : 'Daftarkan Staf / Teknisi Baru'}
        subtitle="Data akun login dan profil teknisi detailing studio"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Nama Lengkap Staf *
            </label>
            <input
              type="text"
              required
              value={staffForm.fullName}
              onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
              placeholder="Contoh: Ahmad Rizky"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Username Login {!editingStaff && '*'}
              </label>
              <input
                type="text"
                value={staffForm.username}
                onChange={(e) => setStaffForm({ ...staffForm, username: e.target.value })}
                placeholder="ahmad.rizky"
                disabled={!!editingStaff}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary disabled:opacity-50 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Password {!editingStaff && '*'}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                  placeholder={editingStaff ? 'Kosongkan jika tak diubah' : 'Min 6 karakter'}
                  className="w-full pl-3 pr-10 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Posisi / Jabatan
              </label>
              <input
                type="text"
                value={staffForm.position}
                onChange={(e) => setStaffForm({ ...staffForm, position: e.target.value })}
                placeholder="Detailer / Senior Coating"
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-label font-medium text-text-secondary mb-1">
                Komisi Teknisi (%)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={staffForm.commissionRate}
                onChange={(e) => setStaffForm({ ...staffForm, commissionRate: e.target.value })}
                placeholder={`Default ${globalCommissionPct}%`}
                className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
              />
              <p className="text-[11px] text-text-muted mt-1 leading-relaxed">
                Kosongkan untuk mengikuti default sistem ({globalCommissionPct}%). Isi angka lain
                untuk komisi khusus staf ini.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Nomor Telepon / WhatsApp
            </label>
            <input
              type="text"
              value={staffForm.phone}
              onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
              placeholder="0812-xxxx-xxxx"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={submitting}>
              Simpan Staf
            </Button>
          </div>
        </form>
      </Modal>

      {/* DEACTIVATE / REACTIVATE CONFIRM */}
      <ConfirmDialog
        isOpen={!!confirmTarget}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleToggleActive}
        title={confirmTarget?.isActive ? 'Nonaktifkan Staf' : 'Aktifkan Kembali Staf'}
        message={
          confirmTarget?.isActive
            ? `Nonaktifkan ${confirmTarget?.fullName}? Staf tidak akan bisa login, namun riwayat pekerjaan & absensinya tetap tersimpan.`
            : `Aktifkan kembali ${confirmTarget?.fullName}? Staf kembali bisa login ke sistem.`
        }
        confirmText={confirmTarget?.isActive ? 'Nonaktifkan' : 'Aktifkan'}
        variant={confirmTarget?.isActive ? 'danger' : 'primary'}
        loading={actionLoading}
      />
    </div>
  );
}

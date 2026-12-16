import { useState, useEffect, useCallback } from 'react';
import { CalendarDays, Clock, Loader2, RefreshCw } from 'lucide-react';
import { attendanceAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';
import StaffAttendanceCard from '../components/staff/StaffAttendanceCard';
import { getLocalIsoDate } from '../utils/bookingHelpers';
import { tanggal as tanggalId, jam, durasi } from '../utils/exportUtils';

const pad2 = (n) => String(n).padStart(2, '0');

const todayIso = getLocalIsoDate();
const monthStartIso = `${todayIso.substring(0, 7)}-01`;

export default function StaffAttendance() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [from, setFrom] = useState(monthStartIso);
  const [to, setTo] = useState(todayIso);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRecap = useCallback(async () => {
    setLoading(true);
    try {
      // Tanpa staffId → backend membatasi ke absensi milik user yang login.
      const res = await attendanceAPI.getAll({ from, to });
      setRecords(res.data || []);
    } catch {
      showToast('Gagal memuat rekap absensi', 'error');
    } finally {
      setLoading(false);
    }
  }, [from, to, showToast]);

  useEffect(() => {
    fetchRecap();
  }, [fetchRecap]);

  const totalMinutes = records.reduce((acc, r) => {
    if (!r.checkInAt || !r.checkOutAt) return acc;
    const mins = (new Date(r.checkOutAt) - new Date(r.checkInAt)) / 60000;
    return acc + Math.max(0, mins);
  }, 0);

  const formatTotal = (mins) => {
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    if (h === 0) return `${m} menit`;
    if (m === 0) return `${h} jam`;
    return `${h} jam ${m} menit`;
  };

  const setThisMonth = () => {
    setFrom(monthStartIso);
    setTo(todayIso);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-text-primary">Absen Saya</h1>
        <p className="text-xs text-text-muted mt-0.5">
          Catat kehadiran harian dan lihat rekap absensi pribadi Anda.
        </p>
      </div>

      {/* Absen masuk / pulang */}
      <StaffAttendanceCard key={user?.id || user?.username} user={user} onAttendanceChange={fetchRecap} />

      {/* Rekap pribadi */}
      <div className="rounded-xl bg-card-bg border border-border/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-border/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-primary" />
            <div>
              <h2 className="text-sm font-heading font-bold text-text-primary">Rekap Absensi Saya</h2>
              <p className="text-[11px] text-text-muted">Hari kehadiran &amp; lama bekerja per hari</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="px-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
            />
            <span className="text-text-muted text-xs">s/d</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="px-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
            />
            <button
              onClick={setThisMonth}
              className="px-3 py-2 rounded-lg bg-card-bg-alt border border-border text-xs font-label text-text-secondary hover:text-text-primary cursor-pointer"
            >
              Bulan Ini
            </button>
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchRecap}>
              Muat Ulang
            </Button>
          </div>
        </div>

        {/* Ringkasan */}
        <div className="grid grid-cols-2 gap-3 px-5 py-4 border-b border-border/60">
          <div className="p-3 rounded-lg bg-card-bg-alt border border-border">
            <span className="text-[11px] font-label text-text-muted uppercase block">Hari Hadir</span>
            <span className="text-xl font-heading font-bold text-text-primary mt-0.5 block">
              {records.length} hari
            </span>
          </div>
          <div className="p-3 rounded-lg bg-card-bg-alt border border-border">
            <span className="text-[11px] font-label text-text-muted uppercase block">Total Jam Kerja</span>
            <span className="text-xl font-heading font-bold text-emerald-400 mt-0.5 block">
              {formatTotal(totalMinutes)}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                <th className="py-3 px-5">Tanggal</th>
                <th className="py-3 px-5">Jam Masuk</th>
                <th className="py-3 px-5">Jam Pulang</th>
                <th className="py-3 px-5">Lama Bekerja</th>
                <th className="py-3 px-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-text-muted">
                    <Loader2 className="w-5 h-5 animate-spin inline-block" />
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-text-muted">
                    Belum ada data absensi pada rentang tanggal ini.
                  </td>
                </tr>
              ) : (
                [...records]
                  .sort((a, b) => String(b.attendanceDate).localeCompare(String(a.attendanceDate)))
                  .map((r) => (
                    <tr key={r.id ?? r.attendanceDate} className="hover:bg-card-bg/60 transition-colors">
                      <td className="py-3 px-5 text-text-primary">{tanggalId(r.attendanceDate)}</td>
                      <td className="py-3 px-5 font-mono text-text-primary">{jam(r.checkInAt)}</td>
                      <td className="py-3 px-5 font-mono text-text-primary">{jam(r.checkOutAt)}</td>
                      <td className="py-3 px-5 font-mono text-text-secondary">
                        {durasi(r.checkInAt, r.checkOutAt)}
                      </td>
                      <td className="py-3 px-5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-label font-semibold border ${
                            r.checkOutAt
                              ? 'bg-success/20 text-success border-success/45'
                              : 'bg-warning/24 text-warning border-warning/45'
                          }`}
                        >
                          {r.checkOutAt ? 'Lengkap' : 'Belum absen pulang'}
                        </span>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

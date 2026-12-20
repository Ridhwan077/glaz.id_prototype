import { useState, useEffect, useCallback } from 'react';
import {
  Clock,
  CheckCircle2,
  LogIn,
  LogOut,
  CalendarDays,
  Loader2,
} from 'lucide-react';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import { attendanceAPI } from '../../services/api';
import { useToast } from '../ui/Toast';
import { getLocalIsoDate } from '../../utils/bookingHelpers';

const formatTime = (iso) => {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
};

const getElapsedMinutesSince = (iso) => {
  if (!iso) return Infinity;
  const inTime = new Date(iso).getTime();
  if (!Number.isFinite(inTime)) return Infinity;
  return (Date.now() - inTime) / 60000;
};

/**
 * Daily attendance (check-in / check-out) widget for the Staff portal.
 * Backed by the real attendance API (/api/attendance) — no local mock.
 */
export default function StaffAttendanceCard({ user, onAttendanceChange }) {
  const { showToast } = useToast();
  const staffId = user?.staffId;
  const todayIso = getLocalIsoDate();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmEarlyOut, setConfirmEarlyOut] = useState(false);

  const loadAttendance = useCallback(async () => {
    if (!staffId) return;
    setLoading(true);
    try {
      const res = await attendanceAPI.getAll({ staffId });
      setRecords(res.data || []);
    } catch {
      showToast('Gagal memuat data absensi', 'error');
    } finally {
      setLoading(false);
    }
  }, [staffId, showToast]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const todayRecord = records.find((r) => r.attendanceDate === todayIso) || null;
  const isCheckedIn = Boolean(todayRecord?.checkInAt);
  const isCheckedOut = Boolean(todayRecord?.checkOutAt);

  const handleCheckIn = async () => {
    setBusy(true);
    try {
      const res = await attendanceAPI.checkIn(staffId ? { staffId } : {});
      showToast('Absen masuk tercatat', 'success');
      await loadAttendance();
      onAttendanceChange?.(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal melakukan absen masuk', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOut = async () => {
    setBusy(true);
    try {
      const res = await attendanceAPI.checkOut(staffId ? { staffId } : {});
      showToast('Absen pulang tercatat', 'success');
      setConfirmEarlyOut(false);
      await loadAttendance();
      onAttendanceChange?.(res.data);
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal melakukan absen pulang', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOutClick = () => {
    const elapsedMin = getElapsedMinutesSince(todayRecord?.checkInAt);
    if (elapsedMin >= 0 && elapsedMin < 5) {
      setConfirmEarlyOut(true);
      return;
    }
    handleCheckOut();
  };

  const recentHistory = [...records]
    .sort((a, b) => String(b.attendanceDate).localeCompare(String(a.attendanceDate)))
    .slice(0, 4);

  return (
    <div className="rounded-xl bg-card-bg border border-border/80 p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-label font-bold uppercase tracking-wider text-primary">
              Absensi Harian Staf
            </span>
            {loading ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-label bg-card-bg-alt text-text-muted border border-border">
                <Loader2 className="w-3 h-3 animate-spin" /> Memuat
              </span>
            ) : isCheckedOut ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-success/20 text-success border border-success/45">
                Shift Selesai
              </span>
            ) : isCheckedIn ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-primary/18 text-primary border border-primary/30">
                Sedang Bertugas
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-warning/24 text-warning border border-warning/45">
                Belum Absen Masuk
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary pt-1">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-text-muted" />
              Masuk:{' '}
              <strong className="font-mono text-text-primary">{formatTime(todayRecord?.checkInAt)}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-text-muted" />
              Pulang:{' '}
              <strong className="font-mono text-text-primary">{formatTime(todayRecord?.checkOutAt)}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isCheckedIn && (
            <Button variant="primary" size="sm" icon={LogIn} onClick={handleCheckIn} loading={busy}>
              Absen Masuk
            </Button>
          )}

          {isCheckedIn && !isCheckedOut && (
            <Button variant="secondary" size="sm" icon={LogOut} onClick={handleCheckOutClick} loading={busy}>
              Absen Pulang
            </Button>
          )}

          {isCheckedOut && (
            <span className="text-xs font-label text-success px-3 py-1.5 rounded-lg bg-success/18 border border-success/32">
              Absensi hari ini lengkap
            </span>
          )}
        </div>
      </div>

      {recentHistory.length > 0 && (
        <div className="pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
            <CalendarDays className="w-3.5 h-3.5 text-text-muted" />
            <span>Riwayat terakhir:</span>
            {recentHistory.map((item) => (
              <span
                key={item.id ?? item.attendanceDate}
                className="px-2 py-0.5 rounded bg-card-bg-alt border border-border text-text-secondary font-mono text-[10px]"
              >
                {item.attendanceDate}: {formatTime(item.checkInAt)}–{item.checkOutAt ? formatTime(item.checkOutAt) : '…'}
              </span>
            ))}
          </div>
          <span className="text-[10px] text-text-muted italic">
            Tersinkronisasi dengan database absensi
          </span>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmEarlyOut}
        onClose={() => setConfirmEarlyOut(false)}
        onConfirm={handleCheckOut}
        title="Konfirmasi Absen Pulang Lebih Awal"
        message="Anda baru saja melakukan absen masuk (kurang dari 5 menit yang lalu). Yakin ingin absen pulang sekarang? Data absen pulang tidak dapat diubah kembali."
        confirmText="Ya, Absen Pulang"
        cancelText="Batal"
        variant="warning"
        loading={busy}
      />
    </div>
  );
}

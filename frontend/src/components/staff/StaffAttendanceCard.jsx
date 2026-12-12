import { useState } from 'react';
import {
  Clock,
  CheckCircle2,
  LogIn,
  LogOut,
  MapPin,
  CalendarDays,
} from 'lucide-react';
import Button from '../ui/Button';
import { getLocalIsoDate } from '../../utils/bookingHelpers';

const STORAGE_PREFIX = 'glazid_staff_attendance_';

function loadAttendanceRecords(userKey) {
  if (!userKey) return {};
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userKey}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveAttendanceRecords(userKey, records) {
  if (!userKey) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userKey}`, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

function formatCurrentTime() {
  return new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * Daily attendance (check-in / check-out) widget for Staff portal.
 * Persists per-user attendance locally until backend attendance API is connected.
 */
export default function StaffAttendanceCard({ user, onAttendanceChange }) {
  const userKey = user?.id || user?.username;
  const todayIso = getLocalIsoDate();

  const [records, setRecords] = useState(() => loadAttendanceRecords(userKey));
  const [workMode, setWorkMode] = useState(
    () => loadAttendanceRecords(userKey)[todayIso]?.workMode || 'WORKSHOP'
  );

  const todayRecord = records[todayIso] || null;

  const updateTodayRecord = (nextRecord) => {
    const updated = {
      ...records,
      [todayIso]: nextRecord,
    };
    setRecords(updated);
    saveAttendanceRecords(userKey, updated);
    if (onAttendanceChange) {
      onAttendanceChange(nextRecord);
    }
  };

  const handleCheckIn = () => {
    const nowTime = formatCurrentTime();
    updateTodayRecord({
      date: todayIso,
      checkIn: nowTime,
      checkOut: null,
      workMode,
      status: 'PRESENT',
    });
  };

  const handleCheckOut = () => {
    if (!todayRecord) return;
    const nowTime = formatCurrentTime();
    updateTodayRecord({
      ...todayRecord,
      checkOut: nowTime,
      status: 'COMPLETED',
    });
  };

  const recentHistory = Object.values(records)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 4);

  const isCheckedIn = Boolean(todayRecord?.checkIn);
  const isCheckedOut = Boolean(todayRecord?.checkOut);

  return (
    <div className="rounded-xl bg-card-bg border border-border/80 p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-label font-bold uppercase tracking-wider text-emerald-400">
              Absensi Harian Staf
            </span>
            {isCheckedOut ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Shift Selesai
              </span>
            ) : isCheckedIn ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-emerald-500/12 text-emerald-400 border border-emerald-500/30">
                Sedang Bertugas
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-warning/15 text-warning border border-warning/30">
                Belum Absen Masuk
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary pt-1">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-text-muted" />
              Masuk:{' '}
              <strong className="font-mono text-text-primary">
                {todayRecord?.checkIn ? `${todayRecord.checkIn} WIB` : '--:--'}
              </strong>
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-text-muted" />
              Pulang:{' '}
              <strong className="font-mono text-text-primary">
                {todayRecord?.checkOut ? `${todayRecord.checkOut} WIB` : '--:--'}
              </strong>
            </span>
            {todayRecord?.workMode && (
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-text-muted" />
                {todayRecord.workMode === 'HOME_SERVICE' ? 'Tim Home Service' : 'Studio Workshop'}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isCheckedIn && (
            <>
              <select
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value)}
                aria-label="Lokasi kerja hari ini"
                className="px-3 py-1.5 rounded-lg bg-input-bg border border-input-border text-xs font-label text-text-primary focus:outline-none focus:border-primary"
              >
                <option value="WORKSHOP">Studio Workshop</option>
                <option value="HOME_SERVICE">Home Service</option>
              </select>
              <Button variant="primary" size="sm" icon={LogIn} onClick={handleCheckIn}>
                Absen Masuk
              </Button>
            </>
          )}

          {isCheckedIn && !isCheckedOut && (
            <Button variant="secondary" size="sm" icon={LogOut} onClick={handleCheckOut}>
              Absen Pulang
            </Button>
          )}

          {isCheckedOut && (
            <span className="text-xs font-label text-emerald-400 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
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
                key={item.date}
                className="px-2 py-0.5 rounded bg-card-bg-alt border border-border text-text-secondary font-mono text-[10px]"
              >
                {item.date}: {item.checkIn || '--'}–{item.checkOut || '...'}
              </span>
            ))}
          </div>
          <span className="text-[10px] text-text-muted italic">
            Tersimpan lokal di perangkat (menunggu sinkronisasi API absensi)
          </span>
        </div>
      )}
    </div>
  );
}

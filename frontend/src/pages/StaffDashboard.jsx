import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Wrench,
  CheckCircle,
  BellRing,
  Loader2,
  Calendar,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { dashboardAPI, bookingAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import StaffAttendanceCard from '../components/staff/StaffAttendanceCard';
import StaffTaskCard from '../components/staff/StaffTaskCard';
import StaffTaskDetailModal from '../components/staff/StaffTaskDetailModal';
import { getMinutesUntilStart, hasScheduleChange } from '../utils/bookingHelpers';

export default function StaffDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [confirmDoneTask, setConfirmDoneTask] = useState(null);
  const { showToast } = useToast();

  const fetchStaffData = useCallback(async () => {
    try {
      const res = await dashboardAPI.getStaffDashboard();
      setData(res.data);
    } catch {
      showToast('Gagal memuat tugas staf', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    dashboardAPI
      .getStaffDashboard()
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch(() => {
        if (active) showToast('Gagal memuat tugas staf', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const executeStatusUpdate = async (bookingId, newStatus) => {
    setUpdatingId(bookingId);
    try {
      await bookingAPI.updateStatus(bookingId, newStatus);
      const label = newStatus === 'IN_PROGRESS' ? 'Sedang Dikerjakan' : 'Selesai';
      showToast(`Status pekerjaan diperbarui menjadi ${label}.`, 'success');
      await fetchStaffData();
      setSelectedTask((prev) =>
        prev && prev.id === bookingId ? { ...prev, status: newStatus } : prev
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal memperbarui status pekerjaan', 'error');
    } finally {
      setUpdatingId(null);
      setConfirmDoneTask(null);
    }
  };

  const handleRequestStatusUpdate = (bookingId, newStatus) => {
    if (newStatus === 'DONE') {
      const target = (data?.assignedTasks || []).find((t) => t.id === bookingId) || { id: bookingId };
      setConfirmDoneTask(target);
      return;
    }
    executeStatusUpdate(bookingId, newStatus);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
        <p className="text-sm font-label text-text-muted">Memuat jadwal dan tugas Anda...</p>
      </div>
    );
  }

  const {
    staffName,
    position,
    currentDateFormatted,
    totalTasksToday = 0,
    completedTasksToday = 0,
    pendingTasksToday = 0,
    assignedTasks = [],
  } = data || {};

  const inProgressCount = assignedTasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const rescheduledCount = assignedTasks.filter((t) => hasScheduleChange(t)).length;
  const reminderSoonCount = assignedTasks.filter((t) => {
    if (t.status !== 'PENDING' && t.status !== 'SCHEDULED') return false;
    const diff = getMinutesUntilStart(t.bookingDate, t.startTime);
    return diff !== null && diff >= -10 && diff <= 30;
  }).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Halo, {staffName || user?.fullName}
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            {position || 'Teknisi Detailer'} • {currentDateFormatted || 'Hari Ini'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/my-schedule">
            <Button variant="outline" size="sm" icon={Calendar}>
              Lihat Jadwal Saya
            </Button>
          </Link>
          <Link to="/my-tasks">
            <Button variant="secondary" size="sm" icon={ArrowRight} iconPosition="right">
              Semua Tugas Saya
            </Button>
          </Link>
        </div>
      </div>

      {/* Daily Attendance Card (Absensi Staf) */}
      <StaffAttendanceCard key={user?.id || user?.username} user={user} />

      {/* Operational KPI Cards for Staff (Non-Financial) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
              Tugas Hari Ini
            </span>
            <span className="text-2xl font-heading font-bold text-text-primary mt-1 block">
              {totalTasksToday} Unit
            </span>
            <span className="text-[10px] text-text-muted mt-1 block">
              {pendingTasksToday} belum selesai • {inProgressCount} sedang dikerjakan
            </span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/12 text-emerald-400">
            <Wrench className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
              Selesai Dikerjakan
            </span>
            <span className="text-2xl font-heading font-bold text-emerald-400 mt-1 block">
              {completedTasksToday} Unit
            </span>
            <span className="text-[10px] text-emerald-400/80 mt-1 block">
              Siap inspeksi akhir & serah terima
            </span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400">
            <CheckCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
              Notifikasi Jadwal
            </span>
            <span className="text-2xl font-heading font-bold text-warning mt-1 block">
              {rescheduledCount + reminderSoonCount} Info
            </span>
            <span className="text-[10px] text-text-muted mt-1 block">
              {rescheduledCount} perubahan jadwal • {reminderSoonCount} mulai ≤30 mnt
            </span>
          </div>
          <div className="p-3 rounded-xl bg-warning/10 text-warning border border-warning/20">
            <BellRing className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Assigned Tasks Today */}
      <div className="rounded-xl bg-card-bg border border-border/80 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-heading font-bold text-text-primary">
              Daftar Penugasan Unit Hari Ini ({assignedTasks.length} Mobil)
            </h2>
            <p className="text-[11px] text-text-muted mt-0.5 flex items-center gap-1.5">
              <Lock className="w-3 h-3" />
              Menampilkan tugas khusus untuk Anda. Pengubahan jadwal hanya dilakukan oleh Owner.
            </p>
          </div>
          <Link
            to="/my-tasks"
            className="text-xs font-label font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Lihat Jadwal Mendatang</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {assignedTasks.length === 0 ? (
          <div className="py-12 text-center text-text-muted text-xs">
            Belum ada penugasan pengerjaan unit untuk Anda hari ini.
          </div>
        ) : (
          <div className="space-y-4">
            {assignedTasks.map((task) => (
              <StaffTaskCard
                key={task.id}
                task={task}
                onSelectDetail={setSelectedTask}
                onStatusUpdate={handleRequestStatusUpdate}
                updatingId={updatingId}
              />
            ))}
          </div>
        )}
      </div>

      {/* Task Detail Modal (No financial info) */}
      <StaffTaskDetailModal
        booking={selectedTask}
        isOpen={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        onStatusUpdate={handleRequestStatusUpdate}
        updating={Boolean(selectedTask && updatingId === selectedTask.id)}
      />

      {/* Confirm DONE Dialog */}
      <ConfirmDialog
        isOpen={Boolean(confirmDoneTask)}
        onClose={() => setConfirmDoneTask(null)}
        onConfirm={() => executeStatusUpdate(confirmDoneTask.id, 'DONE')}
        title="Konfirmasi Pekerjaan Selesai"
        message={`Tandai pengerjaan ${confirmDoneTask?.vehicleBrand || 'unit'} ${confirmDoneTask?.vehicleModel || ''} (#${confirmDoneTask?.id}) sebagai SELESAI?`}
        confirmText="Ya, Tandai Selesai"
        variant="primary"
        loading={Boolean(confirmDoneTask && updatingId === confirmDoneTask.id)}
      />
    </div>
  );
}

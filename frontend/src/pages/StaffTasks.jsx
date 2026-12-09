import { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, Loader2, Lock, ClipboardList } from 'lucide-react';
import { bookingAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import StaffTaskCard from '../components/staff/StaffTaskCard';
import StaffTaskDetailModal from '../components/staff/StaffTaskDetailModal';
import { getLocalIsoDate, hasScheduleChange } from '../utils/bookingHelpers';

const TAB_FILTERS = [
  { key: 'ALL', label: 'Semua Tugas' },
  { key: 'TODAY', label: 'Hari Ini' },
  { key: 'UPCOMING', label: 'Mendatang' },
  { key: 'RESCHEDULED', label: 'Perubahan Jadwal' },
  { key: 'DONE', label: 'Riwayat Selesai' },
];

export default function StaffTasks() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [selectedTask, setSelectedTask] = useState(null);
  const [confirmDoneTask, setConfirmDoneTask] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const staffId = user?.staffId;

  const fetchMyTasks = useCallback(async () => {
    if (!staffId) {
      setTasks([]);
      setLoading(false);
      return;
    }
    try {
      // Strictly fetch only bookings assigned to this staff
      const res = await bookingAPI.getAll({ staffId });
      setTasks(res.data || []);
    } catch {
      showToast('Gagal memuat daftar tugas Anda', 'error');
    } finally {
      setLoading(false);
    }
  }, [staffId, showToast]);

  useEffect(() => {
    let active = true;
    if (!staffId) {
      Promise.resolve().then(() => {
        if (active) {
          setTasks([]);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }
    bookingAPI
      .getAll({ staffId })
      .then((res) => {
        if (active) setTasks(res.data || []);
      })
      .catch(() => {
        if (active) showToast('Gagal memuat daftar tugas Anda', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [staffId, showToast]);

  const executeStatusUpdate = async (bookingId, newStatus) => {
    setUpdatingId(bookingId);
    try {
      await bookingAPI.updateStatus(bookingId, newStatus);
      const label = newStatus === 'IN_PROGRESS' ? 'Sedang Dikerjakan' : 'Selesai';
      showToast(`Progres pekerjaan diperbarui menjadi ${label}.`, 'success');
      await fetchMyTasks();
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
      const target = tasks.find((t) => t.id === bookingId) || { id: bookingId };
      setConfirmDoneTask(target);
      return;
    }
    executeStatusUpdate(bookingId, newStatus);
  };

  const todayIso = getLocalIsoDate();

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (activeTab === 'TODAY' && t.bookingDate !== todayIso) return false;
      if (activeTab === 'UPCOMING' && !(t.bookingDate > todayIso && t.status !== 'CANCELLED')) {
        return false;
      }
      if (activeTab === 'RESCHEDULED' && !hasScheduleChange(t)) return false;
      if (activeTab === 'DONE' && t.status !== 'DONE') return false;

      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;

      if (q) {
        const haystack = [
          t.customerName,
          t.vehicleBrand,
          t.vehicleModel,
          t.vehiclePlateNumber,
          t.packageName,
          t.homeServiceAddress,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [tasks, activeTab, statusFilter, search, todayIso]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-text-primary">
          Daftar Tugas & Penugasan Saya
        </h1>
        <p className="text-xs text-text-muted mt-0.5 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" />
          Menampilkan pekerjaan yang ditugaskan kepada Anda. Perubahan jadwal & pengelolaan data hanya dilakukan oleh Owner.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {TAB_FILTERS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card-bg border border-border text-text-secondary hover:text-text-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & Status Filter */}
      <div className="p-4 rounded-xl bg-card-bg border border-border/80 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kendaraan, plat nomor, pelanggan, atau paket..."
            className="w-full pl-9 pr-4 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-input-bg border border-input-border text-xs font-label text-text-primary focus:outline-none focus:border-primary"
        >
          <option value="ALL">Semua Status</option>
          <option value="PENDING">Menunggu</option>
          <option value="SCHEDULED">Terjadwal</option>
          <option value="IN_PROGRESS">Sedang Dikerjakan</option>
          <option value="DONE">Selesai</option>
          <option value="CANCELLED">Dibatalkan</option>
        </select>
      </div>

      {/* Tasks List */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
          <p className="text-xs font-label text-text-muted">Memuat daftar penugasan Anda...</p>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="p-12 rounded-xl bg-card-bg border border-border/80 text-center space-y-2">
          <ClipboardList className="w-8 h-8 text-text-muted mx-auto opacity-60" />
          <p className="text-sm font-heading font-semibold text-text-primary">
            Tidak ada tugas yang cocok
          </p>
          <p className="text-xs text-text-muted">
            Coba ubah filter atau kata kunci pencarian untuk melihat jadwal penugasan lainnya.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredTasks.map((task) => (
            <StaffTaskCard
              key={task.id}
              task={task}
              showDate
              onSelectDetail={setSelectedTask}
              onStatusUpdate={handleRequestStatusUpdate}
              updatingId={updatingId}
            />
          ))}
        </div>
      )}

      {/* Detail Modal */}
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

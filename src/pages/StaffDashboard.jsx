import { useState, useEffect } from 'react';
import {
  Wrench,
  Calendar,
  CheckCircle,
  Clock,
  Car,
  MapPin,
  Phone,
  AlertCircle,
  User,
  DollarSign,
  Loader2,
} from 'lucide-react';
import { dashboardAPI, bookingAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import LicensePlate from '../components/ui/LicensePlate';
import StatusBadge from '../components/ui/StatusBadge';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export default function StaffDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  const fetchStaffData = async () => {
    try {
      const res = await dashboardAPI.getStaffDashboard();
      setData(res.data);
    } catch (err) {
      showToast('Gagal memuat tugas staf', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaffData();
  }, []);

  const handleUpdateTaskStatus = async (bookingId, newStatus) => {
    try {
      await bookingAPI.updateStatus(bookingId, newStatus);
      showToast(`Status tugas berhasil diubah ke ${newStatus}!`, 'success');
      fetchStaffData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mengubah status', 'error');
    }
  };

  const formatRupiah = (val) => {
    if (!val) return 'Rp 0';
    return 'Rp ' + Number(val).toLocaleString('id-ID');
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
        <p className="text-sm font-label text-text-muted">Memuat tugas pengerjaan Anda...</p>
      </div>
    );
  }

  const {
    staffName,
    position,
    currentDateFormatted,
    totalTasksToday,
    completedTasksToday,
    pendingTasksToday,
    commissionToday,
    assignedTasks = [],
  } = data || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-text-primary">
          Halo, {staffName || user?.fullName}
        </h1>
        <p className="text-xs text-text-muted mt-0.5">
          {position || 'Teknisi Detailer'} • {currentDateFormatted || 'Hari Ini'}
        </p>
      </div>

      {/* KPI Cards for Staff */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
              Tugas Hari Ini
            </span>
            <span className="text-2xl font-heading font-bold text-text-primary mt-1 block">
              {totalTasksToday ?? 0} Unit
            </span>
            <span className="text-[10px] text-text-muted mt-1 block">
              {pendingTasksToday ?? 0} menunggu pengerjaan
            </span>
          </div>
          <div className="p-3 rounded-xl bg-primary/20 text-emerald-400">
            <Wrench className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
              Selesai Dikerjakan
            </span>
            <span className="text-2xl font-heading font-bold text-emerald-400 mt-1 block">
              {completedTasksToday ?? 0} Unit
            </span>
            <span className="text-[10px] text-emerald-400/80 mt-1 block">
              Siap serah terima unit
            </span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400">
            <CheckCircle className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
              Estimasi Komisi Hari Ini
            </span>
            <span className="text-2xl font-heading font-black text-emerald-300 mt-1 block">
              {formatRupiah(commissionToday ?? 0)}
            </span>
            <span className="text-[10px] text-text-muted mt-1 block">
              5% dari unit yang sudah selesai
            </span>
          </div>
          <div className="p-3 rounded-xl bg-card-bg-alt text-emerald-300 border border-border">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Assigned Tasks List */}
      <div className="rounded-xl bg-card-bg border border-border/80 p-6 space-y-4">
        <h2 className="text-sm font-heading font-bold text-text-primary">
          Daftar Penugasan Unit Hari Ini ({assignedTasks.length} Mobil)
        </h2>

        {assignedTasks.length === 0 ? (
          <div className="py-12 text-center text-text-muted text-xs">
            Belum ada penugasan pengerjaan unit untuk Anda hari ini.
          </div>
        ) : (
          <div className="space-y-4">
            {assignedTasks.map((t) => (
              <div
                key={t.id}
                className="p-5 rounded-xl bg-card-bg-alt border border-border flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-bold text-text-primary text-base">
                      {t.vehicleBrand} {t.vehicleModel}
                    </span>
                    <LicensePlate plateNumber={t.vehiclePlateNumber} />
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/20 text-emerald-400 border border-primary/40">
                      Size {t.vehicleSize}
                    </span>
                    <StatusBadge status={t.status} />
                  </div>

                  <div className="text-xs text-text-secondary flex flex-wrap items-center gap-4">
                    <span className="flex items-center gap-1 font-mono text-text-primary">
                      <Clock className="w-3.5 h-3.5 text-text-muted" />
                      {t.startTime ? t.startTime.substring(0, 5) : '09:00'} WIB ({t.estimatedDurationHours} Jam)
                    </span>
                    <span className="flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-text-muted" />
                      {t.customerName} ({t.customerPhone})
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-text-muted" />
                      {t.location === 'WORKSHOP' ? 'Studio Workshop' : `Home Service: ${t.homeServiceAddress || '-'}`}
                    </span>
                  </div>

                  <div className="text-xs text-emerald-400 font-medium">
                    Paket: {t.packageName} {t.productName ? `(${t.productName})` : ''}
                  </div>

                  {t.notes && (
                    <div className="p-2.5 rounded bg-[#241F16] border border-[#523A1E] text-[11px] text-[#F7D8A5]">
                      Catatan: {t.notes}
                    </div>
                  )}
                </div>

                {/* Staff Actions for Task */}
                <div className="flex items-center gap-2 self-end md:self-center">
                  {t.status === 'PENDING' || t.status === 'SCHEDULED' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleUpdateTaskStatus(t.id, 'IN_PROGRESS')}
                    >
                      Mulai Pengerjaan
                    </Button>
                  ) : t.status === 'IN_PROGRESS' ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleUpdateTaskStatus(t.id, 'DONE')}
                    >
                      Tandai Selesai (Done)
                    </Button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-400 px-3 py-1 rounded bg-emerald-500/10 border border-emerald-500/20">
                      Selesai
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


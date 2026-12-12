import {
  Car,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  Users2,
  AlertTriangle,
  ExternalLink,
  MessageCircle,
  Calendar,
  Wrench,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import LicensePlate from '../ui/LicensePlate';
import StatusBadge from '../ui/StatusBadge';
import {
  extractScheduleChanges,
  formatIndonesianDate,
  formatTimeRange,
  getGoogleMapsUrl,
  getWhatsAppUrl,
  stripRescheduleMarkers,
} from '../../utils/bookingHelpers';

const PROGRESS_STEPS = [
  { key: 'SCHEDULED', label: 'Terjadwal' },
  { key: 'IN_PROGRESS', label: 'Sedang Dikerjakan' },
  { key: 'DONE', label: 'Selesai' },
];

/**
 * Read-only operational detail modal for Staff.
 * Intentionally excludes all pricing, discounts, payment status, and commission figures.
 */
export default function StaffTaskDetailModal({
  booking,
  isOpen,
  onClose,
  onStatusUpdate,
  updating = false,
}) {
  if (!booking) return null;

  const scheduleChanges = extractScheduleChanges(booking.notes);
  const cleanNotes = stripRescheduleMarkers(booking.notes);
  const addressText =
    booking.location === 'HOME_SERVICE'
      ? booking.homeServiceAddress || booking.customerAddress
      : 'Studio Workshop Utama GLAZ.ID';
  const mapsUrl =
    booking.location === 'HOME_SERVICE' ? getGoogleMapsUrl(addressText) : null;
  const waUrl = getWhatsAppUrl(booking.customerPhone);

  const currentStepIndex =
    booking.status === 'DONE'
      ? 2
      : booking.status === 'IN_PROGRESS'
        ? 1
        : booking.status === 'CANCELLED'
          ? -1
          : 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Detail Penugasan #${booking.id}`}
      subtitle={`${formatIndonesianDate(booking.bookingDate)} • ${formatTimeRange(
        booking.startTime,
        booking.estimatedDurationHours
      )}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4 text-xs">
        {/* Status & Progress Bar */}
        <div className="p-4 rounded-xl bg-card-bg-alt border border-border space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-label font-semibold uppercase text-text-muted">
              Progres Pekerjaan
            </span>
            <StatusBadge status={booking.status} />
          </div>

          {booking.status !== 'CANCELLED' && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {PROGRESS_STEPS.map((step, idx) => {
                const isDone = idx <= currentStepIndex;
                return (
                  <div
                    key={step.key}
                    className={`px-3 py-2 rounded-lg border text-center font-label text-[11px] font-medium flex items-center justify-center gap-1.5 ${
                      isDone
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400'
                        : 'bg-page-bg/50 border-border text-text-muted'
                    }`}
                  >
                    {idx === 2 && isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : idx === 1 && currentStepIndex === 1 ? (
                      <Wrench className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Calendar className="w-3.5 h-3.5 opacity-60" />
                    )}
                    <span>{step.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Schedule Change Highlight */}
        {scheduleChanges.length > 0 && (
          <div className="p-3.5 rounded-xl bg-notice-warning-bg border border-notice-warning-border text-notice-warning-text space-y-1.5">
            <div className="flex items-center gap-2 font-heading font-bold text-xs text-warning">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>Terdapat Perubahan Jadwal dari Owner</span>
            </div>
            <ul className="space-y-1 pl-6 list-disc text-[11px]">
              {scheduleChanges.map((change, index) => (
                <li key={index}>{change}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Vehicle & Treatment Package */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-card-bg-alt border border-border space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-heading font-bold text-xs">
              <Car className="w-4 h-4" />
              <span>Detail Kendaraan</span>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-heading font-bold text-text-primary">
                {booking.vehicleBrand} {booking.vehicleModel}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <LicensePlate plateNumber={booking.vehiclePlateNumber} />
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/12 text-emerald-400 border border-emerald-500/30">
                  Size {booking.vehicleSize}
                </span>
                {booking.vehicleColor && (
                  <span className="text-[11px] text-text-secondary">
                    Warna: {booking.vehicleColor}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-card-bg-alt border border-border space-y-2.5">
            <div className="flex items-center gap-2 text-emerald-400 font-heading font-bold text-xs">
              <ShieldCheck className="w-4 h-4" />
              <span>Paket Treatment</span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-heading font-bold text-text-primary">
                {booking.packageName}
              </p>
              <p className="text-[11px] text-text-secondary">
                {booking.categoryName}
                {booking.productName ? ` • Produk: ${booking.productName}` : ''}
              </p>
              {(booking.warrantyDuration || booking.maintenanceInterval) && (
                <p className="text-[11px] text-emerald-400/90 pt-0.5">
                  {booking.warrantyDuration ? `Garansi: ${booking.warrantyDuration}` : ''}
                  {booking.warrantyDuration && booking.maintenanceInterval ? ' • ' : ''}
                  {booking.maintenanceInterval ? `Maintenance: ${booking.maintenanceInterval}` : ''}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Customer & Location */}
        <div className="p-4 rounded-xl bg-card-bg-alt border border-border space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-400 font-heading font-bold text-xs">
              <User className="w-4 h-4" />
              <span>Pelanggan & Lokasi Layanan</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                booking.location === 'HOME_SERVICE'
                  ? 'bg-info/15 text-info border border-info/30'
                  : 'bg-emerald-500/12 text-emerald-400 border border-emerald-500/30'
              }`}
            >
              {booking.location === 'HOME_SERVICE' ? 'Home Service' : 'Workshop Studio'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <span className="text-[11px] text-text-muted block">Nama & Kontak Pelanggan</span>
              <p className="text-sm font-semibold text-text-primary">{booking.customerName}</p>
              <div className="flex items-center gap-2 pt-0.5">
                <span className="flex items-center gap-1 font-mono text-text-secondary">
                  <Phone className="w-3.5 h-3.5 text-text-muted" />
                  {booking.customerPhone || '-'}
                </span>
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30 text-[10px] font-label font-semibold transition-colors"
                  >
                    <MessageCircle className="w-3 h-3" />
                    WhatsApp
                  </a>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-text-muted block">Alamat Pengerjaan</span>
              <p className="text-text-primary flex items-start gap-1.5 leading-relaxed">
                <MapPin className="w-3.5 h-3.5 text-text-muted mt-0.5 flex-shrink-0" />
                <span>{addressText || '-'}</span>
              </p>
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-card-bg border border-border-light text-emerald-400 hover:text-emerald-300 text-[11px] font-label font-semibold transition-colors mt-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  Buka Lokasi di Google Maps
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Schedule Time & Assigned Team */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-card-bg-alt border border-border space-y-1.5">
            <span className="text-[11px] text-text-muted flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Waktu & Estimasi Durasi
            </span>
            <p className="text-sm font-mono font-semibold text-text-primary">
              {formatTimeRange(booking.startTime, booking.estimatedDurationHours)}
            </p>
            <p className="text-[11px] text-text-secondary">
              Estimasi pengerjaan: {booking.estimatedDurationHours || '-'} jam
            </p>
          </div>

          <div className="p-4 rounded-xl bg-card-bg-alt border border-border space-y-1.5">
            <span className="text-[11px] text-text-muted flex items-center gap-1.5">
              <Users2 className="w-3.5 h-3.5" />
              Staf Bertugas
            </span>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {booking.assignedStaff && booking.assignedStaff.length > 0 ? (
                booking.assignedStaff.map((s) => (
                  <span
                    key={s.id}
                    className="px-2.5 py-1 rounded-md bg-card-bg border border-border text-[11px] text-text-primary font-medium"
                  >
                    {s.fullName}
                    {s.position ? ` (${s.position})` : ''}
                  </span>
                ))
              ) : (
                <span className="text-text-muted">-</span>
              )}
            </div>
          </div>
        </div>

        {/* Special Notes */}
        {cleanNotes && (
          <div className="p-3.5 rounded-xl bg-card-bg-alt border border-border space-y-1">
            <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
              Catatan Khusus Kendaraan / Pelanggan
            </span>
            <p className="text-xs text-text-primary leading-relaxed">{cleanNotes}</p>
          </div>
        )}

        {/* Footer Policy Notice + Actions */}
        <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
            <Lock className="w-3.5 h-3.5 text-text-muted flex-shrink-0" />
            <span>Perubahan jadwal atau data booking hanya dapat dilakukan oleh Owner.</span>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            {onStatusUpdate && (booking.status === 'PENDING' || booking.status === 'SCHEDULED') && (
              <Button
                variant="primary"
                size="sm"
                loading={updating}
                onClick={() => onStatusUpdate(booking.id, 'IN_PROGRESS')}
              >
                Mulai Pengerjaan
              </Button>
            )}
            {onStatusUpdate && booking.status === 'IN_PROGRESS' && (
              <Button
                variant="secondary"
                size="sm"
                loading={updating}
                onClick={() => onStatusUpdate(booking.id, 'DONE')}
              >
                Tandai Selesai
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

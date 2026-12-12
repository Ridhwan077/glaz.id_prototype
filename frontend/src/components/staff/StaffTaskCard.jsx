import {
  Clock,
  MapPin,
  Phone,
  User,
  Eye,
  AlertTriangle,
  BellRing,
  ExternalLink,
} from 'lucide-react';
import LicensePlate from '../ui/LicensePlate';
import StatusBadge from '../ui/StatusBadge';
import Button from '../ui/Button';
import {
  formatIndonesianDate,
  formatTimeRange,
  getGoogleMapsUrl,
  getMinutesUntilStart,
  hasScheduleChange,
  stripRescheduleMarkers,
} from '../../utils/bookingHelpers';

/**
 * Reusable non-financial task card for Staff views.
 * Never renders prices, discounts, payment status, or commission figures.
 */
export default function StaffTaskCard({
  task,
  showDate = false,
  onSelectDetail,
  onStatusUpdate,
  updatingId = null,
}) {
  const isRescheduled = hasScheduleChange(task);
  const cleanNotes = stripRescheduleMarkers(task.notes);
  const minutesUntil =
    task.status === 'PENDING' || task.status === 'SCHEDULED'
      ? getMinutesUntilStart(task.bookingDate, task.startTime)
      : null;
  const isReminderSoon = minutesUntil !== null && minutesUntil >= -10 && minutesUntil <= 30;
  const addressText =
    task.location === 'HOME_SERVICE'
      ? task.homeServiceAddress || task.customerAddress
      : null;
  const mapsUrl = addressText ? getGoogleMapsUrl(addressText) : null;
  const isBusy = updatingId === task.id;

  return (
    <div className="p-5 rounded-xl bg-card-bg-alt border border-border hover:border-border-light transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-2.5 flex-1 min-w-0">
        {/* Top Badges & Vehicle Name */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-heading font-bold text-text-primary text-base">
            {task.vehicleBrand} {task.vehicleModel}
          </span>
          <LicensePlate plateNumber={task.vehiclePlateNumber} />
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/12 text-emerald-400 border border-emerald-500/30">
            Size {task.vehicleSize}
          </span>
          <StatusBadge status={task.status} />

          {isRescheduled && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-warning/15 text-warning border border-warning/30">
              <AlertTriangle className="w-3 h-3" />
              Perubahan Jadwal
            </span>
          )}

          {isReminderSoon && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-label font-semibold bg-info/15 text-info border border-info/30">
              <BellRing className="w-3 h-3" />
              {minutesUntil <= 0 ? 'Jadwal Dimulai' : `Mulai ${minutesUntil} mnt lagi`}
            </span>
          )}
        </div>

        {/* Date, Time, Customer, Location */}
        <div className="text-xs text-text-secondary flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {showDate && (
            <span className="font-label font-medium text-text-primary">
              {formatIndonesianDate(task.bookingDate)}
            </span>
          )}
          <span className="flex items-center gap-1 font-mono text-text-primary">
            <Clock className="w-3.5 h-3.5 text-text-muted" />
            {formatTimeRange(task.startTime, task.estimatedDurationHours)} ({task.estimatedDurationHours} Jam)
          </span>
          <span className="flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-text-muted" />
            {task.customerName}
          </span>
          <span className="flex items-center gap-1 font-mono">
            <Phone className="w-3.5 h-3.5 text-text-muted" />
            {task.customerPhone || '-'}
          </span>
        </div>

        {/* Location & Google Maps */}
        <div className="text-xs text-text-secondary flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-text-muted flex-shrink-0" />
            {task.location === 'WORKSHOP'
              ? 'Studio Workshop Utama'
              : `Home Service: ${addressText || '-'}`}
          </span>
          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 underline font-label"
            >
              <ExternalLink className="w-3 h-3" />
              Google Maps
            </a>
          )}
        </div>

        {/* Service Package (no price) */}
        <div className="text-xs text-emerald-400 font-medium">
          Paket: {task.packageName} {task.productName ? `(${task.productName})` : ''}
        </div>

        {cleanNotes && (
          <div className="p-2.5 rounded bg-notice-warning-bg border border-notice-warning-border text-[11px] text-notice-warning-text">
            Catatan: {cleanNotes}
          </div>
        )}
      </div>

      {/* Staff Actions */}
      <div className="flex flex-wrap items-center gap-2 self-end lg:self-center flex-shrink-0">
        {onSelectDetail && (
          <Button variant="outline" size="sm" icon={Eye} onClick={() => onSelectDetail(task)}>
            Detail
          </Button>
        )}

        {onStatusUpdate && (task.status === 'PENDING' || task.status === 'SCHEDULED') && (
          <Button
            variant="primary"
            size="sm"
            loading={isBusy}
            onClick={() => onStatusUpdate(task.id, 'IN_PROGRESS')}
          >
            Mulai Pengerjaan
          </Button>
        )}

        {onStatusUpdate && task.status === 'IN_PROGRESS' && (
          <Button
            variant="secondary"
            size="sm"
            loading={isBusy}
            onClick={() => onStatusUpdate(task.id, 'DONE')}
          >
            Tandai Selesai
          </Button>
        )}

        {task.status === 'DONE' && (
          <span className="text-xs font-semibold text-emerald-400 px-3 py-1.5 rounded bg-emerald-500/10 border border-emerald-500/20">
            Selesai
          </span>
        )}
      </div>
    </div>
  );
}

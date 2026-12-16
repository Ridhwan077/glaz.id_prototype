import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { User, Car, Calendar, Clock, Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import GlazLogo from '../components/ui/GlazLogo';
import ThemeToggle from '../components/ui/ThemeToggle';
import { publicBookingAPI } from '../services/api';

const SIZE_OPTIONS = [
  { value: 'S', label: 'S — City car / Hatchback kecil (Brio, Yaris, Raize)' },
  { value: 'M', label: 'M — Sedan sedang / Crossover (Civic, HR-V, Creta)' },
  { value: 'L', label: 'L — SUV sedang / Saloon (CR-V, CX-5, Camry)' },
  { value: 'XL', label: 'XL — SUV besar / MPV / Van (Alphard, Pajero)' },
];

/**
 * Halaman publik untuk pelanggan mengisi form booking lewat link bertoken.
 * Tanpa login. Token & session ditangani backend.
 */
export default function PublicBooking() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState('idle'); // idle | submitting | success | error
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    vehicleBrand: '',
    vehicleModel: '',
    vehicleSize: 'M',
    vehiclePlateNumber: '',
    vehicleColor: '',
    preferredDate: '',
    preferredTime: '09:00',
    serviceRequest: '',
    notes: '',
  });

  const set = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMsg('');
    try {
      await publicBookingAPI.submit(token, form);
      setStatus('success');
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          'Gagal mengirim permintaan. Pastikan tautan masih berlaku, atau hubungi kami via WhatsApp.'
      );
      setStatus('error');
    }
  };

  const inputClass =
    'w-full px-3 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary';
  const labelClass = 'block text-xs font-label font-medium text-text-secondary mb-1.5';

  return (
    <div className="min-h-screen bg-page-bg text-text-primary px-4 py-8">
      <div className="absolute top-5 right-5">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-2xl mx-auto">
        <div className="mb-6">
          <GlazLogo size={48} className="mb-2" />
          <h1 className="text-xl font-heading font-bold text-text-primary">Formulir Booking</h1>
          <p className="text-xs text-text-muted mt-0.5">
            Isi data di bawah ini. Tim kami akan mengonfirmasi jadwal & harga via WhatsApp.
          </p>
        </div>

        {!token ? (
          <div className="p-5 rounded-xl bg-danger/18 border border-danger/45 text-danger text-sm flex items-start gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="block mb-0.5">Tautan tidak valid</strong>
              Tautan formulir ini tidak memuat kode yang diperlukan. Silakan minta ulang tautan kepada
              kami.
            </div>
          </div>
        ) : status === 'success' ? (
          <div className="p-8 rounded-xl bg-card-bg border border-border text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-success mx-auto" />
            <h2 className="text-lg font-heading font-bold text-text-primary">
              Terima kasih, permintaan Anda terkirim
            </h2>
            <p className="text-sm text-text-secondary">
              Tim GLAZ.ID akan meninjau permintaan Anda dan segera menghubungi via WhatsApp untuk
              konfirmasi jadwal, harga final, dan penugasan teknisi.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {status === 'error' && (
              <div className="p-3.5 rounded-lg bg-danger/18 border border-danger/45 text-danger text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Data pelanggan */}
            <div className="p-5 rounded-xl bg-card-bg border border-border/80 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border/60">
                <User className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-heading font-semibold text-text-primary">Data Anda</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                    placeholder="Contoh: Bpk. Bambang Wijaya"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Nomor WhatsApp *</label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => set('phone', e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Alamat Lengkap</label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => set('address', e.target.value)}
                    placeholder="Alamat rumah / lokasi pengerjaan"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            {/* Kendaraan */}
            <div className="p-5 rounded-xl bg-card-bg border border-border/80 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border/60">
                <Car className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-heading font-semibold text-text-primary">
                  Data Kendaraan
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Merek Mobil *</label>
                  <input
                    type="text"
                    required
                    value={form.vehicleBrand}
                    onChange={(e) => set('vehicleBrand', e.target.value)}
                    placeholder="Contoh: Toyota"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Model Mobil *</label>
                  <input
                    type="text"
                    required
                    value={form.vehicleModel}
                    onChange={(e) => set('vehicleModel', e.target.value)}
                    placeholder="Contoh: Alphard"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Ukuran Kendaraan *</label>
                  <select
                    value={form.vehicleSize}
                    onChange={(e) => set('vehicleSize', e.target.value)}
                    className={inputClass}
                  >
                    {SIZE_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Nomor Plat</label>
                  <input
                    type="text"
                    value={form.vehiclePlateNumber}
                    onChange={(e) => set('vehiclePlateNumber', e.target.value)}
                    placeholder="B 1234 XYZ"
                    className={`${inputClass} uppercase`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Warna Kendaraan</label>
                  <input
                    type="text"
                    value={form.vehicleColor}
                    onChange={(e) => set('vehicleColor', e.target.value)}
                    placeholder="Contoh: Putih Mutiara"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            {/* Kebutuhan */}
            <div className="p-5 rounded-xl bg-card-bg border border-border/80 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border/60">
                <Calendar className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-heading font-semibold text-text-primary">
                  Kebutuhan & Jadwal
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Tanggal yang Diinginkan</label>
                  <input
                    type="date"
                    value={form.preferredDate}
                    onChange={(e) => set('preferredDate', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>
                    <Clock className="w-3 h-3 inline-block mr-1" />
                    Jam yang Diinginkan
                  </label>
                  <input
                    type="time"
                    value={form.preferredTime}
                    onChange={(e) => set('preferredTime', e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Layanan yang Diinginkan</label>
                  <textarea
                    rows={2}
                    value={form.serviceRequest}
                    onChange={(e) => set('serviceRequest', e.target.value)}
                    placeholder="Contoh: Coating, PPF, kaca film, cuci mobil, poles, dll."
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Catatan Tambahan</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => set('notes', e.target.value)}
                    placeholder="Kondisi khusus mobil, permintaan tertentu, dsb."
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={status === 'submitting'}
              className="w-full py-3 px-4 rounded-lg bg-primary hover:bg-primary-light text-white font-label font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {status === 'submitting' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengirim…</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Kirim Permintaan Booking</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-text-muted text-center">
              Dengan mengirim, Anda setuju dihubungi tim GLAZ.ID untuk konfirmasi. Harga final
              ditentukan setelah pengecekan kendaraan.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

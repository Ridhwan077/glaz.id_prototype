import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  User,
  Car,
  Calendar,
  Clock,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Package,
  MapPin,
} from 'lucide-react';
import GlazLogo from '../components/ui/GlazLogo';
import ThemeToggle from '../components/ui/ThemeToggle';
import { publicBookingAPI } from '../services/api';
import { useToast } from '../components/ui/Toast';
import { getLocalIsoDate } from '../utils/bookingHelpers';

const SIZE_OPTIONS = [
  { value: 'S', label: 'S - City car / Hatchback kecil (Brio, Yaris, Raize)' },
  { value: 'M', label: 'M - Sedan sedang / Crossover (Civic, HR-V, Creta)' },
  { value: 'L', label: 'L - SUV sedang / Saloon (CR-V, CX-5, Camry)' },
  { value: 'XL', label: 'XL - SUV besar / MPV / Van (Alphard, Pajero)' },
];

/**
 * Halaman publik: pelanggan mengisi form booking lewat link bertoken.
 * Katalog paket & validasi link diambil dari backend. Tanpa login.
 */
export default function PublicBooking() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [linkStatus, setLinkStatus] = useState(token ? 'checking' : 'invalid'); // checking | valid | invalid
  const [linkMessage, setLinkMessage] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [expiresAt, setExpiresAt] = useState(null);

  const [status, setStatus] = useState('idle'); // idle | submitting | success
  const [errorMsg, setErrorMsg] = useState('');
  const errorBannerRef = useRef(null);
  const { showToast } = useToast();
  const minBookingDate = getLocalIsoDate();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    address: '',
    vehicleBrand: '',
    vehicleModel: '',
    vehicleSize: 'M',
    vehiclePlateNumber: '',
    vehicleColor: '',
    packageId: '',
    location: 'WORKSHOP',
    homeServiceAddress: '',
    serviceArea: '',
    preferredDate: '',
    preferredTime: '09:00',
    notes: '',
  });

  const set = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  useEffect(() => {
    if (!token) {
      setLinkMessage(
        'Tautan formulir tidak memuat kode yang diperlukan. Silakan minta tautan baru kepada kami.'
      );
      setLinkStatus('invalid');
      return;
    }
    let active = true;
    publicBookingAPI
      .validate(token)
      .then((res) => {
        if (!active) return;
        const data = res.data || {};
        setCatalog(data.packages || []);
        setExpiresAt(data.expiresAt || null);
        setLinkStatus('valid');
      })
      .catch((err) => {
        if (!active) return;
        setLinkMessage(
          err.response?.data?.message ||
            'Form sudah pernah diisi atau waktu pengisian telah berakhir. Silakan gunakan tautan baru.'
        );
        setLinkStatus('invalid');
      });
    return () => {
      active = false;
    };
  }, [token]);

  const showFormError = (msg) => {
    setErrorMsg(msg);
    setStatus('error');
    showToast(msg, 'error');
    requestAnimationFrame(() => {
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.preferredDate && form.preferredDate < minBookingDate) {
      showFormError('Tanggal booking tidak boleh sebelum hari ini');
      return;
    }
    setStatus('submitting');
    setErrorMsg('');
    try {
      await publicBookingAPI.submit(token, form);
      setStatus('success');
    } catch (err) {
      showFormError(
        err.response?.data?.message ||
          'Gagal mengirim permintaan. Pastikan tautan masih berlaku, atau hubungi kami via WhatsApp.'
      );
    }
  };

  const inputClass =
    'w-full px-3 py-2.5 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-primary';
  const labelClass = 'block text-xs font-label font-medium text-text-secondary mb-1.5';

  const groupedPackages = catalog.reduce((acc, p) => {
    const key = p.categoryName || 'Lainnya';
    acc[key] = acc[key] || [];
    acc[key].push(p);
    return acc;
  }, {});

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

        {linkStatus === 'checking' ? (
          <div className="py-16 flex flex-col items-center justify-center text-xs text-text-muted">
            <Loader2 className="w-6 h-6 text-primary animate-spin mb-3" />
            Memeriksa tautan…
          </div>
        ) : linkStatus === 'invalid' ? (
          <div className="p-6 rounded-xl bg-card-bg border border-border space-y-3">
            <div className="p-3.5 rounded-lg bg-danger/18 border border-danger/45 text-danger text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
                <strong className="block mb-0.5">Tautan tidak dapat digunakan</strong>
                {linkMessage}
              </div>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Setiap tautan hanya bisa dipakai sekali dan punya batas waktu. Silakan hubungi GLAZ.ID
              via WhatsApp untuk mendapatkan tautan baru.
            </p>
          </div>
        ) : status === 'success' ? (
          <div className="p-8 rounded-xl bg-card-bg border border-border text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-success mx-auto" />
            <h2 className="text-lg font-heading font-bold text-text-primary">
              Terima kasih, permintaan Anda terkirim
            </h2>
            <p className="text-sm text-text-secondary">
              Permintaan Anda masuk ke antrean konfirmasi. Tim GLAZ.ID akan segera menghubungi via
              WhatsApp untuk konfirmasi jadwal, harga final, dan penugasan teknisi.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {status === 'error' && (
              <div
                ref={errorBannerRef}
                role="alert"
                className="p-3.5 rounded-lg bg-danger/18 border border-danger/45 text-danger text-xs flex items-start gap-2.5"
              >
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
                    placeholder="Alamat rumah / lokasi"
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

            {/* Layanan & lokasi */}
            <div className="p-5 rounded-xl bg-card-bg border border-border/80 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border/60">
                <Package className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-heading font-semibold text-text-primary">
                  Layanan & Tempat
                </h2>
              </div>
              <div>
                <label className={labelClass}>Pilih Paket Layanan</label>
                <select
                  value={form.packageId}
                  onChange={(e) => set('packageId', e.target.value)}
                  className={inputClass}
                >
                  <option value="">- Pilih paket -</option>
                  {Object.entries(groupedPackages).map(([category, pkgs]) => (
                    <optgroup key={category} label={category}>
                      {pkgs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p className="text-[11px] text-text-muted mt-1.5">
                  Belum yakin paket mana? Anda tetap bisa mengirim, tim kami akan membantu memilih.
                </p>
              </div>

              <div>
                <label className={labelClass}>Tempat Pengerjaan *</label>
                <div className="flex gap-2">
                  {[
                    { value: 'WORKSHOP', label: 'Di Studio' },
                    { value: 'HOME_SERVICE', label: 'Home Service (ke lokasi)' },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => set('location', opt.value)}
                      className={`flex-1 px-3 py-2.5 rounded-lg border text-xs font-label font-semibold transition-colors cursor-pointer ${
                        form.location === opt.value
                          ? 'bg-primary text-white border-primary'
                          : 'bg-card-bg-alt text-text-secondary border-border'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {form.location === 'HOME_SERVICE' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className={labelClass}>
                      <MapPin className="w-3 h-3 inline-block mr-1" />
                      Alamat Lokasi Pengerjaan *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.homeServiceAddress}
                      onChange={(e) => set('homeServiceAddress', e.target.value)}
                      placeholder="Alamat lengkap / garasi"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Wilayah / Area</label>
                    <input
                      type="text"
                      value={form.serviceArea}
                      onChange={(e) => set('serviceArea', e.target.value)}
                      placeholder="Contoh: Jakarta Selatan"
                      className={inputClass}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Jadwal */}
            <div className="p-5 rounded-xl bg-card-bg border border-border/80 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-border/60">
                <Calendar className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-heading font-semibold text-text-primary">
                  Jadwal yang Diinginkan
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Tanggal</label>
                  <input
                    type="date"
                    min={minBookingDate}
                    value={form.preferredDate}
                    onChange={(e) => set('preferredDate', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>
                    <Clock className="w-3 h-3 inline-block mr-1" />
                    Jam
                  </label>
                  <input
                    type="time"
                    value={form.preferredTime}
                    onChange={(e) => set('preferredTime', e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Catatan Tambahan (opsional)</label>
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
              Tautan ini sekali pakai dan berlaku terbatas
              {expiresAt ? ` (sampai ${new Date(expiresAt).toLocaleString('id-ID')} WIB)` : ''}. Harga
              final ditentukan setelah pengecekan kendaraan.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, Lock, Save, Percent, Coins, Route, Gauge, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { appSettingAPI } from '../services/api';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

const OWNER_ASK_FURTHER_ITEMS = [
  {
    id: 1,
    module: 'Pricelist & Kendaraan',
    question: 'Apa saja kriteria ukuran kendaraan Small, Medium, Large, dan Xtra Large?',
    detail: 'Diperlukan acuan kategori model mobil agar penentuan size (S/M/L/XL) konsisten saat pembuatan booking.',
    status: 'Perlu Konfirmasi Owner',
  },
  {
    id: 2,
    module: 'Pricelist Coating',
    question: 'Mengapa contoh booking Prestige Package mencantumkan Rp4.000.000, sedangkan pricelist Prestige Small Rp4.500.000?',
    detail: 'Perbedaan harga antara catatan contoh dan tabel pricelist perlu dikonfirmasi sebelum aturan harga otomatis dikunci.',
    status: 'Perlu Konfirmasi Owner',
  },
  {
    id: 3,
    module: 'Garansi & Maintenance',
    question: 'Apakah semua treatment memiliki masa garansi dan interval maintenance yang berbeda?',
    detail: 'Klaim masa perlindungan coating (1–2 thn / 3 thn / 5 thn) vs garansi dokumen (2 tahun) serta aturan reminder 6 bulanan belum boleh dianggap sama otomatis.',
    status: 'Perlu Konfirmasi Owner',
  },
  {
    id: 4,
    module: 'Komisi Staf',
    question: 'Bagaimana perhitungan komisi untuk cuci mobil, PPF, kaca film, dan treatment gabungan?',
    detail: 'Detailing/coating 5%, namun cuci mobil (Rp50.000), PPF, kaca film, dan pembagian multi-staf masih perlu konfirmasi skema.',
    status: 'Perlu Konfirmasi Owner',
  },
  {
    id: 5,
    module: 'Uang Jalan Home Service',
    question: 'Apakah uang jalan Rp7.000/km (>10 km) dihitung satu arah atau pulang-pergi, dan bagaimana jika dikerjakan beberapa staf?',
    detail: 'Perlu konfirmasi perhitungan jarak (1 arah vs PP) serta apakah uang jalan per kunjungan atau per teknisi.',
    status: 'Perlu Konfirmasi Owner',
  },
  {
    id: 6,
    module: 'Inventory & Stock Opname',
    question: 'Apakah inventory mencakup bahan habis pakai, alat kerja, atau keduanya?',
    detail: 'Perlu dipastikan apakah pemakaian bahan dicatat pada setiap treatment atau melalui stock opname berkala.',
    status: 'Perlu Konfirmasi Owner',
  },
  {
    id: 7,
    module: 'Keuangan & Pembayaran',
    question: 'Bagaimana penanganan uang muka, pelunasan, refund, dan pengeluaran vendor, serta apakah transaksi dicatat setelah pembayaran dikonfirmasi?',
    detail: 'Status pekerjaan (Done) dan status pembayaran (Lunas/DP) dipisahkan secara konsep; konfirmasi pembayaran oleh owner perlu disepakati.',
    status: 'Perlu Konfirmasi Owner',
  },
  {
    id: 8,
    module: 'Hak Akses Staf',
    question: 'Apakah staff hanya melihat progres atau juga diperbolehkan memperbarui status pekerjaan?',
    detail: 'Saat ini pembaruan status progres diizinkan untuk tugas milik staf sendiri, sementara perubahan jadwal dan pengelolaan data operasional tetap khusus Owner.',
    status: 'Perlu Konfirmasi Owner',
  },
  {
    id: 9,
    module: 'Integrasi Eksternal',
    question: 'Bagaimana kesiapan Google Calendar API (reminder 30 menit) dan kanal WhatsApp / AI Chatbot?',
    detail: 'Kalender internal & pengingat 30 menit di UI sudah tersedia sambil memvalidasi integrasi API Google Calendar dan WhatsApp.',
    status: 'Perlu Validasi Teknis',
  },
];

const SETTING_META = {
  commission_rate: { label: 'Persentase Komisi Teknisi', unit: '%', icon: Percent },
  base_pay_per_technician: { label: 'Upah Dasar per Teknisi', unit: 'Rp', icon: Coins },
  travel_rate_per_km: { label: 'Tarif Uang Jalan per Km', unit: 'Rp/km', icon: Route },
  free_km: { label: 'Radius Gratis Uang Jalan', unit: 'km', icon: Gauge },
};

export default function SettingsPage() {
  const { user, isOwner } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('SYSTEM');

  // Owner-editable app settings (commission, pay rates, travel)
  const [settings, setSettings] = useState([]);
  const [settingsForm, setSettingsForm] = useState({});
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setSettingsLoading(true);
    try {
      const res = await appSettingAPI.getAll();
      const list = res.data || [];
      setSettings(list);
      setSettingsForm(
        Object.fromEntries(
          list.map((s) => {
            if (s.settingKey === 'commission_rate') {
              const n = parseFloat(s.settingValue);
              return [s.settingKey, Number.isNaN(n) ? s.settingValue : String(n * 100)];
            }
            return [s.settingKey, s.settingValue];
          })
        )
      );
    } catch {
      showToast('Gagal memuat konfigurasi sistem', 'error');
    } finally {
      setSettingsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isOwner) loadSettings();
  }, [isOwner, loadSettings]);

  const handleSaveSettings = async () => {
    setSettingsSaving(true);
    try {
      await Promise.all(
        settings.map((s) => {
          const key = s.settingKey;
          let value = String(settingsForm[key] ?? '').trim();
          if (key === 'commission_rate') {
            const num = parseFloat(value.replace(',', '.'));
            if (!Number.isNaN(num)) value = String(num / 100);
          }
          if (value === String(s.settingValue)) return Promise.resolve();
          return appSettingAPI.update(key, { settingValue: value, description: s.description });
        })
      );
      showToast('Konfigurasi sistem berhasil disimpan', 'success');
      loadSettings();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal menyimpan konfigurasi', 'error');
    } finally {
      setSettingsSaving(false);
    }
  };

  const safeTab =
    !isOwner && (activeTab === 'ASK_FURTHER' || activeTab === 'CONFIG') ? 'SYSTEM' : activeTab;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-text-primary">
          {isOwner ? 'Pengaturan Sistem & Panduan Operasional' : 'Profil & Panduan Kerja Staf'}
        </h1>
        <p className="text-xs text-text-muted mt-0.5">
          {isOwner
            ? 'Informasi akun, panduan alur kerja end-to-end, dan daftar konfirmasi requirement (ASK FURTHER)'
            : 'Informasi akun staf dan panduan operasional pelaksanaan tugas harian'}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab('SYSTEM')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
            safeTab === 'SYSTEM'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          Profil & Akun
        </button>

        {isOwner && (
          <button
            onClick={() => setActiveTab('CONFIG')}
            className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
              safeTab === 'CONFIG'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
            }`}
          >
            Konfigurasi Sistem
          </button>
        )}

        <button
          onClick={() => setActiveTab('GUIDE')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
            safeTab === 'GUIDE'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          {isOwner ? 'Panduan Alur Sistem (SOP)' : 'Panduan Kerja Staf'}
        </button>

        {isOwner && (
          <button
            onClick={() => setActiveTab('ASK_FURTHER')}
            className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
              safeTab === 'ASK_FURTHER'
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-warning" />
            <span>Daftar ASK FURTHER ({OWNER_ASK_FURTHER_ITEMS.length})</span>
          </button>
        )}
      </div>

      {/* TAB 1: PROFIL & AKUN */}
      {safeTab === 'SYSTEM' && (
        <div className="space-y-6 max-w-2xl">
          <div className="p-6 rounded-xl bg-card-bg border border-border space-y-4">
            <h3 className="text-sm font-heading font-bold text-text-primary">
              Informasi Pengguna Masuk
            </h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-text-muted block text-[11px]">Nama Lengkap:</span>
                <span className="font-heading font-semibold text-text-primary text-sm mt-0.5 block">
                  {user?.fullName}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[11px]">Username:</span>
                <span className="font-mono text-text-secondary mt-0.5 block">
                  {user?.username}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[11px]">Role Sistem:</span>
                <span className="inline-block mt-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/45">
                  {user?.role === 'OWNER' ? 'OWNER / ADMIN' : 'STAFF STUDIO'}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[11px]">Status Akun:</span>
                <span className="text-emerald-400 font-medium mt-1 block">Aktif</span>
              </div>
            </div>
          </div>

          {isOwner ? (
            <div className="p-6 rounded-xl bg-card-bg border border-border space-y-3 text-xs">
              <h3 className="text-sm font-heading font-bold text-text-primary">
                Status Server & Database
              </h3>
              <div className="space-y-2 text-text-secondary">
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span>Backend Framework:</span>
                  <span className="font-mono text-text-primary font-semibold">Spring Boot 4.0</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span>Database:</span>
                  <span className="font-mono text-text-primary font-semibold">MySQL (glazid)</span>
                </div>
                <div className="flex justify-between py-1 border-b border-border/50">
                  <span>Frontend Framework:</span>
                  <span className="font-mono text-text-primary font-semibold">React 19 + Tailwind CSS</span>
                </div>
                <div className="flex justify-between py-1">
                  <span>Design System:</span>
                  <span className="text-emerald-400 font-semibold">GLAZ.ID Luxury Automotive (Dark & Light)</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-card-bg border border-border flex items-start gap-3 text-xs text-text-secondary">
              <Lock className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <span className="font-heading font-bold text-text-primary block">
                  Hak Akses Akun Staf
                </span>
                <p className="leading-relaxed">
                  Akun staf hanya memiliki akses untuk absensi, melihat jadwal dan tugas yang
                  ditugaskan, memeriksa detail kendaraan/paket/lokasi pelanggan, serta memantau
                  perubahan jadwal. Perubahan jadwal dan pengelolaan data operasional utama hanya
                  dapat dilakukan oleh Owner.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PANDUAN PENGGUNAAN SOP */}
      {safeTab === 'GUIDE' && (
        <div className="p-6 rounded-xl bg-card-bg border border-border space-y-6 text-xs max-w-3xl leading-relaxed text-text-secondary">
          {isOwner ? (
            <>
              <div>
                <h3 className="text-base font-heading font-bold text-text-primary mb-2">
                  Alur Kerja End-to-End GLAZ.ID (Owner)
                </h3>
                <p>
                  Sistem manajemen GLAZ.ID menghubungkan alur operasional studio secara terpusat dari
                  penerimaan pesanan pelanggan hingga rekapitulasi keuangan:
                </p>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
                  <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                    1. Pembuatan Booking & Penjadwalan FIFO
                  </span>
                  <span>
                    Owner memasukkan data pelanggan, mobil, ukuran (S/M/L/XL), lokasi (Workshop atau
                    Home Service), serta paket layanan sesuai pricelist database. Sistem memprioritaskan
                    urutan FIFO dan membantu menghindari bentrok jadwal staf.
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
                  <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                    2. Penugasan & Perubahan Jadwal Staf
                  </span>
                  <span>
                    Booking yang telah dikonfirmasi muncul di kalender studio dan otomatis masuk ke
                    daftar tugas staf terkait. Jika Owner melakukan reschedule, staf akan langsung
                    melihat penanda perubahan jadwal di portal staf mereka.
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
                  <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                    3. Pemantauan Progres Pengerjaan
                  </span>
                  <span>
                    Owner memantau progres kendaraan mulai dari Terjadwal, Sedang Dikerjakan, hingga
                    Selesai langsung dari Dashboard dan Daftar Booking.
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
                  <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                    4. Keuangan, Cash In/Out & Rekap Komisi
                  </span>
                  <span>
                    Booking yang selesai dicatat ke buku kas, pengeluaran operasional & uang jalan
                    dicatat di modul Keuangan, serta rekap laporan keuangan tersedia secara bulanan.
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <h3 className="text-base font-heading font-bold text-text-primary mb-2">
                  Panduan Kerja Harian Staf GLAZ.ID
                </h3>
                <p>
                  Gunakan portal staf ini untuk mencatat kehadiran harian dan memantau detail unit
                  yang harus dikerjakan:
                </p>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
                  <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                    1. Absensi Masuk & Pulang
                  </span>
                  <span>
                    Pada menu <strong>Dashboard & Absensi</strong>, lakukan <em>Absen Masuk</em>{' '}
                    saat memulai shift (pilih Workshop Studio atau Home Service) dan{' '}
                    <em>Absen Pulang</em> saat shift selesai.
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
                  <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                    2. Cek Jadwal & Perubahan Jadwal
                  </span>
                  <span>
                    Periksa menu <strong>Jadwal Saya</strong> atau <strong>Tugas Saya</strong> untuk
                    melihat urutan jam pengerjaan, pengingat 30 menit sebelum jadwal dimulai, serta
                    label peringatan jika Owner mengubah jadwal booking.
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
                  <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                    3. Periksa Detail Unit, Treatment & Lokasi
                  </span>
                  <span>
                    Klik tombol <strong>Detail</strong> pada kartu tugas untuk memeriksa merek/model
                    mobil, plat nomor, ukuran kendaraan, paket treatment, catatan khusus pelanggan,
                    kontak WhatsApp, serta tautan Google Maps untuk layanan Home Service.
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
                  <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                    4. Pembaruan Progres Pekerjaan
                  </span>
                  <span>
                    Tekan <strong>Mulai Pengerjaan</strong> saat mulai menangani kendaraan dan{' '}
                    <strong>Tandai Selesai</strong> setelah serah terima selesai. Untuk perubahan
                    jadwal atau data pesanan, silakan hubungi Owner.
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB: KONFIGURASI SISTEM (OWNER ONLY) */}
      {isOwner && safeTab === 'CONFIG' && (
        <div className="space-y-4 max-w-3xl">
          <div className="p-5 rounded-xl bg-card-bg border border-border space-y-1 text-xs">
            <h3 className="text-sm font-heading font-bold text-text-primary">
              Parameter Komisi, Uang Jalan & Upah Teknisi
            </h3>
            <p className="text-text-secondary leading-relaxed">
              Nilai ini dipakai sistem untuk menghitung upah &amp; komisi teknisi otomatis pada setiap
              booking selesai. Sesuai permintaan owner, parameter dapat diubah kapan saja tanpa
              mengubah kode aplikasi.
            </p>
          </div>

          {settingsLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-text-muted">
              <Loader2 className="w-4 h-4 animate-spin text-primary" /> Memuat konfigurasi…
            </div>
          ) : settings.length === 0 ? (
            <div className="p-6 rounded-xl bg-card-bg border border-border text-center text-xs text-text-muted">
              Belum ada parameter konfigurasi pada database.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {settings.map((s) => {
                  const meta = SETTING_META[s.settingKey] || {
                    label: s.settingKey,
                    unit: '',
                    hint: '',
                    icon: null,
                  };
                  const Icon = meta.icon;
                  return (
                    <div key={s.settingKey} className="p-5 rounded-xl bg-card-bg border border-border space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {Icon && <Icon className="w-4 h-4 text-primary" />}
                          <label className="text-xs font-label font-semibold text-text-primary">
                            {meta.label}
                          </label>
                        </div>
                        <span className="text-[10px] font-mono text-text-muted">{meta.unit}</span>
                      </div>
                      <input
                        type="number"
                        step="any"
                        value={settingsForm[s.settingKey] ?? ''}
                        onChange={(e) =>
                          setSettingsForm((prev) => ({ ...prev, [s.settingKey]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
                      />
                      <p className="text-[11px] text-text-muted leading-relaxed">
                        {s.description || meta.hint}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  icon={Save}
                  onClick={handleSaveSettings}
                  loading={settingsSaving}
                >
                  Simpan Konfigurasi
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: DAFTAR ASK FURTHER (OWNER ONLY) */}
      {isOwner && safeTab === 'ASK_FURTHER' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-notice-warning-bg border border-notice-warning-border text-xs text-notice-warning-text flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-heading font-bold text-sm block mb-1">
                Pertanyaan Bisnis yang Memerlukan Konfirmasi Owner
              </span>
              <p className="leading-relaxed">
                Sesuai dokumen Requirement Gathering GLAZ.ID Auto Care, item di bawah memerlukan
                konfirmasi final sebelum aturan perhitungan otomatis dikunci.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {OWNER_ASK_FURTHER_ITEMS.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-xl bg-card-bg border border-border/80 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-text-muted">#{item.id}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-card-bg-alt border border-border text-emerald-400 font-label">
                      {item.module}
                    </span>
                  </div>
                  <h4 className="text-sm font-heading font-bold text-text-primary">
                    {item.question}
                  </h4>
                  <p className="text-xs text-text-secondary leading-relaxed pt-1">
                    {item.detail}
                  </p>
                </div>

                <div className="self-start md:self-center flex-shrink-0">
                  <span className="px-3 py-1 rounded-full text-xs font-label font-medium bg-warning/24 text-warning border border-warning/45">
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import {
  Settings,
  HelpCircle,
  Shield,
  User,
  Key,
  Database,
  CheckCircle,
  AlertTriangle,
  Info,
  Terminal,
  FileQuestion,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export default function SettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('SYSTEM'); // 'SYSTEM', 'GUIDE', 'ASK_FURTHER'

  const askFurtherItems = [
    {
      id: 1,
      module: 'Kalender & Jadwal',
      question: 'Bagaimana durasi standar setiap paket layanan?',
      detail: 'Saat ini durasi diisi per paket (Essential: 8 jam, Plus: 10 jam, Prestige: 12 jam, dsb). Apakah durasi tetap atau dinamis mengikuti ukuran kendaraan?',
      status: 'Perlu Konfirmasi PM/Owner',
    },
    {
      id: 2,
      module: 'Kalender & Staf',
      question: 'Apakah satu pekerjaan dapat dikerjakan beberapa staff?',
      detail: 'Sistem dan database relasi (booking_staff) sudah mendukung multi-staff. Perlu konfirmasi apakah ada batas maksimal staf per bay pengerjaan.',
      status: 'Didukung secara fleksibel di DB',
    },
    {
      id: 3,
      module: 'Penjadwalan FIFO',
      question: 'Apakah FIFO hanya berdasarkan waktu konfirmasi atau mempertimbangkan jenis layanan dan durasinya?',
      detail: 'Saat ini pengurutan jadwal menggunakan start_time dan tanggal booking. Algoritma otomatis slotting kompleks belum diaktifkan sesuai arahan.',
      status: 'Perlu Konfirmasi PM/Owner',
    },
    {
      id: 4,
      module: 'Hak Akses Staf',
      question: 'Apakah staff boleh mengubah status pekerjaan menjadi In Progress dan Done?',
      detail: 'Diizinkan pada dashboard staf untuk mempercepat operasional studio, namun status Done akan langsung memicu pencatatan Cash In.',
      status: 'Diaktifkan sementara, perlu SOP final',
    },
    {
      id: 5,
      module: 'Keuangan - Komisi Staf',
      question: 'Apakah 5% dihitung untuk setiap staff yang terlibat atau dibagi di antara staff?',
      detail: 'Saat ini sistem menghitung komisi dasar 5% dari revenue pekerjaan per staf yang ditugaskan. Jika satu mobil dikerjakan 2 staf, apakah masing-masing dapat 5% atau 5% dibagi 2 (2.5% masing-masing)?',
      status: 'Perlu Konfirmasi PM/Owner',
    },
    {
      id: 6,
      module: 'Keuangan - Komisi Pembatalan',
      question: 'Bagaimana perlakuan komisi jika booking mengalami pembatalan setelah pekerjaan dimulai?',
      detail: 'Jika status menjadi CANCELLED setelah IN_PROGRESS, apakah staf mendapatkan komisi parsial atau nol?',
      status: 'Perlu Konfirmasi PM/Owner',
    },
    {
      id: 7,
      module: 'Keuangan - Skema Komisi Khusus',
      question: 'Apakah ada layanan yang memiliki skema komisi berbeda?',
      detail: 'Misal pemasangan PPF Platinum (nilai 25-38 juta) atau Kaca Film, apakah komisi tetap flat 5% atau memiliki nominal plafon?',
      status: 'Perlu Konfirmasi PM/Owner',
    },
    {
      id: 8,
      module: 'Keuangan - Uang Jalan',
      question: 'Apakah jarak dihitung satu arah atau pulang-pergi untuk tarif Rp7.000/km (di atas 10 km)?',
      detail: 'Kalkulasi jarak saat ini disediakan manual di input pengeluaran Home Service.',
      status: 'Perlu Konfirmasi PM/Owner',
    },
    {
      id: 9,
      module: 'Keuangan - Uang Jalan Multi-Staf',
      question: 'Bagaimana perhitungan uang jalan jika satu booking Home Service dikerjakan beberapa staff?',
      detail: 'Apakah uang jalan dihitung per mobil operasional (per kunjungan) atau dikalikan jumlah teknisi yang berangkat?',
      status: 'Perlu Konfirmasi PM/Owner',
    },
    {
      id: 10,
      module: 'Manajemen Staf',
      question: 'Apakah staff memiliki fitur absensi / shift?',
      detail: 'Saat ini belum ada tabel absensi, ketersediaan staf dilihat dari status akun aktif.',
      status: 'Perlu Konfirmasi PM/Owner',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-text-primary">
          Pengaturan Sistem & Panduan Operasional
        </h1>
        <p className="text-xs text-text-muted mt-0.5">
          Informasi akun, panduan alur kerja end-to-end, dan daftar konfirmasi requirement (ASK FURTHER)
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab('SYSTEM')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
            activeTab === 'SYSTEM'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          Profil & Akun
        </button>
        <button
          onClick={() => setActiveTab('GUIDE')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
            activeTab === 'GUIDE'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          Panduan Alur Sistem (SOP)
        </button>
        <button
          onClick={() => setActiveTab('ASK_FURTHER')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'ASK_FURTHER'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-warning" />
          <span>Daftar ASK FURTHER ({askFurtherItems.length})</span>
        </button>
      </div>

      {/* TAB 1: PROFIL & AKUN */}
      {activeTab === 'SYSTEM' && (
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
                <span className="inline-block mt-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-primary/20 text-emerald-400 border border-primary/30">
                  {user?.role}
                </span>
              </div>
              <div>
                <span className="text-text-muted block text-[11px]">Status Akun:</span>
                <span className="text-emerald-400 font-medium mt-1 block">Aktif</span>
              </div>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-card-bg border border-border space-y-3 text-xs">
            <h3 className="text-sm font-heading font-bold text-text-primary">
              Status Server & Database
            </h3>
            <div className="space-y-2 text-text-secondary">
              <div className="flex justify-between py-1 border-b border-border/50">
                <span>Backend Framework:</span>
                <span className="font-mono text-text-primary font-semibold">Spring Boot 4.0 (Java 23)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span>Database:</span>
                <span className="font-mono text-text-primary font-semibold">SQLite (glazid.db) via Flyway</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span>Frontend Framework:</span>
                <span className="font-mono text-text-primary font-semibold">React 19 + Tailwind CSS</span>
              </div>
              <div className="flex justify-between py-1">
                <span>Design System:</span>
                <span className="text-emerald-400 font-semibold">GLAZ.ID Dark Luxury Automotive (#103B2C)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PANDUAN PENGGUNAAN SOP */}
      {activeTab === 'GUIDE' && (
        <div className="p-6 rounded-xl bg-card-bg border border-border space-y-6 text-xs max-w-3xl leading-relaxed text-text-secondary">
          <div>
            <h3 className="text-base font-heading font-bold text-text-primary mb-2">
              Alur Kerja End-to-End GLAZ.ID
            </h3>
            <p>
              Sistem manajemen GLAZ.ID menghubungkan alur operasional studio secara real-time dari saat
              pemesanan diterima hingga rekonsiliasi keuangan kas masuk:
            </p>
          </div>

          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
              <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                1. Pembuatan Booking Baru
              </span>
              <span>
                Owner/Admin memasukkan data pelanggan, mobil, ukuran (S/M/L/XL), dan memilih paket layanan.
                Sistem otomatis mengambil harga standar matriks dari database. Owner dapat mengaktifkan
                "Custom Price" jika ada diskon khusus dengan mencatat alasannya.
              </span>
            </div>

            <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
              <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                2. Penjadwalan & Penugasan Staf
              </span>
              <span>
                Booking masuk ke antrean kalender studio. Staf teknisi yang ditugaskan dapat melihat
                tugas pengerjaan unit pada dashboard staf masing-masing lengkap dengan lokasi (Studio
                atau Home Service).
              </span>
            </div>

            <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
              <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                3. Eksekusi Treatment (In Progress & Done)
              </span>
              <span>
                Teknisi mengubah status ke "IN_PROGRESS" saat mulai membersihkan dan memoles kendaraan.
                Setelah selesai inspeksi akhir dan serah terima unit, status diubah menjadi "DONE".
              </span>
            </div>

            <div className="p-4 rounded-lg bg-card-bg-alt border border-border">
              <span className="font-heading font-bold text-emerald-400 text-sm block mb-1">
                4. Otomatisasi Cash In & Komisi Staf
              </span>
              <span>
                Sistem database secara otomatis mencatat transaksi <strong>Cash In</strong> persis
                sebesar harga final booking ketika status menjadi DONE. Pada akhir bulan, rekapitulasi
                keuangan menghitung dasar komisi 5% untuk teknisi yang bertugas.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DAFTAR ASK FURTHER */}
      {activeTab === 'ASK_FURTHER' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#241F16] border border-[#523A1E] text-xs text-[#F7D8A5] flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-heading font-bold text-sm block mb-1">
                Pertanyaan Bisnis yang Memerlukan Konfirmasi PM / Owner
              </span>
              <p className="leading-relaxed">
                Sesuai aturan implementasi Bagian 9, seluruh requirement yang belum disepakati tidak
                diasumsikan sepihak melainkan dicatat dan dipersiapkan arsitekturnya secara fleksibel.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {askFurtherItems.map((item) => (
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
                  <span className="px-3 py-1 rounded-full text-xs font-label font-medium bg-warning/15 text-warning border border-warning/30">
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


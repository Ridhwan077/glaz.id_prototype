import { useState, useEffect } from 'react';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Plus,
  Receipt,
  FileSpreadsheet,
  Calendar,
  Layers,
  Users,
  DollarSign,
  Info,
  Car,
} from 'lucide-react';
import { financeAPI } from '../services/api';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';

export default function FinancePage() {
  const [activeTab, setActiveTab] = useState('SUMMARY'); // 'SUMMARY', 'TRANSACTIONS', 'REPORT'
  const [transactions, setTransactions] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  // Month & Year filter for report
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  // Cash Out Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    amount: '',
    category: 'Operasional',
    description: '',
    notes: '',
    transactionDate: new Date().toISOString().split('T')[0],
  });

  const { showToast } = useToast();

  const loadFinanceData = async () => {
    setLoading(true);
    try {
      const [txRes, repRes] = await Promise.all([
        financeAPI.getTransactions(),
        financeAPI.getMonthlyReport(year, month),
      ]);
      setTransactions(txRes.data || []);
      setReport(repRes.data || null);
    } catch (err) {
      showToast('Gagal memuat data keuangan', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFinanceData();
  }, [year, month]);

  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await financeAPI.createExpense({
        type: 'CASH_OUT',
        amount: parseFloat(expenseForm.amount),
        category: expenseForm.category,
        description: expenseForm.description,
        notes: expenseForm.notes,
        transactionDate: expenseForm.transactionDate,
      });
      showToast('Pengeluaran berhasil dicatat ke buku kas', 'success');
      setModalOpen(false);
      setExpenseForm({
        amount: '',
        category: 'Operasional',
        description: '',
        notes: '',
        transactionDate: new Date().toISOString().split('T')[0],
      });
      loadFinanceData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mencatat pengeluaran', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formatRupiah = (val) => {
    if (val === undefined || val === null) return 'Rp 0';
    return 'Rp ' + Number(val).toLocaleString('id-ID');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-text-primary">
            Laporan Keuangan & Buku Kas Studio
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            Pencatatan otomatis Cash In dari booking selesai, pencatatan Cash Out, serta rekap komisi teknisi
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-secondary hover:bg-secondary-dark text-neutral font-label font-bold text-xs transition-colors shadow-sm self-start sm:self-auto cursor-pointer"
        >
          <Receipt className="w-4 h-4" />
          <span>Catat Pengeluaran (Cash Out)</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab('SUMMARY')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
            activeTab === 'SUMMARY'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          Ringkasan & Rekap Bulanan
        </button>
        <button
          onClick={() => setActiveTab('TRANSACTIONS')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
            activeTab === 'TRANSACTIONS'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          Riwayat Transaksi Kas
        </button>
        <button
          onClick={() => setActiveTab('COMMISSION')}
          className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
            activeTab === 'COMMISSION'
              ? 'bg-primary text-white shadow-sm'
              : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
          }`}
        >
          Komisi Teknisi (5%)
        </button>
      </div>

      {/* TAB 1: SUMMARY & REKAP BULANAN */}
      {activeTab === 'SUMMARY' && report && (
        <div className="space-y-6">
          {/* Top 3 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
                  Total Pemasukan (Cash In)
                </span>
                <span className="text-2xl font-heading font-bold text-emerald-400 mt-1 block">
                  {formatRupiah(report.totalIncome)}
                </span>
                <span className="text-[10px] text-text-muted mt-1 block">
                  Bulan {month} / {year}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <ArrowDownLeft className="w-6 h-6" />
              </div>
            </div>

            <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
                  Total Pengeluaran (Cash Out)
                </span>
                <span className="text-2xl font-heading font-bold text-text-primary mt-1 block">
                  {formatRupiah(report.totalExpense)}
                </span>
                <span className="text-[10px] text-text-muted mt-1 block">
                  Operasional, chemical & logistik
                </span>
              </div>
              <div className="p-3 rounded-lg bg-danger/10 text-danger border border-danger/20">
                <ArrowUpRight className="w-6 h-6" />
              </div>
            </div>

            <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">
                  Net Cash Flow Studio
                </span>
                <span className="text-2xl font-heading font-bold text-emerald-300 mt-1 block">
                  {formatRupiah(report.netCashFlow)}
                </span>
                <span className="text-[10px] text-emerald-400/80 mt-1 block">
                  Surplus kas operasional
                </span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-500/12 text-emerald-400 border border-emerald-500/30">
                <Wallet className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Breakdown by Service */}
          <div className="rounded-xl bg-card-bg border border-border/80 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-heading font-bold text-text-primary">
                  Breakdown Pendapatan Berdasarkan Layanan
                </h3>
              </div>
              <span className="text-xs text-text-muted">Total Unit Selesai</span>
            </div>

            <div className="space-y-3">
              {report.serviceBreakdown?.length === 0 ? (
                <p className="text-xs text-text-muted py-4 text-center">
                  Belum ada unit pengerjaan yang berstatus selesai bulan ini.
                </p>
              ) : (
                report.serviceBreakdown?.map((srv, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg bg-card-bg-alt border border-border/60 flex items-center justify-between"
                  >
                    <div>
                      <span className="font-heading font-semibold text-text-primary text-xs block">
                        {srv.serviceName}
                      </span>
                      <span className="text-[11px] text-text-muted">
                        {srv.bookingCount} unit mobil dikerjakan
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-emerald-400 text-sm block">
                        {formatRupiah(srv.totalRevenue)}
                      </span>
                      <span className="text-[10px] text-text-muted">
                        Kontribusi: {srv.percentage}%
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Home Service Uang Jalan Rule Info */}
          <div className="p-4 rounded-xl bg-card-bg border border-border flex items-start gap-3 text-xs text-text-secondary">
            <Info className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <div>
              <span className="text-text-primary font-semibold block mb-0.5">
                Ketentuan Uang Jalan & Transport Home Service
              </span>
              <span>
                Home Service: <strong>Rp 7.000 / km</strong> untuk jarak pengerjaan di atas 10 km dari Studio Pusat. Dicatat pada pengeluaran operasional transport.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TRANSAKSI KAS */}
      {activeTab === 'TRANSACTIONS' && (
        <div className="rounded-xl bg-card-bg-alt/70 border border-border/80 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                  <th className="py-3.5 px-6">Tanggal</th>
                  <th className="py-3.5 px-6">Tipe</th>
                  <th className="py-3.5 px-6">Kategori & Deskripsi</th>
                  <th className="py-3.5 px-6">Ref. Booking</th>
                  <th className="py-3.5 px-6 text-right">Nominal</th>
                  <th className="py-3.5 px-6 text-right">Dicatat Oleh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-text-muted">
                      Belum ada transaksi kas tercatat.
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-card-bg/60 transition-colors">
                      <td className="py-3.5 px-6 font-mono text-text-secondary whitespace-nowrap">
                        {tx.transactionDate}
                      </td>

                      <td className="py-3.5 px-6 whitespace-nowrap">
                        {tx.type === 'CASH_IN' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/30 text-[10px]">
                            <ArrowDownLeft className="w-3 h-3" />
                            CASH IN
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-danger/15 text-danger font-bold border border-danger/30 text-[10px]">
                            <ArrowUpRight className="w-3 h-3" />
                            CASH OUT
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-6">
                        <div className="font-heading font-medium text-text-primary text-xs">
                          {tx.description}
                        </div>
                        <div className="text-[11px] text-text-muted mt-0.5">
                          Kategori: {tx.category || 'Operasional'}
                          {tx.notes && ` • ${tx.notes}`}
                        </div>
                      </td>

                      <td className="py-3.5 px-6 text-text-secondary">
                        {tx.bookingId ? (
                          <span>
                            Booking #{tx.bookingId} ({tx.customerName})
                          </span>
                        ) : (
                          <span className="text-text-muted">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-6 text-right font-mono font-bold whitespace-nowrap">
                        <span className={tx.type === 'CASH_IN' ? 'text-emerald-400' : 'text-text-primary'}>
                          {tx.type === 'CASH_IN' ? '+' : '-'} {formatRupiah(tx.amount)}
                        </span>
                      </td>

                      <td className="py-3.5 px-6 text-right text-text-muted text-[11px] whitespace-nowrap">
                        {tx.recordedByName || 'Sistem'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: BREAKDOWN KOMISI TEKNISI (5%) */}
      {activeTab === 'COMMISSION' && report && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-card-bg-alt border border-border/80 flex items-center justify-between text-xs">
            <div>
              <h3 className="font-heading font-bold text-text-primary">
                Aturan Komisi Detailing & Coating Studio
              </h3>
              <p className="text-text-muted text-[11px] mt-0.5">
                Dasar komisi adalah 5% dari revenue pekerjaan per staf teknisi.
              </p>
            </div>
            <span className="px-3 py-1 rounded bg-emerald-500/12 text-emerald-400 border border-emerald-500/30 font-bold font-mono">
              Rate: 5.0%
            </span>
          </div>

          <div className="rounded-xl bg-card-bg border border-border/80 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                    <th className="py-3.5 px-6">Nama Teknisi</th>
                    <th className="py-3.5 px-6">Posisi</th>
                    <th className="py-3.5 px-6 text-center">Unit Selesai</th>
                    <th className="py-3.5 px-6 text-right">Revenue Kontribusi</th>
                    <th className="py-3.5 px-6 text-right">Rate Komisi</th>
                    <th className="py-3.5 px-6 text-right">Total Komisi (Rp)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {report.staffBreakdown?.map((st) => (
                    <tr key={st.staffId} className="hover:bg-card-bg/60 transition-colors">
                      <td className="py-4 px-6 font-heading font-medium text-text-primary text-sm">
                        {st.staffName}
                      </td>
                      <td className="py-4 px-6 text-text-secondary">
                        {st.position}
                      </td>
                      <td className="py-4 px-6 text-center font-mono font-bold">
                        {st.completedJobsCount} Unit
                      </td>
                      <td className="py-4 px-6 text-right font-mono font-semibold text-text-primary">
                        {formatRupiah(st.totalJobRevenue)}
                      </td>
                      <td className="py-4 px-6 text-right font-mono text-emerald-400 font-bold">
                        {st.commissionRate}%
                      </td>
                      <td className="py-4 px-6 text-right font-mono font-semibold text-emerald-400 text-sm">
                        {formatRupiah(st.commissionAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CREATE CASH OUT EXPENSE MODAL */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Catat Pengeluaran Studio (Cash Out)"
        subtitle="Mencatat pembelian operasional, bahan baku chemical, atau uang jalan teknisi"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleExpenseSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Nominal Pengeluaran (Rp) *
            </label>
            <input
              type="number"
              required
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
              placeholder="Contoh: 850000"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary font-mono focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Tanggal Transaksi *
            </label>
            <input
              type="date"
              required
              value={expenseForm.transactionDate}
              onChange={(e) => setExpenseForm({ ...expenseForm, transactionDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Kategori Pengeluaran
            </label>
            <select
              value={expenseForm.category}
              onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            >
              <option value="Operasional">Operasional Studio</option>
              <option value="Bahan Baku & Chemical">Bahan Baku & Chemical (Polishing, Pad, Towel)</option>
              <option value="Uang Jalan & Transport">Uang Jalan & Transport (Home Service)</option>
              <option value="Konsumsi & Logistik">Konsumsi & Logistik Tim</option>
              <option value="Listrik, Air & Utilitas">Listrik, Air & Utilitas</option>
              <option value="Maintenance Alat">Perbaikan & Maintenance Alat</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Deskripsi Pengeluaran *
            </label>
            <input
              type="text"
              required
              value={expenseForm.description}
              onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
              placeholder="Contoh: Pembelian Microfiber Towels & Pad Polishing Restock"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-label font-medium text-text-secondary mb-1">
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              rows={2}
              value={expenseForm.notes}
              onChange={(e) => setExpenseForm({ ...expenseForm, notes: e.target.value })}
              placeholder="Nomor nota, invoice toko, dsb"
              className="w-full px-3 py-2 rounded-lg bg-input-bg border border-input-border text-sm text-text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={submitting}>
              Simpan Pengeluaran
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}


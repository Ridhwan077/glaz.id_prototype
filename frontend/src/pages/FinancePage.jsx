import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Receipt,
  Layers,
  DollarSign,
  Info,
  Sparkles,
  TrendingUp,
  Activity,
  AlertTriangle,
  RefreshCw,
  Loader2,
  Clock,
  Wrench,
  Percent,
} from 'lucide-react';
import { financeAPI, aiAPI, reminderAPI, bookingAPI } from '../services/api';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { useToast } from '../components/ui/Toast';
import BarChart from '../components/charts/BarChart';
import BarList from '../components/charts/BarList';
import LineAreaChart from '../components/charts/LineAreaChart';
import DonutChart from '../components/charts/DonutChart';
import { COLOR_INCOME, COLOR_EXPENSE, COLOR_FORECAST, CHART_COLORS } from '../components/charts/colors';
import ExportButtons from '../components/ui/ExportButtons';
import FinanceRagAssistant from '../components/ai/FinanceRagAssistant';
import { exportToExcel, exportToPdf, fileStamp, tanggal, rupiah } from '../utils/exportUtils';
import { getLocalIsoDate } from '../utils/bookingHelpers';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAY_ORDER = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const DAY_EN_CAP = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_EN_LOW = DAY_EN_CAP.map((d) => d.toLowerCase());

const pickDaily = (obj, i) => {
  if (!obj) return 0;
  for (const key of [DAY_ORDER[i], DAY_EN_CAP[i], DAY_EN_LOW[i]]) {
    if (obj[key] != null) return Number(obj[key]) || 0;
  }
  return 0;
};

const pad2 = (n) => String(n).padStart(2, '0');
const monthKey = (y, m) => `${y}-${pad2(m)}`;

const mondayOf = (dateStr) => {
  const d = new Date(dateStr);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

function lastNMonths(endYear, endMonth, count) {
  const out = [];
  let y = endYear;
  let m = endMonth;
  for (let i = 0; i < count; i++) {
    out.unshift({ year: y, month: m });
    m -= 1;
    if (m < 1) {
      m = 12;
      y -= 1;
    }
  }
  return out;
}

/** Least-squares linear fit + 80% prediction interval for the next point. */
function linearForecast(values) {
  const n = values.length;
  if (n === 0) return { next: 0, low: 0, high: 0, slope: 0 };
  if (n === 1) return { next: values[0], low: values[0], high: values[0], slope: 0 };

  const xs = values.map((_, i) => i);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = values.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (values[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;
  const fit = xs.map((x) => intercept + slope * x);
  const variance = values.reduce((acc, y, i) => acc + (y - fit[i]) ** 2, 0) / n;
  const std = Math.sqrt(variance);

  const next = intercept + slope * n;
  const z = 1.2816; // ~80% interval
  return {
    next: Math.max(0, next),
    low: Math.max(0, next - z * std),
    high: next + z * std,
    slope,
  };
}

const formatRupiah = (val) => {
  if (val === undefined || val === null) return 'Rp 0';
  return 'Rp ' + Number(val).toLocaleString('id-ID');
};

const formatCompact = (v) => {
  const n = Number(v) || 0;
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(1)} M`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1)} jt`;
  if (abs >= 1e3) return `${Math.round(n / 1e3)} rb`;
  return `${Math.round(n)}`;
};

const formatDateId = (d) => {
  if (!d) return '-';
  try {
    return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return d;
  }
};

const confidenceStyle = (t) => {
  const key = String(t || '').toLowerCase();
  if (key === 'tinggi') return 'bg-success/20 text-success border-success/45';
  if (key === 'sedang') return 'bg-info/20 text-info border-info/45';
  return 'bg-warning/20 text-warning border-warning/45';
};

export default function FinancePage() {
  const [activeTab, setActiveTab] = useState('SUMMARY'); // SUMMARY | TRANSACTIONS | COMMISSION | FORECAST
  const [transactions, setTransactions] = useState([]);
  const [report, setReport] = useState(null);
  const [reminders, setReminders] = useState([]);
  const [, setLoading] = useState(true);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const [ai, setAi] = useState({ state: 'idle', data: null, error: null });
  const [logs, setLogs] = useState([]);

  // Weekly commission recap (derived from booking staff payouts)
  const [commissionMode, setCommissionMode] = useState('BULANAN');
  const [weeklyWeeks, setWeeklyWeeks] = useState([]);
  const [weeklyLoading, setWeeklyLoading] = useState(false);
  const [weeklyLoaded, setWeeklyLoaded] = useState(false);
  const [exportBusy, setExportBusy] = useState('');

  // Cash Out Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    amount: '',
    category: 'Operasional',
    description: '',
    notes: '',
    transactionDate: getLocalIsoDate(),
  });

  const { showToast } = useToast();

  const loadFinanceData = useCallback(async () => {
    setLoading(true);
    try {
      const months = lastNMonths(year, month, 6);
      const startDate = `${months[0].year}-${pad2(months[0].month)}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const endDate = `${year}-${pad2(month)}-${pad2(lastDay)}`;

      const [repRes, txRes, remRes] = await Promise.all([
        financeAPI.getMonthlyReport(year, month),
        financeAPI.getTransactions({ startDate, endDate }),
        reminderAPI.getAll('PENDING').catch(() => ({ data: [] })),
      ]);
      setReport(repRes.data || null);
      setTransactions(txRes.data || []);
      setReminders(remRes.data || []);
    } catch {
      showToast('Gagal memuat data keuangan', 'error');
    } finally {
      setLoading(false);
    }
  }, [year, month, showToast]);

  useEffect(() => {
    loadFinanceData();
    setWeeklyLoaded(false);
  }, [loadFinanceData]);

  useEffect(() => {
    aiAPI
      .logs()
      .then((res) => setLogs(res.data || []))
      .catch(() => setLogs([]));
  }, []);

  const runAiForecast = useCallback(async () => {
    setAi({ state: 'loading', data: null, error: null });
    try {
      const res = await aiAPI.forecastAuto();
      setAi({ state: 'ok', data: res.data, error: null });
    } catch (err) {
      setAi({
        state: 'error',
        data: null,
        error:
          err.response?.data?.message ||
          err.message ||
          'Service prakiraan tidak dapat dihubungi.',
      });
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'FORECAST' && ai.state === 'idle') {
      runAiForecast();
    }
  }, [activeTab, ai.state, runAiForecast]);

  const loadWeeklyCommission = useCallback(async () => {
    setWeeklyLoading(true);
    try {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 7 * 8); // last 8 weeks
      const res = await bookingAPI.getCalendar({
        start: `${start.getFullYear()}-${pad2(start.getMonth() + 1)}-${pad2(start.getDate())}`,
        end: `${end.getFullYear()}-${pad2(end.getMonth() + 1)}-${pad2(end.getDate())}`,
      });

      const weekMap = new Map();
      (res.data || []).forEach((b) => {
        if (!b.staffPayouts || b.staffPayouts.length === 0) return;
        const ws = mondayOf(b.bookingDate);
        let week = weekMap.get(ws);
        if (!week) {
          week = { weekStart: ws, staffMap: new Map(), total: 0 };
          weekMap.set(ws, week);
        }
        b.staffPayouts.forEach((p) => {
          let row = week.staffMap.get(p.staffId);
          if (!row) {
            row = {
              staffId: p.staffId,
              staffName: p.staffName,
              jobs: 0,
              basePay: 0,
              travelAllowance: 0,
              commissionAmount: 0,
              totalPay: 0,
            };
            week.staffMap.set(p.staffId, row);
          }
          row.jobs += 1;
          row.basePay += p.basePay || 0;
          row.travelAllowance += p.travelAllowance || 0;
          row.commissionAmount += p.commissionAmount || 0;
          row.totalPay += p.totalPay || 0;
          week.total += p.totalPay || 0;
        });
      });

      const weeks = [...weekMap.values()]
        .map((w) => ({ weekStart: w.weekStart, total: w.total, staff: [...w.staffMap.values()] }))
        .sort((a, b) => String(b.weekStart).localeCompare(String(a.weekStart)));
      setWeeklyWeeks(weeks);
      setWeeklyLoaded(true);
    } catch {
      showToast('Gagal memuat rekap komisi mingguan', 'error');
    } finally {
      setWeeklyLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (activeTab === 'COMMISSION' && commissionMode === 'MINGGUAN' && !weeklyLoaded) {
      loadWeeklyCommission();
    }
  }, [activeTab, commissionMode, weeklyLoaded, loadWeeklyCommission]);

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
        transactionDate: getLocalIsoDate(),
      });
      loadFinanceData();
      setWeeklyLoaded(false);
    } catch (err) {
      showToast(err.response?.data?.message || 'Gagal mencatat pengeluaran', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // ---- Derived analytics ---------------------------------------------------

  const monthlyTrend = useMemo(() => {
    const months = lastNMonths(year, month, 6);
    return months.map(({ year: y, month: m }) => {
      const key = monthKey(y, m);
      const txs = transactions.filter((t) => String(t.transactionDate || '').startsWith(key));
      const income = txs.filter((t) => t.type === 'CASH_IN').reduce((s, t) => s + (t.amount || 0), 0);
      const expense = txs.filter((t) => t.type === 'CASH_OUT').reduce((s, t) => s + (t.amount || 0), 0);
      return { year: y, month: m, label: MONTH_SHORT[m - 1], income, expense };
    });
  }, [transactions, year, month]);

  const expenseByCategory = useMemo(() => {
    const key = monthKey(year, month);
    const map = new Map();
    transactions
      .filter((t) => t.type === 'CASH_OUT' && String(t.transactionDate || '').startsWith(key))
      .forEach((t) => {
        const cat = t.category || 'Lainnya';
        map.set(cat, (map.get(cat) || 0) + (t.amount || 0));
      });
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  }, [transactions, year, month]);

  const incomeHistory = useMemo(() => monthlyTrend.map((m) => m.income), [monthlyTrend]);
  const expenseHistory = useMemo(() => monthlyTrend.map((m) => m.expense), [monthlyTrend]);
  const incomeFc = useMemo(() => linearForecast(incomeHistory), [incomeHistory]);
  const expenseFc = useMemo(() => linearForecast(expenseHistory), [expenseHistory]);

  const nextMonth = useMemo(() => new Date(year, month, 1), [year, month]);
  const nextMonthLabel = MONTH_SHORT[nextMonth.getMonth()];

  const trendLabels = [...monthlyTrend.map((m) => m.label), nextMonthLabel];
  const trendSeries = [
    { key: 'income', label: 'Pemasukan', color: COLOR_INCOME, values: incomeHistory },
    { key: 'expense', label: 'Pengeluaran', color: COLOR_EXPENSE, values: expenseHistory },
  ];

  const fcSeries = [
    {
      key: 'income',
      label: 'Pemasukan',
      color: COLOR_INCOME,
      values: [...incomeHistory, incomeFc.next],
      area: true,
      dashedFrom: incomeHistory.length - 1,
      highlightIndex: incomeHistory.length,
    },
    {
      key: 'expense',
      label: 'Pengeluaran',
      color: COLOR_EXPENSE,
      values: [...expenseHistory, expenseFc.next],
      dashedFrom: expenseHistory.length - 1,
      highlightIndex: expenseHistory.length,
    },
  ];
  const fcBand = {
    lower: [...incomeHistory, incomeFc.low],
    upper: [...incomeHistory, incomeFc.high],
    color: COLOR_FORECAST,
  };

  const dailyRows = useMemo(
    () =>
      (report?.dailyBreakdown || []).map((d) => ({
        label: String(Number(String(d.date).slice(-2))),
        income: d.income || 0,
        expense: d.expense || 0,
      })),
    [report]
  );

  const maintenancePipeline = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysUntil = (d) => Math.round((new Date(d).setHours(0, 0, 0, 0) - today.getTime()) / 86400000);

    const buckets = { d30: 0, d60: 0, d90: 0 };
    reminders.forEach((r) => {
      const dd = daysUntil(r.dueDate);
      if (Number.isNaN(dd)) return;
      if (dd <= 30) buckets.d30++;
      if (dd <= 60) buckets.d60++;
      if (dd <= 90) buckets.d90++;
    });
    const upcoming = reminders
      .filter((r) => (Number.isNaN(daysUntil(r.dueDate)) ? false : daysUntil(r.dueDate) >= 0))
      .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
      .slice(0, 5);
    return { ...buckets, upcoming, total: reminders.length };
  }, [reminders]);

  const aiData = ai.data;
  const aiRevenueLower = aiData?.rentang_revenue?.bawah_idr ?? aiData?.rentangRevenue?.bawahIdr ?? null;
  const aiRevenueUpper = aiData?.rentang_revenue?.atas_idr ?? aiData?.rentangRevenue?.atasIdr ?? null;
  const aiBookingLower = aiData?.rentang_booking?.bawah ?? null;
  const aiBookingUpper = aiData?.rentang_booking?.atas ?? null;
  const aiQuality = aiData?.kualitas_data || aiData?.kualitasData || null;
  const aiWarnings = (aiData?.peringatan || []).filter(
    (w) =>
      w?.tingkat !== 'info' &&
      w?.kode !== 'PENDAPATAN_BELUM_DIUJI' &&
      w?.kode !== 'PARAMETER_DARI_PROXY' &&
      w?.kode !== 'MINGGU_SEPI'
  );
  const aiDaily = aiData?.daily_estimate || aiData?.dailyEstimate || null;
  const aiSummary = aiData?.ringkasan || null;
  const aiMeta = aiData?.metadata || null;

  const fmtAxis = (v) => formatCompact(v);

  // ---- Export helpers (plain, client-friendly Indonesian) ----
  const busyFor = (kind) =>
    exportBusy.startsWith(kind) ? (exportBusy.endsWith('excel') ? 'excel' : 'pdf') : '';

  const runExport = async (kind, type, rows, columns, baseName, title, subtitle) => {
    setExportBusy(`${kind}-${type}`);
    try {
      if (type === 'excel') {
        await exportToExcel({ filename: baseName, sheetName: kind, columns, rows });
      } else {
        await exportToPdf({ filename: baseName, title, subtitle, columns, rows });
      }
      showToast('File laporan berhasil diunduh', 'success');
    } catch {
      showToast('Gagal membuat file laporan', 'error');
    } finally {
      setExportBusy('');
    }
  };

  const periodLabel = `${MONTH_SHORT[month - 1]} ${year}`;

  const exportSummary = (type) => {
    const rows = [
      { item: 'Periode Laporan', value: periodLabel },
      { item: 'Total Pemasukan (Uang Masuk)', value: formatRupiah(report?.totalIncome) },
      { item: 'Total Pengeluaran (Uang Keluar)', value: formatRupiah(report?.totalExpense) },
      { item: 'Sisa Uang Kas (Net Cash Flow)', value: formatRupiah(report?.netCashFlow) },
      { item: 'Total Komisi & Upah Teknisi', value: formatRupiah(report?.totalTechnicianPayout) },
    ];
    (report?.serviceBreakdown || []).forEach((s) =>
      rows.push({ item: `Pendapatan - ${s.serviceName}`, value: `${formatRupiah(s.totalRevenue)} (${s.bookingCount} unit)` })
    );
    (expenseByCategory || []).forEach((c) =>
      rows.push({ item: `Pengeluaran - ${c.label}`, value: formatRupiah(c.value) })
    );
    const columns = [
      { header: 'Keterangan', key: 'item' },
      { header: 'Nilai', key: 'value' },
    ];
    runExport(
      'ringkasan',
      type,
      rows,
      columns,
      `Ringkasan-Keuangan-${MONTH_SHORT[month - 1]}-${year}`,
      'Ringkasan Keuangan Bulanan',
      `Periode: ${periodLabel} · GLAZ.ID Premium Auto Detail`
    );
  };

  const transactionColumns = [
    { header: 'Tanggal', value: (r) => tanggal(r.transactionDate) },
    { header: 'Jenis Transaksi', value: (r) => (r.type === 'CASH_IN' ? 'Uang Masuk' : 'Uang Keluar') },
    { header: 'Kategori', value: (r) => r.category || 'Operasional' },
    { header: 'Deskripsi', key: 'description' },
    { header: 'Pelanggan (Ref. Booking)', value: (r) => (r.bookingId ? r.customerName || 'Booking' : '-') },
    { header: 'Nominal', value: (r) => rupiah(r.amount) },
    { header: 'Dicatat Oleh', value: (r) => r.recordedByName || 'Sistem' },
  ];

  const periodTransactions = useMemo(() => {
    const key = monthKey(year, month);
    return transactions.filter((tx) => String(tx.transactionDate || '').startsWith(key));
  }, [transactions, year, month]);

  const exportTransactions = (type) =>
    runExport(
      'transaksi',
      type,
      periodTransactions,
      transactionColumns,
      `Riwayat-Kas-${MONTH_SHORT[month - 1]}-${year}`,
      'Riwayat Transaksi Kas',
      `Periode: ${periodLabel} · GLAZ.ID Premium Auto Detail`
    );

  const monthlyCommissionColumns = [
    { header: 'Nama Teknisi', key: 'staffName' },
    { header: 'Posisi', key: 'position' },
    { header: 'Jumlah Unit', key: 'completedJobsCount' },
    { header: 'Nilai Layanan', value: (r) => rupiah(r.totalJobRevenue) },
    { header: 'Upah Dasar', value: (r) => rupiah(r.totalBasePay) },
    { header: 'Uang Jalan', value: (r) => rupiah(r.totalTravelAllowance) },
    { header: 'Komisi', value: (r) => rupiah(r.commissionAmount) },
    { header: 'Total Diterima', value: (r) => rupiah(r.totalPay) },
  ];

  const exportCommission = (type) => {
    if (commissionMode === 'BULANAN') {
      runExport(
        'komisi',
        type,
        report?.staffBreakdown || [],
        monthlyCommissionColumns,
        `Rekap-Komisi-${MONTH_SHORT[month - 1]}-${year}`,
        'Rekap Komisi & Upah Teknisi (Bulanan)',
        `Periode: ${periodLabel} · GLAZ.ID Premium Auto Detail`
      );
      return;
    }
    const rows = [];
    weeklyWeeks.forEach((w) =>
      w.staff.forEach((r) =>
        rows.push({
          weekStart: w.weekStart,
          staffName: r.staffName,
          jobs: r.jobs,
          basePay: r.basePay,
          travelAllowance: r.travelAllowance,
          commissionAmount: r.commissionAmount,
          totalPay: r.totalPay,
        })
      )
    );
    const columns = [
      { header: 'Minggu (mulai)', value: (r) => tanggal(r.weekStart) },
      { header: 'Nama Teknisi', key: 'staffName' },
      { header: 'Jumlah Unit', key: 'jobs' },
      { header: 'Upah Dasar', value: (r) => rupiah(r.basePay) },
      { header: 'Uang Jalan', value: (r) => rupiah(r.travelAllowance) },
      { header: 'Komisi', value: (r) => rupiah(r.commissionAmount) },
      { header: 'Total Diterima', value: (r) => rupiah(r.totalPay) },
    ];
    runExport(
      'komisi',
      type,
      rows,
      columns,
      `Rekap-Komisi-Mingguan-${fileStamp()}`,
      'Rekap Komisi & Upah Teknisi (Mingguan)',
      '8 minggu terakhir · GLAZ.ID Premium Auto Detail'
    );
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
            Pencatatan otomatis Cash In dari booking selesai, pencatatan Cash Out, rekap komisi, serta ringkasan dan prakiraan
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
      <div className="flex flex-wrap gap-2 border-b border-border pb-2">
        {[
          { key: 'SUMMARY', label: 'Ringkasan' },
          { key: 'TRANSACTIONS', label: 'Riwayat Transaksi Kas' },
          { key: 'COMMISSION', label: 'Komisi Teknisi' },
          { key: 'FORECAST', label: 'Prakiraan & Proyeksi' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-lg text-xs font-label font-semibold transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'bg-primary text-white shadow-sm'
                : 'bg-card-bg-alt text-text-secondary hover:text-text-primary hover:bg-card-bg'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ================= TAB 1: SUMMARY & CHARTS ================= */}
      {activeTab === 'SUMMARY' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Total Pemasukan (Cash In)"
              value={formatRupiah(report?.totalIncome)}
              sub={`Bulan ${MONTH_SHORT[month - 1]} ${year}`}
              icon={ArrowDownLeft}
              tone="success"
            />
            <KpiCard
              label="Total Pengeluaran (Cash Out)"
              value={formatRupiah(report?.totalExpense)}
              sub="Operasional, chemical & logistik"
              icon={ArrowUpRight}
              tone="danger"
            />
            <KpiCard
              label="Net Cash Flow"
              value={formatRupiah(report?.netCashFlow)}
              sub={Number(report?.netCashFlow || 0) < 0 ? 'Defisit kas operasional' : 'Surplus kas operasional'}
              icon={Wallet}
              tone="primary"
            />
            <KpiCard
              label="Beban Komisi Teknisi"
              value={formatRupiah(report?.totalTechnicianPayout)}
              sub="Estimasi payout komisi"
              icon={Percent}
              tone="warning"
            />
          </div>

          {/* Period selector for the report */}
          <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-card-bg border border-border/80">
            <div className="flex items-center gap-2 text-xs font-label text-text-secondary">
              <Layers className="w-4 h-4 text-text-muted" />
              Periode laporan
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
              >
                {MONTH_SHORT.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg bg-input-bg border border-input-border text-xs text-text-primary focus:outline-none focus:border-primary"
              >
                {[year - 2, year - 1, year, year + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <ExportButtons
                busy={busyFor('ringkasan')}
                disabled={!report}
                onExcel={() => exportSummary('excel')}
                onPdf={() => exportSummary('pdf')}
              />
            </div>
          </div>

          {/* Trend 6 months */}
          <ChartCard
            title="Tren 6 Bulan - Pemasukan vs Pengeluaran"
            subtitle="Rekap arus kas dari transaksi tercatat"
          >
            <BarChart
              labels={monthlyTrend.map((m) => m.label)}
              series={trendSeries}
              height={210}
              formatValue={fmtAxis}
            />
          </ChartCard>

          {/* Revenue by service + expense by category */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ChartCard
              title="Pendapatan per Layanan"
              subtitle={`Kontribusi kategori layanan • ${MONTH_SHORT[month - 1]} ${year}`}
            >
              <BarList
                rows={(report?.serviceBreakdown || []).map((s) => ({
                  label: s.serviceName,
                  value: s.totalRevenue,
                  hint: `${s.bookingCount} unit`,
                }))}
                formatValue={formatRupiah}
              />
            </ChartCard>

            <ChartCard
              title="Pengeluaran per Kategori"
              subtitle={`Komposisi cash out • ${MONTH_SHORT[month - 1]} ${year}`}
            >
              <DonutChart
                data={expenseByCategory.map((c, i) => ({ ...c, color: CHART_COLORS[i % CHART_COLORS.length] }))}
                formatValue={formatCompact}
                centerLabel="Cash Out"
              />
            </ChartCard>
          </div>

          {/* Daily cash flow this month */}
          <ChartCard
            title="Arus Kas Harian"
            subtitle="Pemasukan & pengeluaran per hari pada periode terpilih"
          >
            <LineAreaChart
              labels={dailyRows.map((d) => d.label)}
              series={[
                { key: 'income', label: 'Pemasukan', color: COLOR_INCOME, values: dailyRows.map((d) => d.income), area: true },
                { key: 'expense', label: 'Pengeluaran', color: COLOR_EXPENSE, values: dailyRows.map((d) => d.expense) },
              ]}
              formatValue={fmtAxis}
            />
          </ChartCard>
        </div>
      )}

      {/* ================= TAB 2: TRANSACTIONS ================= */}
      {activeTab === 'TRANSACTIONS' && (
        <div className="rounded-xl bg-card-bg-alt/70 border border-border/80 overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-heading font-bold text-text-primary">
                Riwayat Transaksi Kas
              </h3>
              <p className="text-[11px] text-text-muted">
                Semua uang masuk dan keluar pada periode {periodLabel}
              </p>
            </div>
            <ExportButtons
              busy={busyFor('transaksi')}
              disabled={periodTransactions.length === 0}
              onExcel={() => exportTransactions('excel')}
              onPdf={() => exportTransactions('pdf')}
            />
          </div>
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
                {periodTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-text-muted">
                      Belum ada transaksi kas tercatat pada periode {periodLabel}.
                    </td>
                  </tr>
                ) : (
                  periodTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-card-bg/60 transition-colors">
                      <td className="py-3.5 px-6 font-mono text-text-secondary whitespace-nowrap">
                        {tx.transactionDate}
                      </td>
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        {tx.type === 'CASH_IN' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/24 text-emerald-400 font-bold border border-emerald-500/45 text-[10px]">
                            <ArrowDownLeft className="w-3 h-3" />
                            CASH IN
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-danger/24 text-danger font-bold border border-danger/45 text-[10px]">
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
                          <span>{tx.customerName || 'Booking'}</span>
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

      {/* ================= TAB 3: COMMISSION ================= */}
      {activeTab === 'COMMISSION' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-card-bg-alt border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <h3 className="font-heading font-bold text-text-primary">
                Rekap Komisi, Upah & Uang Jalan Teknisi
              </h3>
              <p className="text-text-muted text-[11px] mt-0.5">
                Per teknisi: upah dasar + uang jalan + komisi dari nilai layanan (tidak dibagi antar teknisi).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <div className="flex p-1 rounded-lg bg-card-bg border border-border text-xs">
                {['BULANAN', 'MINGGUAN'].map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setCommissionMode(mode)}
                    className={`px-3 py-1 rounded font-label font-medium transition-colors cursor-pointer ${
                      commissionMode === mode
                        ? 'bg-primary text-white'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {mode === 'BULANAN' ? 'Bulanan' : 'Mingguan'}
                  </button>
                ))}
              </div>
              <ExportButtons
                busy={busyFor('komisi')}
                disabled={
                  commissionMode === 'BULANAN' ? !report?.staffBreakdown?.length : weeklyWeeks.length === 0
                }
                onExcel={() => exportCommission('excel')}
                onPdf={() => exportCommission('pdf')}
              />
            </div>
          </div>

          {commissionMode === 'BULANAN' && report && (
            <div className="rounded-xl bg-card-bg border border-border/80 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                      <th className="py-3.5 px-5">Nama Teknisi</th>
                      <th className="py-3.5 px-5">Posisi</th>
                      <th className="py-3.5 px-5 text-center">Unit</th>
                      <th className="py-3.5 px-5 text-right">Nilai Layanan</th>
                      <th className="py-3.5 px-5 text-right">Upah Dasar</th>
                      <th className="py-3.5 px-5 text-right">Uang Jalan</th>
                      <th className="py-3.5 px-5 text-right">Komisi</th>
                      <th className="py-3.5 px-5 text-right">Total Payout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {report.staffBreakdown?.length ? (
                      report.staffBreakdown.map((st) => (
                        <tr key={st.staffId} className="hover:bg-card-bg/60 transition-colors">
                          <td className="py-4 px-5 font-heading font-medium text-text-primary text-sm">
                            {st.staffName}
                          </td>
                          <td className="py-4 px-5 text-text-secondary">{st.position}</td>
                          <td className="py-4 px-5 text-center font-mono font-bold">{st.completedJobsCount}</td>
                          <td className="py-4 px-5 text-right font-mono text-text-primary">
                            {formatRupiah(st.totalJobRevenue)}
                          </td>
                          <td className="py-4 px-5 text-right font-mono text-text-secondary">
                            {formatRupiah(st.totalBasePay)}
                          </td>
                          <td className="py-4 px-5 text-right font-mono text-text-secondary">
                            {formatRupiah(st.totalTravelAllowance)}
                          </td>
                          <td className="py-4 px-5 text-right font-mono text-emerald-400">
                            {formatRupiah(st.commissionAmount)}
                          </td>
                          <td className="py-4 px-5 text-right font-mono font-semibold text-text-primary">
                            {formatRupiah(st.totalPay)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-text-muted">
                          Belum ada data komisi bulan ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {commissionMode === 'MINGGUAN' &&
            (weeklyLoading ? (
              <div className="py-16 flex flex-col items-center justify-center">
                <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
                <p className="text-xs font-label text-text-muted">Memuat rekap mingguan…</p>
              </div>
            ) : weeklyWeeks.length === 0 ? (
              <div className="p-12 rounded-xl bg-card-bg border border-border/80 text-center text-xs text-text-muted">
                Belum ada data payout pada 8 minggu terakhir.
              </div>
            ) : (
              <div className="space-y-4">
                {weeklyWeeks.map((week) => (
                  <div
                    key={week.weekStart}
                    className="rounded-xl bg-card-bg border border-border/80 overflow-hidden shadow-sm"
                  >
                    <div className="px-5 py-3 border-b border-border/60 bg-card-bg/40 flex items-center justify-between">
                      <span className="text-xs font-heading font-bold text-text-primary">
                        Minggu {formatDateId(week.weekStart)} –{' '}
                        {formatDateId(
                          new Date(new Date(week.weekStart).getTime() + 6 * 86400000).toISOString()
                        )}
                      </span>
                      <span className="text-xs font-mono text-text-secondary">
                        Total:{' '}
                        <strong className="text-text-primary">{formatRupiah(week.total)}</strong>
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted">
                            <th className="py-2.5 px-5">Teknisi</th>
                            <th className="py-2.5 px-5 text-center">Unit</th>
                            <th className="py-2.5 px-5 text-right">Upah Dasar</th>
                            <th className="py-2.5 px-5 text-right">Uang Jalan</th>
                            <th className="py-2.5 px-5 text-right">Komisi</th>
                            <th className="py-2.5 px-5 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                          {week.staff.map((row) => (
                            <tr key={row.staffId} className="hover:bg-card-bg/60 transition-colors">
                              <td className="py-3 px-5 font-medium text-text-primary">{row.staffName}</td>
                              <td className="py-3 px-5 text-center font-mono">{row.jobs}</td>
                              <td className="py-3 px-5 text-right font-mono text-text-secondary">
                                {formatRupiah(row.basePay)}
                              </td>
                              <td className="py-3 px-5 text-right font-mono text-text-secondary">
                                {formatRupiah(row.travelAllowance)}
                              </td>
                              <td className="py-3 px-5 text-right font-mono text-emerald-400">
                                {formatRupiah(row.commissionAmount)}
                              </td>
                              <td className="py-3 px-5 text-right font-mono font-semibold text-text-primary">
                                {formatRupiah(row.totalPay)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            ))}
        </div>
      )}

      {/* ================= TAB 4: FORECAST ================= */}
      {activeTab === 'FORECAST' && (
        <div className="space-y-6">
          {/* --- Section A: AI model forecast --- */}
          <ChartCard
            title="Prakiraan Model AI"
            subtitle="Prediksi booking mingguan & estimasi revenue dari model prakiraan"
            action={
              <div className="flex items-center gap-2">
                {ai.state === 'ok' && aiData?.model_name && (
                  <span className="px-2.5 py-1 rounded bg-card-bg-alt border border-border text-[10px] font-mono text-text-secondary">
                    {aiData.model_name}
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  icon={RefreshCw}
                  onClick={runAiForecast}
                  loading={ai.state === 'loading'}
                >
                  Jalankan Ulang
                </Button>
              </div>
            }
          >
            {ai.state === 'loading' && (
              <div className="flex items-center justify-center gap-2 py-14 text-xs text-text-muted">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                <span>Menghubungi service prakiraan…</span>
              </div>
            )}

            {ai.state === 'idle' && (
              <div className="py-14 text-center text-xs text-text-muted">
                Prakiraan belum dijalankan.
              </div>
            )}

            {ai.state === 'error' && (
              <div className="p-5 rounded-xl bg-notice-warning-bg border border-notice-warning-border">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-warning flex-shrink-0 mt-0.5" />
                  <div className="space-y-1.5 text-xs text-notice-warning-text">
                    <p className="font-heading font-bold text-sm">
                      Service prakiraan AI belum tersedia
                    </p>
                    <p className="leading-relaxed">
                      Layanan prakiraan AI sedang tidak dapat dihubungi. Silakan coba beberapa saat lagi
                      dengan menekan <strong>Jalankan Ulang</strong>.
                    </p>
                    <p className="font-mono text-[11px] text-text-muted break-words">{ai.error}</p>
                  </div>
                </div>
              </div>
            )}

            {ai.state === 'ok' && aiData && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <MiniStat
                    label="Prediksi Booking"
                    value={`${Number(aiData.predicted_bookings || 0).toFixed(1)}`}
                    sub={
                      aiBookingLower != null && aiBookingUpper != null
                        ? `Rentang ${aiBookingLower}–${aiBookingUpper} unit`
                        : 'Unit minggu target'
                    }
                    icon={Activity}
                  />
                  <MiniStat
                    label="Estimasi Revenue"
                    value={formatRupiah(aiData.estimated_revenue_idr)}
                    sub={
                      aiRevenueLower != null && aiRevenueUpper != null
                        ? `${formatCompact(aiRevenueLower)} – ${formatCompact(aiRevenueUpper)}`
                        : 'Minggu target'
                    }
                    icon={TrendingUp}
                  />
                  <MiniStat
                    label="Rata-rata / Order"
                    value={formatRupiah(aiData.avg_order_value_idr)}
                    sub="Basis nilai transaksi"
                    icon={DollarSign}
                  />
                  <div className="p-5 rounded-xl bg-card-bg-alt border border-border/80">
                    <span className="text-[11px] font-label font-semibold uppercase text-text-muted block">
                      Tingkat Keyakinan
                    </span>
                    <span
                      className={`inline-block mt-2 px-3 py-1 rounded border text-sm font-heading font-semibold capitalize ${confidenceStyle(
                        aiData.tingkat_keyakinan
                      )}`}
                    >
                      {aiData.tingkat_keyakinan || '-'}
                    </span>
                    <span className="block mt-2 text-[11px] text-text-muted">
                      Target minggu {formatDateId(aiData.target_week_start)}
                    </span>
                  </div>
                </div>

                {/* Daily estimate */}
                <div className="p-5 rounded-xl bg-card-bg-alt border border-border/80">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-heading font-bold text-text-primary">
                      Estimasi per Hari (Minggu Target)
                    </h4>
                    <span className="text-[10px] text-text-muted">satuan: intensitas relatif</span>
                  </div>
                  {aiDaily ? (
                    <BarChart
                      labels={DAY_ORDER}
                      series={[
                        {
                          key: 'daily',
                          label: 'Estimasi',
                          color: COLOR_FORECAST,
                          values: DAY_ORDER.map((_, i) => pickDaily(aiDaily, i)),
                        },
                      ]}
                      height={170}
                      formatValue={(v) => Number(v).toFixed(1)}
                    />
                  ) : (
                    <p className="py-6 text-center text-xs text-text-muted">Data harian tidak tersedia.</p>
                  )}
                </div>

                {/* Data quality */}
                {aiQuality && (
                  <div className="p-5 rounded-xl bg-card-bg-alt border border-border/80">
                    <h4 className="text-xs font-heading font-bold text-text-primary mb-3">Kualitas Data Model</h4>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                      <QualityStat label="Minggu Riwayat" value={aiQuality.minggu_riwayat} />
                      <QualityStat label="Minggu Booking Nol" value={aiQuality.minggu_booking_nol} />
                      <QualityStat
                        label="Porsi Booking Berharga"
                        value={`${Math.round((aiQuality.porsi_booking_berharga || 0) * 100)}%`}
                      />
                      <QualityStat
                        label="Lolos Penjaga Kualitas"
                        value={aiQuality.lolos_penjaga ? 'Ya' : 'Tidak'}
                        tone={aiQuality.lolos_penjaga ? 'success' : 'warning'}
                      />
                    </div>
                  </div>
                )}

                {/* Warnings */}
                {aiWarnings.length > 0 && (
                  <div className="space-y-2">
                    {aiWarnings.map((w, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-notice-warning-bg border border-notice-warning-border flex items-start gap-2.5 text-xs text-notice-warning-text"
                      >
                        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span>
                          <span className="font-mono text-[10px] uppercase mr-1 opacity-80">{w.kode}</span>
                          {w.pesan}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* LLM / template summary */}
                {aiSummary?.teks && (
                  <div className="p-5 rounded-xl border border-highlight-border bg-highlight-bg">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-primary" />
                      <h4 className="text-xs font-heading font-bold text-text-primary">
                        Ringkasan Prakiraan
                      </h4>
                      <span className="ml-auto text-[10px] font-mono text-text-muted">
                        sumber: {aiSummary.sumber || '-'}
                        {aiSummary.model_llm ? ` • ${aiSummary.model_llm}` : ''}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">{aiSummary.teks}</p>
                  </div>
                )}

                {aiMeta && (
                  <p className="text-[10px] font-mono text-text-muted">
                    Kontrak {aiMeta.versi_kontrak} • dihitung {formatDateId(aiMeta.tanggal_hitung)}
                    {aiMeta.sumber_parameter ? ` • sumber: ${aiMeta.sumber_parameter}` : ''}
                  </p>
                )}
              </div>
            )}

            <FinanceRagAssistant
              year={year}
              month={month}
              monthOptions={MONTH_SHORT}
              onChangeMonth={setMonth}
              onChangeYear={setYear}
              periodLabel={periodLabel}
              aiData={aiData}
            />
          </ChartCard>

          {/* --- Section B: Internal trend forecast --- */}
          <ChartCard
            title="Proyeksi Tren Internal"
            subtitle="Dihitung dari tren kas internal (regresi linier) - tetap tersedia tanpa model AI"
          >
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <MiniStat
                  label={`Proyeksi Pemasukan ${nextMonthLabel}`}
                  value={formatRupiah(incomeFc.next)}
                  sub={`Rentang ${formatCompact(incomeFc.low)} – ${formatCompact(incomeFc.high)}`}
                  icon={TrendingUp}
                />
                <MiniStat
                  label={`Proyeksi Pengeluaran ${nextMonthLabel}`}
                  value={formatRupiah(expenseFc.next)}
                  sub="Estimasi beban bulan depan"
                  icon={Wallet}
                />
                <MiniStat
                  label="Proyeksi Net"
                  value={formatRupiah(incomeFc.next - expenseFc.next)}
                  sub="Selisih proyeksi masuk & keluar"
                  icon={DollarSign}
                />
              </div>

              <LineAreaChart
                labels={trendLabels}
                series={fcSeries}
                band={fcBand}
                formatValue={fmtAxis}
              />
              <p className="text-[11px] text-text-muted flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                Garis putus-putus & area transparan menunjukkan proyeksi bulan berikutnya beserta rentang keyakinan 80%.
              </p>
            </div>
          </ChartCard>

          {/* --- Section C: Maintenance pipeline --- */}
          <ChartCard
            title="Pipeline Maintenance Berulang"
            subtitle="Estimasi pekerjaan maintenance yang akan jatuh tempo dari reminder pelanggan"
            action={<Wrench className="w-4 h-4 text-primary" />}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <MiniStat label="Total Reminder" value={`${maintenancePipeline.total}`} sub="Status menunggu" icon={Clock} />
                <MiniStat label="Jatuh Tempo ≤ 30 Hari" value={`${maintenancePipeline.d30}`} sub="Peluang segera" icon={Clock} />
                <MiniStat label="≤ 60 Hari" value={`${maintenancePipeline.d60}`} sub="Pipeline menengah" icon={Clock} />
                <MiniStat label="≤ 90 Hari" value={`${maintenancePipeline.d90}`} sub="Pipeline lanjutan" icon={Clock} />
              </div>

              {maintenancePipeline.upcoming.length === 0 ? (
                <p className="py-6 text-center text-xs text-text-muted">
                  Belum ada jadwal maintenance mendatang yang tercatat.
                </p>
              ) : (
                <div className="rounded-xl border border-border/80 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                        <th className="py-3 px-5">Pelanggan</th>
                        <th className="py-3 px-5">Kendaraan</th>
                        <th className="py-3 px-5">Paket</th>
                        <th className="py-3 px-5 text-right">Jatuh Tempo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {maintenancePipeline.upcoming.map((r) => (
                        <tr key={r.id} className="hover:bg-card-bg/60 transition-colors">
                          <td className="py-3 px-5 font-heading font-medium text-text-primary">{r.customerName}</td>
                          <td className="py-3 px-5 text-text-secondary">
                            {r.vehicleInfo}
                            {r.vehiclePlateNumber ? ` • ${r.vehiclePlateNumber}` : ''}
                          </td>
                          <td className="py-3 px-5 text-text-secondary">{r.packageName}</td>
                          <td className="py-3 px-5 text-right font-mono text-text-primary">{formatDateId(r.dueDate)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </ChartCard>

          {/* --- Section D: Forecast log / accuracy --- */}
          <ChartCard
            title="Riwayat & Akurasi Prakiraan"
            subtitle="Log prakiraan terakhir beserta realisasi aktual (bila tersedia)"
          >
            {logs.length === 0 ? (
              <p className="py-6 text-center text-xs text-text-muted">Belum ada riwayat prakiraan tercatat.</p>
            ) : (
              <div className="rounded-xl border border-border/80 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border/60 text-[11px] font-label font-semibold uppercase tracking-wider text-text-muted bg-card-bg/40">
                      <th className="py-3 px-5">Minggu Target</th>
                      <th className="py-3 px-5">Model</th>
                      <th className="py-3 px-5 text-right">Prediksi Booking</th>
                      <th className="py-3 px-5 text-right">Aktual</th>
                      <th className="py-3 px-5 text-right">Selisih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {logs.slice(0, 8).map((l) => {
                      const predicted = l.predictedBookings;
                      const actual = l.actualBookings;
                      const diff = predicted != null && actual != null ? actual - predicted : null;
                      return (
                        <tr key={l.id} className="hover:bg-card-bg/60 transition-colors">
                          <td className="py-3 px-5 font-mono text-text-secondary">{formatDateId(l.targetWeekStart)}</td>
                          <td className="py-3 px-5 text-text-secondary">{l.modelVersion || '-'}</td>
                          <td className="py-3 px-5 text-right font-mono text-text-primary">
                            {predicted != null ? Number(predicted).toFixed(1) : '-'}
                          </td>
                          <td className="py-3 px-5 text-right font-mono text-text-primary">
                            {actual != null ? actual : '-'}
                          </td>
                          <td
                            className={`py-3 px-5 text-right font-mono ${
                              diff == null ? 'text-text-muted' : diff >= 0 ? 'text-success' : 'text-danger'
                            }`}
                          >
                            {diff == null ? '-' : `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </ChartCard>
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
              min="1"
              max="10000000000"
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

/* ---------------------------------------------------------------- helpers */

function ChartCard({ title, subtitle, action, children }) {
  return (
    <div className="rounded-xl bg-card-bg border border-border/80 p-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-border/60 pb-3 mb-4">
        <div>
          <h3 className="text-sm font-heading font-bold text-text-primary">{title}</h3>
          {subtitle && <p className="text-[11px] text-text-muted mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function KpiCard({ label, value, sub, icon: Icon, tone = 'primary' }) {
  const tones = {
    primary: 'bg-primary/18 text-primary border-primary/30',
    success: 'bg-success/20 text-success border-success/45',
    danger: 'bg-danger/20 text-danger border-danger/45',
    warning: 'bg-warning/20 text-warning border-warning/45',
  };
  return (
    <div className="p-5 rounded-xl bg-card-bg border border-border/80 flex items-center justify-between">
      <div className="min-w-0">
        <span className="text-[11px] font-label font-semibold text-text-muted uppercase block">{label}</span>
        <span className="text-xl font-heading font-bold text-text-primary mt-1 block truncate">{value}</span>
        <span className="text-[10px] text-text-muted mt-1 block">{sub}</span>
      </div>
      <div className={`p-3 rounded-lg border flex-shrink-0 ${tones[tone]}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}

function MiniStat({ label, value, sub, icon: Icon }) {
  return (
    <div className="p-5 rounded-xl bg-card-bg-alt border border-border/80">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-label font-semibold uppercase text-text-muted">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-text-muted" />}
      </div>
      <span className="block mt-2 text-xl font-heading font-bold text-text-primary">{value}</span>
      {sub && <span className="block mt-1 text-[11px] text-text-muted">{sub}</span>}
    </div>
  );
}

function QualityStat({ label, value, tone }) {
  const toneClass =
    tone === 'success'
      ? 'text-success'
      : tone === 'warning'
        ? 'text-warning'
        : 'text-text-primary';
  return (
    <div className="p-3 rounded-lg bg-card-bg border border-border/60">
      <span className="text-[10px] text-text-muted block">{label}</span>
      <span className={`block mt-1 font-mono font-semibold ${toneClass}`}>{value ?? '-'}</span>
    </div>
  );
}

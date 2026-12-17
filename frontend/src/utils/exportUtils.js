/**
 * Shared export helpers (Excel & PDF) for owner-facing reports.
 *
 * Everything is written in plain, non-technical Indonesian so the client can
 * hand the files straight into a meeting.
 *
 * Libraries are loaded on demand (dynamic import) so they never bloat the
 * main application bundle.
 *
 * Column shape:
 *   { header: 'Nama Teknisi', key: 'name' }            // field on the row object
 *   { header: 'Total', value: (row) => 'Rp 10.000' }   // computed cell
 */

import logoInkUrl from '../assets/glaz-logo-ink.png';

/** Turn a value into a plain exportable scalar (numbers/strings only). */
const cellValue = (col, row) => {
  const raw = typeof col.value === 'function' ? col.value(row) : row?.[col.key];
  if (raw === null || raw === undefined) return '';
  return typeof raw === 'object' ? String(raw) : raw;
};

/** "12 Mei 2026" style date for filenames (safe for file systems). */
export const fileStamp = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/**
 * Download a table as an Excel file (.xlsx).
 */
export async function exportToExcel({ filename, sheetName = 'Data', columns, rows }) {
  const XLSX = await import('xlsx');

  const header = columns.map((c) => c.header);
  const body = rows.map((r) => columns.map((c) => cellValue(c, r)));
  const aoa = [header, ...body];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = columns.map((c, i) => ({
    wch: Math.min(
      40,
      Math.max(
        c.header.length + 2,
        ...body.map((row) => String(row[i] ?? '').length + 2),
        10
      )
    ),
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

/**
 * Download a table as a PDF (A4, auto orientation-friendly landscape).
 */
export async function exportToPdf({
  filename,
  title,
  subtitle = '',
  columns,
  rows,
  footerNote = '',
}) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFontSize(15);
  doc.setTextColor(26, 24, 20);
  doc.text(title, 40, 44);

  let y = 62;
  if (subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(110, 104, 92);
    doc.text(subtitle, 40, y);
    y += 16;
  }

  autoTable(doc, {
    startY: y,
    head: [columns.map((c) => c.header)],
    body: rows.map((r) => columns.map((c) => String(cellValue(c, r)))),
    styles: { fontSize: 8, cellPadding: 5, textColor: [40, 37, 32] },
    headStyles: { fillColor: [172, 63, 29], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 242, 232] },
    margin: { left: 40, right: 40 },
    didDrawPage: () => {
      const pageCount = doc.internal.getNumberOfPages();
      const pageH = doc.internal.pageSize.getHeight();
      doc.setFontSize(8);
      doc.setTextColor(140, 133, 120);
      doc.text(
        `Halaman ${doc.internal.getCurrentPageInfo().pageNumber} dari ${pageCount}`,
        pageWidth - 40,
        pageH - 20,
        { align: 'right' }
      );
    },
  });

  if (footerNote) {
    const pageH = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setTextColor(140, 133, 120);
    doc.text(footerNote, 40, pageH - 20);
  }

  doc.save(`${filename}.pdf`);
}

/**
 * Buat & unduh invoice PDF untuk satu booking.
 * Semua data diambil dari objek booking (BookingDto).
 */
export async function generateBookingInvoice(booking) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const m = 44;

  const issued = new Date();
  const invoiceNo = `INV/${issued.getFullYear()}/${String(booking.id ?? 0).padStart(4, '0')}`;
  const isHome = booking.location === 'HOME_SERVICE';

  // ---- Header ----
  let logoData = null;
  try {
    const res = await fetch(logoInkUrl);
    const blob = await res.blob();
    logoData = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  } catch {
    logoData = null;
  }

  if (logoData) {
    const logoW = 165;
    const logoH = logoW * (254 / 1000);
    doc.addImage(logoData, 'PNG', m, 42, logoW, logoH, undefined, 'FAST');
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(26, 24, 20);
    doc.text('GLAZ.ID', m, 62);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(110, 104, 92);
    doc.text('Premium Auto Detail', m, 76);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(172, 63, 29);
  doc.text('INVOICE', pageW - m, 62, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(110, 104, 92);
  doc.text(`No. ${invoiceNo}`, pageW - m, 76, { align: 'right' });
  doc.text(`Tanggal: ${tanggal(issued)}`, pageW - m, 88, { align: 'right' });

  doc.setDrawColor(213, 201, 179);
  doc.setLineWidth(1);
  doc.line(m, 100, pageW - m, 100);

  // ---- Customer & vehicle ----
  let y = 122;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(110, 104, 92);
  doc.text('DITAGIHKAN KEPADA', m, y);
  doc.text('KENDARAAN', pageW / 2 + 10, y);

  doc.setFontSize(11);
  doc.setTextColor(26, 24, 20);
  doc.text(booking.customerName || '-', m, y + 16);
  doc.text(
    `${booking.vehicleBrand || ''} ${booking.vehicleModel || ''}`.trim() || '-',
    pageW / 2 + 10,
    y + 16
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(70, 63, 53);
  doc.text(booking.customerPhone || '-', m, y + 30);
  if (booking.customerAddress) {
    doc
      .splitTextToSize(booking.customerAddress, pageW / 2 - m - 20)
      .forEach((line, i) => doc.text(line, m, y + 42 + i * 12));
  }
  doc.text(`Plat: ${booking.vehiclePlateNumber || '-'}`, pageW / 2 + 10, y + 30);
  doc.text(
    `Ukuran: ${booking.vehicleSize || '-'}${booking.vehicleColor ? '  |  Warna: ' + booking.vehicleColor : ''}`,
    pageW / 2 + 10,
    y + 42
  );

  y += 74;

  // ---- Service & schedule ----
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(110, 104, 92);
  doc.text('LAYANAN', m, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(26, 24, 20);
  doc.text(
    `${booking.packageName || '-'}${booking.categoryName ? ' (' + booking.categoryName + ')' : ''}`,
    m,
    y + 16
  );
  let schedY = y + 30;
  if (booking.productName) {
    doc.setFontSize(9);
    doc.setTextColor(70, 63, 53);
    doc.text(`Produk: ${booking.productName}`, m, schedY);
    schedY += 14;
  }
  doc.setFontSize(9);
  doc.setTextColor(70, 63, 53);
  doc.text(
    `Jadwal: ${tanggal(booking.bookingDate)} | ${jam(booking.startTime)} WIB | ${
      isHome ? 'Home Service' : 'Workshop'
    }`,
    m,
    schedY
  );
  y = schedY + 20;

  // ---- Line items ----
  const serviceAmount = booking.servicePrice ?? booking.finalPrice ?? 0;
  const travelAmount = booking.travelFee ?? 0;
  const total = booking.finalPrice ?? serviceAmount + travelAmount;

  const rows = [['Nilai Layanan', rupiah(serviceAmount)]];
  if (travelAmount > 0) rows.push(['Uang Jalan Home Service', rupiah(travelAmount)]);

  autoTable(doc, {
    startY: y,
    head: [['Keterangan', 'Jumlah']],
    body: rows,
    foot: [['Total', rupiah(total)]],
    styles: { fontSize: 9, cellPadding: 6, textColor: [40, 37, 32] },
    headStyles: { fillColor: [172, 63, 29], textColor: [255, 255, 255], fontStyle: 'bold' },
    footStyles: { fillColor: [248, 242, 232], textColor: [26, 24, 20], fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: m, right: m },
  });

  let after = doc.lastAutoTable.finalY + 20;

  // ---- Payment status ----
  const paid = Boolean(booking.isPaid);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...(paid ? [46, 139, 87] : [193, 51, 42]));
  doc.text(`Status Pembayaran: ${paid ? 'LUNAS' : 'BELUM LUNAS'}`, m, after);

  const staffNames = (booking.assignedStaff || []).map((s) => s.fullName).join(', ');
  if (staffNames) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(70, 63, 53);
    doc.text(`Teknisi: ${staffNames}`, m, after + 16);
    after += 16;
  }

  if (booking.notes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(70, 63, 53);
    const noteLines = doc.splitTextToSize(`Catatan: ${booking.notes}`, pageW - m * 2);
    doc.text(noteLines, m, after + 16);
  }

  // ---- Footer ----
  doc.setDrawColor(213, 201, 179);
  doc.line(m, pageH - 60, pageW - m, pageH - 60);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(140, 133, 120);
  doc.text('Terima kasih atas kepercayaan Anda. GLAZ.ID - Premium Auto Detail.', m, pageH - 44);
  doc.text('Dokumen ini dibuat otomatis oleh sistem.', m, pageH - 32);

  doc.save(`Invoice-${invoiceNo.replace(/\//g, '-')}.pdf`);
}

/** Format an integer as "Rp 1.234.567". */
export const rupiah = (val) => {
  if (val === null || val === undefined || val === '') return 'Rp 0';
  return 'Rp ' + Number(val).toLocaleString('id-ID');
};

/** Format a date string (YYYY-MM-DD) as "12 Mei 2026". */
export const tanggal = (d) => {
  if (!d) return '-';
  try {
    return new Date(d).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return String(d);
  }
};

/** Format a time (ISO or HH:mm) as "09:30". */
export const jam = (t) => {
  if (!t) return '-';
  const s = String(t);
  if (/^\d{2}:\d{2}/.test(s)) return s.substring(0, 5);
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
};

/** Minutes between two times as "8j 30m" (durasi kerja). */
export const durasi = (start, end) => {
  if (!start || !end) return '-';
  const a = new Date(start);
  const b = new Date(end);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return '-';
  const mins = Math.max(0, Math.round((b - a) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} menit`;
  if (m === 0) return `${h} jam`;
  return `${h} jam ${m} menit`;
};

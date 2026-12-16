# Requirement Gathering — GLAZ.ID AUTO CARE

Dokumen kerja internal tim capstone.

## 1. Gambaran Umum

Glaz.id merupakan bisnis auto care yang dikelola oleh Mas Jovanca dan Mas Deandre bersama tiga staff.
Layanan yang ditawarkan mencakup detailing, coating, PPF, kaca film, dan pencucian mobil. Bisnis
beroperasi dari base camp rumah serta melayani pelanggan melalui home service maupun workshop.

Saat ini, operasional masih menggunakan beberapa platform dan pencatatan manual, seperti WhatsApp,
Google Calendar, notes, dan MyBusiness. Oleh karena itu, dibutuhkan web app terpusat untuk mengelola
data pelanggan, booking, jadwal staff, pricelist, inventory, serta keuangan.

Tujuan utama sistem adalah meningkatkan efisiensi operasional, mengurangi kesalahan pencatatan dan
miskomunikasi, serta membantu owner memantau bisnis melalui satu aplikasi.

## 2. Kondisi Saat Ini dan Permasalahan

1. **Booking dan komunikasi pelanggan**
   - Pelanggan berasal dari media sosial, seperti Instagram, WhatsApp, Facebook, serta referensi pelanggan.
   - Pelanggan menghubungi owner untuk menanyakan harga, jenis layanan, dan paket yang sesuai dengan kendaraannya.
   - Data pesanan masih dicatat secara manual melalui notes, kemudian dimasukkan ke Google Calendar.
   - Informasi pesanan tersebar di berbagai percakapan sehingga berisiko terjadi kesalahan pencatatan.
2. **Penjadwalan staff**
   - Google Calendar digunakan untuk mencatat jadwal pekerjaan.
   - Owner terkadang lupa menyampaikan perubahan jadwal kepada staff.
   - Staff membutuhkan akses untuk melihat jadwal, lokasi, dan detail pekerjaan masing-masing.
   - Saat ini Google Calendar sudah digunakan dengan reminder 30 menit sebelum jadwal.
3. **Database pelanggan dan histori treatment**
   - Owner masih harus mencari riwayat treatment melalui percakapan WhatsApp.
   - Data pelanggan, kendaraan, alamat, dan histori layanan belum tersimpan dalam satu database terpusat.
   - Reminder maintenance pelanggan masih dilakukan secara manual.
4. **Inventory**
   - Belum tersedia sistem inventory yang terstruktur.
   - Pendataan alat dan bahan serta stock opname menjadi salah satu hambatan operasional.
5. **Keuangan dan komisi staff**
   - Pencatatan cash in dan cash out masih membutuhkan proses manual.
   - Perhitungan komisi dan uang jalan staff memerlukan pencatatan tersendiri.
   - Owner membutuhkan rekap komisi mingguan dan laporan cash flow bulanan.
6. **Pricelist dan data vendor**
   - Paket treatment memiliki detail layanan, harga, ukuran kendaraan, garansi, dan maintenance yang berbeda.
   - Harga vendor dapat berbeda berdasarkan merek, ukuran kendaraan, dan jenis layanan.
   - Owner membutuhkan sistem yang memungkinkan pembaruan data secara mandiri.

## 3. Aktor dan Hak Akses

### A. Owner/Admin (Mas Jovanca dan Mas Deandre)

- Mengelola data pelanggan dan kendaraan.
- Membuat, mengubah, dan mengelola booking.
- Mengatur jadwal serta penugasan staff.
- Mengelola paket treatment dan pricelist.
- Memantau progres pekerjaan staff.
- Mengelola inventory dan stock opname.
- Mengelola cash in/out dan rekap komisi.
- Memantau laporan keuangan.
- Mengelola reminder maintenance pelanggan.

### B. Staff

- Login ke aplikasi.
- Melakukan absensi.
- Melihat jadwal dan tugas yang ditugaskan.
- Melihat detail kendaraan, paket treatment, tanggal, jam, dan alamat pelanggan.
- Melihat perubahan jadwal dan progres pekerjaan.

Untuk rancangan awal, perubahan jadwal dan pengelolaan data operasional utama hanya dapat
dilakukan oleh owner.

## 4. Modul Booking dan Penjadwalan

### A. Alur booking yang diusulkan

1. Pelanggan menghubungi Glaz.id melalui WhatsApp atau media sosial.
2. Owner menggali kebutuhan pelanggan, termasuk jenis kendaraan, ukuran kendaraan, dan treatment yang dibutuhkan.
3. Owner memberikan informasi paket dan harga sesuai kebutuhan pelanggan.
4. Setelah pelanggan menyetujui pesanan, pelanggan mengisi formulir booking.
5. Data booking masuk ke database aplikasi.
6. Owner mengonfirmasi pesanan, menentukan jadwal, lokasi layanan, dan staff yang bertugas.
7. Jadwal tersimpan di aplikasi dan dapat dikirim ke Google Calendar jika integrasi berhasil.
8. Staff melihat jadwal dan detail pekerjaan melalui aplikasi atau Google Calendar.

### B. Data booking yang wajib disimpan

- ID booking.
- Nama pelanggan.
- Nomor WhatsApp.
- Alamat lengkap pelanggan.
- Pin atau tautan Google Maps jika tersedia.
- Jenis dan ukuran kendaraan.
- Paket atau treatment yang dipilih.
- Tanggal dan jam mulai.
- Estimasi durasi pekerjaan.
- Total harga.
- Jenis layanan: home service atau workshop.
- Staff yang ditugaskan.
- Status booking.
- Status pekerjaan.
- Status pembayaran.
- Catatan khusus kendaraan atau permintaan pelanggan.
- Histori perubahan jadwal.

Satu pelanggan dapat memiliki lebih dari satu kendaraan. Oleh karena itu, data pelanggan dan
kendaraan sebaiknya dikelola sebagai entitas terpisah.

### C. Aturan penjadwalan

- Menggunakan prinsip FIFO (First In, First Out), yaitu pelanggan yang lebih dahulu melakukan pemesanan diprioritaskan.
- Penjadwalan tetap mempertimbangkan ketersediaan staff, durasi pekerjaan, dan lokasi layanan.
- Hanya owner yang dapat mengubah jadwal.
- Perubahan jadwal harus tersampaikan kepada staff terkait.
- Sistem perlu membantu mendeteksi potensi bentrok jadwal.

## 5. Integrasi Google Calendar

Google Calendar merupakan aplikasi yang sudah familiar bagi owner dan digunakan dalam operasional saat ini.

Kebutuhan integrasi yang diharapkan:

- Owner membuat atau mengubah jadwal melalui web app.
- Jadwal dapat disinkronkan ke Google Calendar staff.
- Staff menerima reminder, dengan target 30 menit sebelum pekerjaan dimulai.
- Perubahan jadwal dari aplikasi dapat tercermin pada kalender staff.
- Staff dapat melihat jadwal tanpa harus terus-menerus bertanya kepada owner.

Integrasi perlu diuji menggunakan Google Calendar API, termasuk autentikasi dan izin akses kalender.
Jika integrasi tidak memungkinkan dalam ruang lingkup capstone, aplikasi tetap harus memiliki
kalender internal.

## 6. Database Pelanggan dan Histori Treatment

Data pelanggan yang dibutuhkan:

- Nama pelanggan.
- Nomor WhatsApp.
- Alamat pelanggan.
- Data kendaraan yang dimiliki.
- Histori treatment setiap kendaraan.
- Tanggal treatment.
- Jenis treatment dan paket.
- Harga treatment.
- Informasi garansi.
- Jadwal maintenance berikutnya.
- Catatan atau complaint jika diperlukan.

Setiap treatment dapat memiliki ketentuan garansi dan interval maintenance yang berbeda. Aturan
reminder enam bulanan masih perlu dikonfirmasi kepada owner.

## 7. Pricelist dan Data Vendor

Berdasarkan dokumen pricelist yang diberikan, layanan coating memiliki tiga tier paket: Essential,
Plus, dan Prestige.

### A. Pricelist coating

**Essential Package**

- Small: Rp2.000.000
- Medium: Rp2.300.000
- Large: Rp2.600.000
- Xtra Large: Rp3.000.000

**Plus Package**

- Small: Rp3.000.000
- Medium: Rp3.300.000
- Large: Rp3.600.000
- Xtra Large: Rp4.000.000

**Prestige Package**

- Small: Rp4.500.000
- Medium: Rp4.900.000
- Large: Rp5.400.000
- Xtra Large: Rp6.000.000

### B. Detail paket berdasarkan dokumen owner

**Essential Package**

- Wash dan decontamination.
- Water spot remover dan tar remover.
- Interior cleaning dan engine bay cleaning.
- 3-step polish.
- Ceramic coating menggunakan Fireball Wizard, dengan klaim masa perlindungan 1–2 tahun.
- Glass coating dan wheels coating.
- Cabin fogging.
- Garansi 2 tahun sesuai dokumen.

**Plus Package**

- Layanan yang tercantum pada Essential Package.
- Graphene ceramic coating menggunakan Fireball FX88, dengan klaim masa perlindungan 3 tahun.
- Trim coating.
- Garansi 2 tahun sesuai dokumen.

**Prestige Package**

- Layanan yang tercantum pada Essential Package.
- Graphene ceramic coating menggunakan Fireball Eternity, dengan klaim masa perlindungan 5 tahun.
- Trim coating dan interior coating.
- Garansi 2 tahun sesuai dokumen.

Catatan: klaim masa perlindungan coating dan garansi mengikuti dokumen yang diberikan dan perlu
dikonfirmasi kepada owner. Keduanya tidak boleh otomatis dianggap sebagai hal yang sama.

### C. Kebutuhan modul pricelist

Owner perlu dapat:

- Menambah, mengubah, dan menonaktifkan paket.
- Mengatur harga berdasarkan tier dan ukuran kendaraan.
- Mengubah deskripsi dan detail treatment.
- Menyimpan harga vendor dan harga jual.
- Menyimpan informasi garansi dan maintenance.
- Memperbarui data tanpa mengubah kode aplikasi.

Catatan validasi: contoh booking Prestige Package mencantumkan total Rp4.000.000, sedangkan
pricelist Prestige Small menunjukkan Rp4.500.000. Perbedaan ini perlu dikonfirmasi kepada owner
sebelum aturan harga otomatis diterapkan.

## 8. Staff, Komisi, dan Uang Jalan

### A. Ketentuan awal yang diketahui

- Detailing dan coating: komisi staff sebesar 5% dari harga treatment, berlaku untuk semua layanan detailing dan coating.
- Cuci mobil: harga layanan disebut sebesar Rp50.000, tetapi skema komisi belum dipastikan.
- PPF dan kaca film: memiliki skema komisi berbeda yang masih perlu dikonfirmasi.
- Uang jalan: jarak 10 km dari workshop disebut gratis, dengan biaya Rp7.000 per km tambahan.
- Staff menerima gaji bulanan.
- Rekap komisi staff dilakukan setiap minggu.
- Cash flow dipantau secara bulanan.

### B. Kebutuhan sistem

- Menghitung komisi berdasarkan jenis treatment dan aturan yang berlaku.
- Mencatat uang jalan.
- Menyediakan rekap komisi mingguan.
- Membantu owner memantau biaya operasional staff.
- Memisahkan komisi, gaji bulanan, dan pengeluaran operasional.

### C. Hal yang perlu dikonfirmasi

- Uang jalan dihitung satu arah atau pulang-pergi.
- Pembagian uang jalan jika beberapa staff mengerjakan pesanan yang sama.
- Skema komisi cuci mobil, PPF, kaca film, dan treatment gabungan.
- Dasar perhitungan komisi dan kemungkinan potongan atau penyesuaian.

## 9. Inventory dan Stock Opname

Sistem inventory direncanakan untuk membantu pendataan bahan dan alat detailing.

Kebutuhan awal:

- Data item dan kategori.
- Satuan dan jumlah stok.
- Pencatatan stok masuk dan keluar jika dibutuhkan.
- Pencatatan hasil stock opname.
- Histori perubahan stok.
- Pengelolaan inventory oleh owner.

Cakupan inventory masih perlu dikonfirmasi: apakah hanya bahan habis pakai atau termasuk alat
kerja. Perlu dipastikan juga apakah penggunaan bahan dicatat pada setiap treatment atau cukup
melalui stock opname berkala.

## 10. Cash In/Out dan Laporan Keuangan

Sistem perlu membantu owner mencatat pemasukan dan pengeluaran bisnis secara terpusat.

Kebutuhan:

- Pencatatan cash in dan cash out.
- Pencatatan transaksi yang terkait dengan booking.
- Rekap pemasukan dan pengeluaran.
- Rekap komisi staff mingguan.
- Laporan cash flow bulanan.
- Pencatatan pengeluaran vendor dan operasional.

Alur yang diusulkan:

1. Pekerjaan ditandai selesai oleh pengguna yang berwenang.
2. Sistem menyiapkan transaksi berdasarkan data pesanan.
3. Owner meninjau dan mengonfirmasi transaksi.
4. Transaksi dicatat ke cash in/out sesuai status pembayaran.
5. Data digunakan untuk laporan keuangan.

Status pekerjaan dan status pembayaran harus dipisahkan. Treatment yang selesai belum tentu berarti
pelanggan sudah membayar lunas.

Penanganan uang muka, pelunasan, refund, pembayaran vendor, dan biaya operasional masih perlu
dikonfirmasi.

## 11. Reminder Maintenance Pelanggan

Saat ini reminder pelanggan dilakukan secara manual melalui WhatsApp.

Sistem diharapkan dapat:

- Menyimpan tanggal treatment dan jadwal maintenance.
- Menentukan jadwal reminder berdasarkan jenis treatment.
- Menampilkan pelanggan yang mendekati jadwal maintenance.
- Menyiapkan pesan reminder untuk pelanggan.
- Memberikan opsi review oleh owner sebelum pesan dikirim.
- Mendukung pengiriman otomatis jika sudah dikonfigurasi dan diuji.

Rekomendasi awal adalah menggunakan review oleh owner sebagai pengaturan default untuk mengurangi
risiko kesalahan penerima, alamat, dan jadwal.

Kanal pengiriman dan integrasi WhatsApp masih perlu divalidasi dari sisi API, biaya, dan teknis
implementasi.

## 12. AI Chatbot dan Formulir Booking

AI chatbot merupakan usulan fitur untuk membantu menjawab pertanyaan awal pelanggan mengenai paket,
harga, dan layanan.

Alur yang diusulkan:

1. Pelanggan bertanya melalui kanal komunikasi yang didukung.
2. Chatbot memberikan informasi berdasarkan data pricelist yang dikelola owner.
3. Ketika pelanggan siap memesan, chatbot menawarkan formulir booking.
4. Pelanggan mengisi data pribadi, kendaraan, alamat, dan kebutuhan treatment.
5. Data masuk ke database aplikasi.
6. Owner meninjau pesanan, mengonfirmasi detail, dan menetapkan jadwal serta staff.

Chatbot tidak boleh mengarang harga atau menjanjikan jadwal tanpa memeriksa ketersediaan. Integrasi
WhatsApp atau kanal lainnya perlu divalidasi sebelum ditetapkan sebagai fitur final.

## 13. Prioritas Implementasi Capstone

**Prioritas 0 — Operasional inti**

- Login dan hak akses.
- Database pelanggan dan kendaraan.
- Booking dan penjadwalan.
- Pricelist dan detail treatment.
- Penugasan staff.
- Kalender internal.

**Prioritas 1 — Pengelolaan operasional**

- Absensi dan progres staff.
- Histori treatment.
- Reminder maintenance.
- Cash in/out dan rekap komisi.
- Inventory dan stock opname.
- Laporan bulanan.

**Prioritas 2 — Otomatisasi tambahan**

- Integrasi Google Calendar API.
- Reminder pelanggan otomatis.
- AI chatbot dan formulir booking otomatis.
- Complaint log jika dibutuhkan.

Urutan ini merupakan usulan awal. Prioritas final perlu disesuaikan dengan waktu capstone, kebutuhan
owner, dan kelayakan teknis.

## 14. Daftar Pertanyaan untuk Owner

1. Apa saja kriteria ukuran kendaraan Small, Medium, Large, dan Xtra Large?
2. Mengapa contoh booking Prestige Package mencantumkan Rp4.000.000, sedangkan pricelist Prestige Small menunjukkan Rp4.500.000?
3. Apakah semua treatment memiliki masa garansi dan interval maintenance yang berbeda?
4. Bagaimana perhitungan komisi untuk cuci mobil, PPF, kaca film, dan treatment gabungan?
5. Apakah uang jalan dihitung satu arah atau pulang-pergi?
6. Bagaimana pembagian uang jalan jika beberapa staff mengerjakan satu pesanan?
7. Apakah inventory mencakup bahan habis pakai, alat kerja, atau keduanya?
8. Bagaimana penanganan uang muka, pelunasan, refund, dan pengeluaran vendor?
9. Apakah transaksi dicatat sebagai pemasukan setelah pembayaran dikonfirmasi?
10. Apakah staff hanya melihat progres atau juga diperbolehkan memperbarui status pekerjaan?

## 15. Daftar Pertanyaan untuk Kita

1. Apakah integrasi Google Calendar memungkinkan sesuai kebutuhan dan akses kalender staff?
2. Kanal apa yang akan digunakan chatbot dan reminder pelanggan?

## Kesimpulan

Web app Glaz.id dirancang untuk menjadikan booking sebagai pusat alur operasional. Dari satu data
pesanan, sistem dapat menghubungkan pelanggan, kendaraan, paket treatment, jadwal, staff, histori
layanan, dan transaksi.

Pengembangan sebaiknya dimulai dari kebutuhan inti yang saat ini masih dikerjakan secara manual.
Integrasi Google Calendar, reminder otomatis, inventory lanjutan, dan AI chatbot dapat dikembangkan
bertahap setelah alur utama berjalan dengan baik dan kebutuhan owner tervalidasi.

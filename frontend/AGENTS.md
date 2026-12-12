# AGENTS.md - Konvensi UI/UX Frontend LOKA

Aturan ini melengkapi `AGENTS.md` di root repositori untuk seluruh pekerjaan di bawah `frontend/`.

## 1. Layout & Tampilan Halaman
* Gunakan lebar penuh (`w-full`) pada halaman dashboard Admin, Dosen, dan Mahasiswa agar tepi kanan sejajar dengan jam di topbar (jangan membatasi dengan `max-w-[1136px]`).
* Gunakan judul menu & halaman **`Mata Kuliah`** (bukan `Mata Kuliah Paket`) pada workspace Admin.
* Untuk daftar berjumlah sedikit dan berpasangan (seperti Periode Akademik per tahun ajaran `Ganjil`/`Genap`), prioritaskan layout kartu berpasangan dibandingkan tabel lebar.

## 2. Tab & Toggle
* **Tab antar-entitas level halaman** (mis. `Paket MK Kurikulum` vs `Master Mata Kuliah`, `Daftar Profil Lulusan` vs `Matriks Hubungan CPL–PL`) wajib memakai komponen `UnderlineTabs`.
* **Toggle opsi/filter ringkas** di dalam kartu, toolbar, atau modal (mis. `Ganjil | Genap`, `Semua | Aktif | Draft | Arsip`) wajib memakai komponen `SegmentedControl` (`variant="light"`, default bergaya **Soft Subtle Tactile** dengan rel cekung `.loka-seg-track` & pill specular `.loka-seg-pill` di `src/index.css`).
* **Input pencarian (`SearchInput` di `src/components/ui/SearchInput.jsx`):** gunakan komponen `SearchInput` (`.loka-search-field`, tinggi `36px`, sudut `10px`, gaya cekung lembut sepasang dengan `SegmentedControl`, ikon kaca pembesar + tombol hapus cepat) di seluruh toolbar daftar.
* Pastikan tab/toggle menahan lebar teks aktif (`invisible font-semibold`) agar 0px pergeseran layout saat diklik.

## 3. Pola Form, Tabel & Aksi CRUD
* Form penambahan entitas yang jarang dipakai (periode baru, versi kurikulum baru, tambah pengguna satuan, import Excel/CSV) diletakkan dalam **popup modal satu kolom** yang dipicu tombol CTA di kanan header, bukan card form inline permanen di atas daftar.
* Pada tombol aksi baris/kartu: letakkan aksi transisi status utama (`Tutup`, `Aktifkan`, `Arsipkan`, `Nonaktifkan`) di **ujung kiri** grup aksi; gunakan ikon pensil untuk `Ubah` dan ikon sampah untuk `Hapus` di kanan. Untuk transisi kunci/arsip/nonaktif, pakai gaya **soft-tinted fill** (`bg-[#F7EAE1] hover:bg-[#F0D5C2] text-[#9A4213] border border-[#E8B899]/60`).
* Gunakan label singkat dan bebas jargon untuk seleksi konteks (`Pilihan`, `Terpilih`, `Pilih`, atau centang lingkaran hijau `#1A5C4D` di ujung kiri kartu/baris).
* Gunakan `fetchAllPages(...)` pada halaman admin yang memuat pengguna/mahasiswa/kurikulum (hindari hardcoded `limit: 100`). Jangan menampilkan UUID mentah sebagai fallback di UI; tampilkan `—`.

## 4. Gaya Permukaan & Aksen Visual
* **Kartu KPI Glassmorphism (`.loka-glass-kpi` di `src/index.css`):** gunakan efek frosted glass halus (sudut `18px`, bingkai specular putih ganda, `backdrop-filter: blur(18px)`, pantulan cahaya sage tipis) **langsung di atas kanvas normal `#FAF8F3`** — jangan membungkus area kartu dengan wadah latar gradien berwarna.
* **Tombol CTA Neumorphism (`.loka-neu-btn` di `src/index.css`):** gunakan bentuk persegi panjang membulat (`rounded-[10px]`, `h-[40px] px-4`) dengan ikon kiri + label + panah kanan; hindari bentuk `rounded-full` terlalu bulat untuk CTA header.
* **Tombol Simpan (`.loka-glass-btn-green` di `src/index.css`):** gunakan gaya **Deep Forest Satin** (`#1F6B5A → #165143`, teks putih) secara konsisten untuk seluruh tombol simpan/konfirmasi perubahan di Admin, Dosen, dan Mahasiswa.
* **Ghost Card Pasangan:** samakan tinggi dengan kartu asli (`items-stretch` + `h-full` saat tidak ada panel inline terbuka, otomatis `items-start` saat panel inline kartu lain terbuka) dan gunakan border SVG `strokeWidth="1.4"` `strokeDasharray="6 4"` warna `#BDB3A1` (hover `#15333A`).
* **Modal Backdrop & Input (`.loka-modal-backdrop` & `.loka-field` di `src/index.css`):** seluruh modal wajib memakai `.loka-modal-backdrop` (*Warm Neutral Dim* `rgba(28, 25, 23, 0.28)` + `blur(4px)` tanpa tint hijau/teal) dan bayangan netral `shadow-[0_20px_50px_rgba(28,25,23,0.18)]`; field `<input>`, `<textarea>`, dan `<select>` di dalam modal memakai `.loka-field` agar serasi dengan `SegmentedControl` & `SearchInput`.

## 5. Ikon Navigasi
* Ikon sidebar (`AnimatedNavIcon`) menggunakan stroke monokrom `#15333A` bersih dengan animasi tekan ringan (`scale(0.92)`); jangan menambahkan lapisan fill duotone oranye yang membocorkan warna saat perpindahan menu.

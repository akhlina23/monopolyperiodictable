import React, { useEffect, useState } from 'react';
import { BookOpen, Compass, Cpu, FlaskConical, Sigma, Sparkles } from 'lucide-react';
import type { PhysicsModuleId } from '../../types/hub';
import { AerodynamicsTheorySection } from './AerodynamicsTheorySection';
import { OpticsTheorySection } from './OpticsTheorySection';
import { GravityTheorySection } from './GravityTheorySection';
import { WaveTheorySection } from './WaveTheorySection';
import { EarthquakeTheorySection } from './EarthquakeTheorySection';
import type { EarthquakeTheorySyncPayload } from './EarthquakeLabView';
import type { WarpSimParams } from './warpCosmologyPhysics';

interface ScientistProfile {
  name: string;
  years: string;
  role: string;
  initials: string;
  accentHex: string;
  wikipediaSlug: string;
}

interface FormulaCard {
  name: string;
  formula: string;
  variables: string;
}

interface ModuleTheoryData {
  title: string;
  subtitle: string;
  accentHex: string;
  historyText: string;
  scientists: ScientistProfile[];
  howItWorks: string[];
  formulas: FormulaCard[];
  applications: Array<{ title: string; detail: string }>;
  visualTitle: string;
  visualCaption: string;
}

export const THEORY_DATA: Record<PhysicsModuleId, ModuleTheoryData> = {
  'wind-tunnel': {
    title: 'Teori Aerodinamika & Dinamika Fluida (CFD)',
    subtitle: 'Prinsip Bernoulli, Lapisan Batas, Ground Effect & Bilangan Reynolds',
    accentHex: '#38BDF8',
    historyText:
      'Fondasi aerodinamika modern dimulai oleh Daniel Bernoulli (1738) dalam karya Hydrodynamica yang menghubungkan kecepatan aliran fluida dengan penurunan tekanan statis. Pada 1883, Osborne Reynolds merumuskan rasio gaya inersia terhadap viskositas (Bilangan Reynolds) yang membedakan aliran laminar halus dari turbulensi pusaran.',
    scientists: [
      {
        name: 'Daniel Bernoulli',
        years: '1700–1782',
        role: 'Prinsip Konservasi Energi Fluida',
        initials: 'DB',
        accentHex: '#38BDF8',
        wikipediaSlug: 'Daniel_Bernoulli',
      },
      {
        name: 'Osborne Reynolds',
        years: '1842–1912',
        role: 'Bilangan Reynolds & Aliran Turbulen',
        initials: 'OR',
        accentHex: '#22D3EE',
        wikipediaSlug: 'Osborne_Reynolds',
      },
    ],
    howItWorks: [
      'Ketika udara mengalir melewati permukaan melengkung (sayap atau atap mobil), garis arus (streamline) menyempit sehingga kecepatan udara meningkat dan tekanan statis turun (Efek Bernoulli).',
      'Perbedaan tekanan antara sisi atas dan bawah menghasilkan Gaya Angkat (Lift) pada pesawat atau Gaya Tekan Bawah (Downforce) pada mobil balap F1 melalui terowongan Venturi kolong mobil (Ground Effect).',
      'Di bagian belakang benda tumpul, lapisan batas terlepas (flow separation) membentuk pusaran bertekanan rendah (wake / Kármán vortex street) yang menjadi sumber utama gaya hambat tekanan (Pressure Drag).',
      'Kenaikan suhu udara menurunkan massa jenis ρ = P/(R·T), sehingga pada udara panas gaya hambat maupun downforce berkurang meski kecepatan angin tetap sama.',
    ],
    formulas: [
      {
        name: 'Persamaan Bernoulli',
        formula: 'P + ½ρv² + ρgh = konstan',
        variables: 'P: tekanan statis (Pa), ρ: densitas udara (kg/m³), v: kecepatan aliran (m/s)',
      },
      {
        name: 'Gaya Hambat (Drag)',
        formula: 'F_D = ½ · ρ · v² · C_d · A',
        variables: 'C_d: koefisien drag bentuk benda, A: luas penampang frontal (m²)',
      },
      {
        name: 'Bilangan Reynolds',
        formula: 'Re = (ρ · v · L) / μ',
        variables: 'L: panjang karakteristik (m), μ: viskositas dinamik fluida (Pa·s)',
      },
    ],
    applications: [
      {
        title: 'Desain Sayap Pesawat & Winglet',
        detail: 'Memaksimalkan rasio Lift-to-Drag serta meredam pusaran ujung sayap (wingtip vortices) untuk efisiensi bahan bakar.',
      },
      {
        title: 'Ground Effect Mobil Formula 1',
        detail: 'Saluran Venturi dan diffuser belakang menciptakan hisapan bawah lantai hingga >2G cengkeraman tikungan.',
      },
      {
        title: 'Kendaraan Listrik (EV) Jarak Jauh',
        detail: 'Menurunkan C_d dari 0.35 ke 0.20 mampu menghemat >25% energi baterai pada kecepatan tol.',
      },
      {
        title: 'Arsitektur Pencakar Langit & Jembatan',
        detail: 'Uji terowongan angin mencegah resonansi pusaran Kármán yang dapat menggoyangkan menara tinggi.',
      },
    ],
    visualTitle: 'Referensi CFD Kredibel, Diagram Interaktif & Kalkulator Aerodinamika',
    visualCaption: 'NASA Glenn · Veritasium · Ruangguru · OpenFOAM/ANSYS CFD — lengkap dengan substitusi rumus langkah-demi-langkah.',
  },
  optics: {
    title: 'Teori Optika Geometris, Pembiasan & Dispersi Cahaya',
    subtitle: 'Hukum Snellius, Pemantulan Sempurna (TIR), Prisma Pelangi & Lensa/Cermin',
    accentHex: '#38BDF8',
    historyText:
      'Willebrord Snellius (1621) menemukan hubungan sinus sudut datang dan sudut bias cahaya saat melintasi dua medium berbeda indeks bias. Pada 1666, Isaac Newton membuktikan melalui eksperimen prisma kaca bahwa cahaya putih bukanlah warna murni, melainkan spektrum pelangi dari 400 nm (ungu) hingga 700 nm (merah).',
    scientists: [
      {
        name: 'Isaac Newton',
        years: '1643–1727',
        role: 'Dispersi Spektrum Prisma & Opticks',
        initials: 'IN',
        accentHex: '#38BDF8',
        wikipediaSlug: 'Isaac_Newton',
      },
      {
        name: 'Willebrord Snellius',
        years: '1580–1626',
        role: 'Hukum Pembiasan Cahaya (Snell)',
        initials: 'WS',
        accentHex: '#818CF8',
        wikipediaSlug: 'Willebrord_Snellius',
      },
    ],
    howItWorks: [
      'Cahaya melambat saat memasuki medium lebih rapat optik (n₂ > n₁), sehingga berkas sinar membelok mendekati garis normal sesuai Hukum Snellius.',
      'Jika cahaya bergerak dari medium rapat ke renggang (n₁ > n₂) melebihi sudut kritis θ_c, seluruh berkas terpantul sempurna di dalam medium (Total Internal Reflection).',
      'Indeks bias kaca sedikit lebih tinggi untuk gelombang pendek (ungu) dibanding merah (Persamaan Cauchy), memisahkan cahaya putih menjadi pelangi di dalam prisma.',
      'Lensa cembung (konvergen) mengumpulkan sinar sejajar ke titik fokus positif (+f), sedangkan lensa cekung (divergen) menyebarkannya seolah berasal dari fokus maya (−f).',
    ],
    formulas: [
      {
        name: 'Hukum Pembiasan Snellius',
        formula: 'n₁ · sin(θ₁) = n₂ · sin(θ₂)',
        variables: 'n₁, n₂: indeks bias medium, θ₁: sudut datang, θ₂: sudut bias',
      },
      {
        name: 'Sudut Kritis (TIR)',
        formula: 'sin(θ_c) = n₂ / n₁  (n₁ > n₂)',
        variables: 'θ_c: batas sudut agar terjadi Pemantulan Internal Sempurna',
      },
      {
        name: 'Persamaan Lensa & Cermin',
        formula: '1/f = 1/s + 1/s′   |   M = |s′ / s|',
        variables: 'f: jarak fokus (cm), s: jarak benda, s′: jarak bayangan, M: perbesaran',
      },
    ],
    applications: [
      {
        title: 'Kabel Serat Optik Internet Global',
        detail: 'Mengirimkan data terabit per detik melintasi samudra memanfaatkan Total Internal Reflection tanpa kehilangan sinyal.',
      },
      {
        title: 'Teleskop Antariksa & Mikroskop',
        detail: 'Kombinasi cermin cekung dan lensa akromatik mengumpulkan cahaya galaksi jauh serta memperbesar sel mikroskopis.',
      },
      {
        title: 'Kacamata Koreksi & Bedah Laser LASIK',
        detail: 'Lensa cekung mengoreksi rabun jauh (miopi), lensa cembung mengoreksi rabun dekat (hipermetropi).',
      },
      {
        title: 'Spektrometer Astronomi',
        detail: 'Dispersi prisma & kisi difraksi mengidentifikasi komposisi unsur kimia bintang dari spektrum cahayanya.',
      },
    ],
    visualTitle: 'Diagram Sinar Istimewa Interaktif, Alat Optik, Cacat Mata & Kalkulator Optik',
    visualCaption: 'Referensi Kurikulum Optika Geometris (Ruangguru): Dalil Esbach, 4 Elemen Optik Interaktif, Lup/Mikroskop/Teropong & Kalkulator Lensa/Kacamata.',
  },
  gravity: {
    title: 'Teori Gravitasi, Relativitas Umum Modern & Riset Space Warp Drive',
    subtitle: 'Dilatasi Waktu Gravitasi (Veritasium 2025–2026), Jam Atom NIST 10⁻¹⁸, Lubang Hitam & Metrik Warp 1994–2025',
    accentHex: '#F59E0B',
    historyText:
      'Isaac Newton (1687) menyatukan gerak jatuh dan orbit planet melalui Hukum Gravitasi Universal, lalu Albert Einstein (1915) merevolusinya lewat Relativitas Umum: penyebab dominan gravitasi sehari-hari bukan sekadar "lekukan trampolin", melainkan Dilatasi Waktu Gravitasi—waktu berdetak lebih lambat di dekat massa. Hari ini, Jam Atom Optik Ytterbium NIST (akurasi 10⁻¹⁸) dan riset Warp Drive fisik (1994–2025) terus menguji batas teori Einstein.',
    scientists: [
      {
        name: 'Albert Einstein',
        years: '1879–1955',
        role: 'Teori Relativitas Umum & Ruang-Waktu',
        initials: 'AE',
        accentHex: '#F59E0B',
        wikipediaSlug: 'Albert_Einstein',
      },
      {
        name: 'Johannes Kepler',
        years: '1571–1630',
        role: '3 Hukum Gerak Orbit Planet',
        initials: 'JK',
        accentHex: '#FBBF24',
        wikipediaSlug: 'Johannes_Kepler',
      },
    ],
    howItWorks: [
      'Penyebab utama gravitasi sehari-hari adalah Dilatasi Waktu Gravitasi (waktu berjalan lebih lambat semakin dekat ke Bumi), sehingga garis dunia (geodesik) benda secara alami membelok ke bawah—bukan sekadar analogi bola di atas trampolin 2D.',
      'Eksperimen Jam Atom Optik Ytterbium NIST (akurasi 10⁻¹⁸) dengan Optical Frequency Comb (Nobel 2005: Theodor Hänsch & John Hall) membandingkan Boulder vs. Gunung Blue Sky (~4.326 m) untuk menguji pertemuan Relativitas Umum dan superposisi kuantum.',
      'Jika kecepatan orbital v ≥ v_esc, benda terlepas ke ruang antarbintang; pada Lubang Hitam, massa terkonsentrasi di bawah Radius Schwarzschild (R_s) sehingga dτ/dt → 0 di Cakrawala Peristiwa dan evolusi bintang ditentukan massa awalnya (<8, 8–20, >20 M☉).',
      'Riset Space Warp Drive berevolusi dari Metrik Alcubierre (1994, FTL butuh energi negatif) menuju solusi sub-luminal berenergi positif oleh Bobrick–Martire (2021) & Fuchs et al. (2024) hingga desain diskrit Harold "Sonny" White (2025)—namun FTL tetap butuh energi negatif dan terikat kekekalan momentum.',
    ],
    formulas: [
      {
        name: 'Gravitasi Universal & Escape Velocity',
        formula: 'F = G·(M·m)/r²  |  v_esc = √(2GM/r)',
        variables: 'G = 6.674×10⁻¹¹ N·m²/kg², M, m: massa (kg), r: jarak pusat (m)',
      },
      {
        name: 'Dilatasi Waktu Gravitasi (Medan Lemah & Schwarzschild)',
        formula: 'Δf/f ≈ g·Δh/c²  |  dτ/dt = √(1 − R_s/r)',
        variables: 'Δh: selisih ketinggian (m), c: 3×10⁸ m/s, dτ/dt: laju jam lokal terhadap pengamat jauh',
      },
      {
        name: 'Radius Schwarzschild (Lubang Hitam)',
        formula: 'R_s = 2GM / c²',
        variables: 'Batas Cakrawala Peristiwa (Event Horizon) tempat bahkan cahaya tidak dapat lolos',
      },
    ],
    applications: [
      {
        title: 'Jam Atom Optik NIST & Geodesi Relativistik',
        detail: 'Akurasi 10⁻¹⁸ dengan Optical Frequency Comb mampu mendeteksi beda ketinggian sentimeter serta menguji gravitasi pada superposisi kuantum.',
      },
      {
        title: 'Koreksi Relativistik Satelit GPS',
        detail: 'Jam di orbit GPS berdetak ~38,6 mikrodetik/hari lebih cepat (+45,8 μs GR − 7,2 μs SR); tanpa koreksi Einstein, navigasi meleset ~11 km/hari.',
      },
      {
        title: 'Deteksi Gelombang Gravitasi (LIGO) & EHT',
        detail: 'Interferometer laser menangkap riak ruang-waktu tabrakan lubang hitam dan EHT memotret cincin foton M87* serta Sgr A*.',
      },
      {
        title: 'Riset Metrik Warp Drive Modern (1994–2025)',
        detail: 'Studi Applied Physics (Bobrick–Martire, Fuchs et al.) memetakan syarat energi positif sub-luminal sambil menjaga ketelitian hukum kekekalan momentum.',
      },
    ],
    visualTitle: 'Relativitas Modern, Derivasi Alcubierre Interaktif, Riset Warp 1994–2025, Hakikat Ruang & 18 Referensi',
    visualCaption: 'Dilatasi Waktu & Jam Atom NIST · Plot f(r_s) & θ(x) Sinkron 3D · Energi Log-Scale · Apa Itu Ruang? · 6 Video & 12 Jurnal Ilmiah.',
  },
  waves: {
    title: 'Teori Gelombang, Akustik, Hidrodinamika Laut & Rogue Wave',
    subtitle: 'Interferensi Young, Efek Doppler, Soliton, Tsunami Shoaling, Crossing Seas (Draupner 1995) & Distribusi Rayleigh',
    accentHex: '#2DD4BF',
    historyText:
      'Thomas Young (1801) membuktikan interferensi celah ganda, Christian Doppler (1842) merumuskan pergeseran frekuensi gelombang, dan John Scott Russell (1834) menemukan Soliton. Di laut lepas, laporan gelombang monster ~33 m oleh Jules Dumont d’Urville (1829) sempat ditolak François Arago hingga dibuktikan sensor laser Anjungan Draupner (1 Jan 1995: 25,6 m) dan radar satelit ESA MaxWave (2000).',
    scientists: [
      {
        name: 'Christian Doppler',
        years: '1803–1853',
        role: 'Efek Pergeseran Frekuensi Doppler',
        initials: 'CD',
        accentHex: '#2DD4BF',
        wikipediaSlug: 'Christian_Doppler',
      },
      {
        name: 'Thomas Young',
        years: '1773–1829',
        role: 'Eksperimen Interferensi Celah Ganda',
        initials: 'TY',
        accentHex: '#38BDF8',
        wikipediaSlug: 'Thomas_Young_(scientist)',
      },
      {
        name: 'John Scott Russell',
        years: '1808–1882',
        role: 'Penemu Gelombang Soliter (Soliton 1834)',
        initials: 'JR',
        accentHex: '#F59E0B',
        wikipediaSlug: 'John_Scott_Russell',
      },
      {
        name: "Jules Dumont d'Urville",
        years: '1790–1842',
        role: 'Pelapor Rogue Wave Astrolabe (1829)',
        initials: 'JD',
        accentHex: '#FB7185',
        wikipediaSlug: 'Jules_Dumont_d%27Urville',
      },
    ],
    howItWorks: [
      'Prinsip Superposisi & Interferensi: puncak bertemu puncak menghasilkan amplitudo konstruktif (2×), sedangkan beda lintasan (n+½)λ saling meniadakan membentuk garis nodal dan simpul gelombang berdiri.',
      'Efek Doppler & Kerucut Mach: gerak sumber mendekati pengamat memampatkan muka gelombang (f′ naik), dan pada kecepatan supersonik (Mach > 1) membentuk kerucut gelombang kejut sin(α) = 1/M.',
      'Dispersi Airy & Tsunami Shoaling: di laut dalam gelombang panjang melaju lebih cepat (ω² = gk) memicu Fokus Dispersif; pada Tsunami, saat memasuki pantai dangkal kecepatan turun c = √(gd) dan tinggi melonjak via Hukum Green (H ∝ d⁻¹/⁴).',
      'Rogue Wave (H_max ≥ 2·H_s): ketidakstabilan non-linear Benjamin–Feir ("mencuri" energi tetangga) serta Crossing Seas (±45° ala Draupner 1995) melampaui batas pecah gelombang satu arah hingga 25–35 m (atau terbalik menjadi Rogue Hole).',
    ],
    formulas: [
      {
        name: 'Efek Doppler & Sudut Kerucut Mach',
        formula: 'f′ = f₀ · (v ± v_p)/(v ∓ v_s)  |  sin(α) = 1/M',
        variables: 'v: cepat rambat gelombang, v_s: laju sumber, M = v_s/v (Angka Mach)',
      },
      {
        name: 'Dispersi Airy & Shoaling (Hukum Green)',
        formula: 'ω² = g·k·tanh(k·d)  |  H/H₀ = (d₀/d)^(1/4)',
        variables: 'k = 2π/λ: bilangan gelombang, d: kedalaman laut (m), g = 9,81 m/s²',
      },
      {
        name: 'Densitas Energi Gelombang & Batas Rogue Wave',
        formula: 'E = ⅛·ρ·g·H²  |  Rogue Wave: H_max / H_s ≥ 2,0',
        variables: 'ρ ≈ 1025 kg/m³ (air laut), H_s: tinggi signifikan rata-rata ⅓ ombak tertinggi',
      },
    ],
    applications: [
      {
        title: 'Desain Anjungan Lepas Pantai & Kapal Samudra',
        detail: 'Standar rekayasa dek rig minyak (pasca-Draupner 1995) memperhitungkan beban hantaman kuadratik E ∝ H² dari Crossing Seas.',
      },
      {
        title: 'Sistem Peringatan Dini Tsunami (Pelampung DART)',
        detail: 'Sensor tekanan dasar laut mendeteksi lonjakan 1 m super-panjang di laut dalam sebelum shoaling 20–30 m tiba di pantai.',
      },
      {
        title: 'Radar Doppler Cuaca, USG Medis & ANC',
        detail: 'Pergeseran frekuensi mengukur aliran darah dan badai; interferensi destruktif meredam kebisingan headphone ANC.',
      },
      {
        title: 'Serat Optik Soliton & Pemetaan Satelit SAR',
        detail: 'Pulsa Soliton mengirim data lintas samudra tanpa dispersi; radar satelit memantau kondisi gelombang ekstrem global.',
      },
    ],
    visualTitle: 'Sejarah Rogue Wave, Distribusi Rayleigh Interaktif, Tsunami vs Rogue Wave & Kalkulator Gelombang',
    visualCaption: 'Draupner 1995 · ESA MaxWave · Grafik Rayleigh (H > 2·H_s) · Kalkulator Langkah-demi-Langkah · 5 Referensi Kredibel.',
  },
  electromagnetism: {
    title: 'Teori Elektromagnetisme, Gaya Lorentz & Induksi Faraday',
    subtitle: 'Kaidah Tangan Kanan, Gerak Siklotron, Solenoida & Hukum Faraday-Lenz',
    accentHex: '#A855F7',
    historyText:
      'Michael Faraday (1831) menemukan bahwa perubahan fluks medan magnet menembus kumparan kawat menghasilkan gaya gerak listrik (GGL induksi)—penemuan yang melahirkan seluruh generator listrik dunia. Hendrik Lorentz (1895) kemudian merumuskan persamaan gaya total pada muatan listrik yang bergerak dalam medan listrik dan magnet.',
    scientists: [
      {
        name: 'Michael Faraday',
        years: '1791–1867',
        role: 'Hukum Induksi Elektromagnetik',
        initials: 'MF',
        accentHex: '#A855F7',
        wikipediaSlug: 'Michael_Faraday',
      },
      {
        name: 'Hendrik Lorentz',
        years: '1853–1928',
        role: 'Persamaan Gaya Lorentz & Nobel 1902',
        initials: 'HL',
        accentHex: '#C084FC',
        wikipediaSlug: 'Hendrik_Lorentz',
      },
    ],
    howItWorks: [
      'Muatan q bergerak dengan kecepatan v dalam medan magnet B mengalami Gaya Lorentz F = q(v × B) yang selalu tegak lurus terhadap v dan B, sehingga membelokkan partikel ke lintasan melingkar atau heliks.',
      'Jari-jari Larmor r = mv/(|q|B) bergantung pada rasio massa-terhadap-muatan (m/q): elektron berputar ketat berlawanan arah dengan proton dan partikel alfa.',
      'Arus listrik I yang mengalir pada kumparan solenoida menghasilkan medan magnet homogen di bagian inti sebesar B = μ₀·(N/L)·I.',
      'Menggerakkan magnet batang masuk-keluar kumparan mengubah fluks magnetik Φ_B terhadap waktu; semakin cepat magnet digerakkan, semakin besar GGL ε = −N·(dΦ_B/dt) dan semakin terang lampu menyala.',
    ],
    formulas: [
      {
        name: 'Gaya Lorentz Total',
        formula: 'F = q · (E + v × B)',
        variables: 'q: muatan (C), E: medan listrik (V/m), v: kecepatan (m/s), B: medan magnet (T)',
      },
      {
        name: 'Radius Larmor (Siklotron)',
        formula: 'r = (m · v⊥) / (|q| · B)',
        variables: 'm: massa partikel (kg), v⊥: komponen kecepatan tegak lurus B',
      },
      {
        name: 'Hukum Induksi Faraday',
        formula: 'ε = −N · (dΦ_B / dt)',
        variables: 'ε: GGL induksi (Volt), N: jumlah lilitan kumparan, Φ_B: fluks magnet (Wb)',
      },
    ],
    applications: [
      {
        title: 'Pembangkit Listrik & Generator Turbin',
        detail: 'Hampir seluruh listrik rumah tangga (PLTA, PLTB, PLTU) dibangkitkan lewat putaran rotor magnet di dalam kumparan stator via Hukum Faraday.',
      },
      {
        title: 'Pemindai Medis MRI & Akselerator CERN',
        detail: 'Solenoida superkonduktor menghasilkan medan 1.5–9 Tesla untuk pencitraan jaringan lunak tubuh dan mengarahkan berkas proton di LHC.',
      },
      {
        title: 'Spektrometer Massa Forensik & Kimia',
        detail: 'Memisahkan isotop dan molekul berdasarkan perbedaan jari-jari belokan Larmor r ∝ m/q.',
      },
      {
        title: 'Pengisian Nirkabel & Kompor Induksi',
        detail: 'Medan magnet bolak-balik menginduksi arus listrik langsung pada kumparan penerima ponsel atau dasar panci logam.',
      },
    ],
    visualTitle: 'Diagram Kaidah Tangan Kanan (Right-Hand Rule) Gaya Lorentz',
    visualCaption: 'Arah ibu jari = v (kecepatan), jari telunjuk = B (medan magnet), jari tengah = F_L (untuk muatan +q; balik arah untuk elektron −e).',
  },
  mechanics: {
    title: 'Teori Mekanika Klasik, Gerak Balistik & Teori Chaos',
    subtitle: 'Kinematika Proyektil Lintas Gravitasi & Sensitivitas Kondisi Awal (Butterfly Effect)',
    accentHex: '#EC4899',
    historyText:
      'Galileo Galilei (1638) mematahkan fisika Aristotelian dengan membuktikan bahwa gerak proyektil adalah gabungan independen antara gerak lurus beraturan horizontal dan jatuh bebas vertikal berbentuk parabola. Tiga abad kemudian, Edward Lorenz (1963) menemukan Teori Chaos: sistem deterministik non-linear seperti pendulum ganda dapat menyimpang drastis akibat selisih kondisi awal 0,01°.',
    scientists: [
      {
        name: 'Galileo Galilei',
        years: '1564–1642',
        role: 'Kinematika Gerak Parabola & Inersia',
        initials: 'GG',
        accentHex: '#EC4899',
        wikipediaSlug: 'Galileo_Galilei',
      },
      {
        name: 'Edward Lorenz',
        years: '1917–2008',
        role: 'Teori Chaos & Efek Kupu-Kupu',
        initials: 'EL',
        accentHex: '#F472B6',
        wikipediaSlug: 'Edward_Norton_Lorenz',
      },
    ],
    howItWorks: [
      'Tanpa hambatan udara, komponen kecepatan horizontal v_x = v₀ cos(θ) konstan sementara v_y berkurang akibat gravitasi planet (−g), membentuk parabola simetris dengan jangkauan maksimum pada θ = 45°.',
      'Di Bulan (g = 1.62 m/s²), proyektil yang sama terbang 6× lebih jauh dibanding di Bumi, sedangkan di Jupiter (g = 24.79 m/s²) proyektil langsung jatuh tajam.',
      'Hambatan udara kuadratik (F_drag ∝ v²) memotong jangkauan secara asimetris dan menggeser sudut optimal sedikit di bawah 45°.',
      'Pada Pendulum Ganda, kopel torsi non-linear antara lengan atas dan bawah membuat selisih sudut awal sekecil 0.1° tumbuh secara eksponensial (Eksponen Lyapunov positif).',
    ],
    formulas: [
      {
        name: 'Jangkauan Balistik (Vakum)',
        formula: 'R = (v₀² · sin(2θ)) / g',
        variables: 'v₀: kecepatan awal (m/s), θ: sudut elevasi, g: percepatan gravitasi (m/s²)',
      },
      {
        name: 'Ketinggian Maksimum',
        formula: 'H_max = (v₀² · sin²(θ)) / (2g)',
        variables: 'Tercapai saat kecepatan vertikal v_y = 0 di puncak lintasan',
      },
      {
        name: 'Divergensi Chaos (Lyapunov)',
        formula: '|δθ(t)| ≈ |δθ₀| · e^(λ·t)',
        variables: 'δθ₀: selisih sudut awal, λ > 0: eksponen Lyapunov penanda sistem kacau',
      },
    ],
    applications: [
      {
        title: 'Peluncuran Roket & Pendaratan Mars',
        detail: 'Insinyur kedirgantaraan menghitung lintasan balistik + hambatan atmosfer tipis Mars untuk akurasi pendaratan rover.',
      },
      {
        title: 'Prakiraan Cuaca & Pemodelan Iklim',
        detail: 'Karena atmosfer bersifat chaotik (penemuan Lorenz), meteorologi menggunakan ensemble forecasting multi-skenario.',
      },
      {
        title: 'Robotika Lengan Multi-Sendi',
        detail: 'Persamaan Lagrangian pendulum ganda menjadi dasar kendali dinamika lengan robot industri dan kaki robot humanoid.',
      },
      {
        title: 'Analisis Olahraga & Balistik Presisi',
        detail: 'Optimalisasi sudut lemparan lembing, tembakan bola basket, dan lintasan peluru dengan koreksi drag udara.',
      },
    ],
    visualTitle: 'Grafik Sudut Tembak (θ) vs Jarak Tempuh (R) & Pasangan Sudut Komplemen',
    visualCaption: 'Sudut 45° mencapai jarak terjauh di ruang vakum; sudut komplemen (30° & 60°, 15° & 75°) jatuh di titik R yang sama.',
  },
  thermodynamics: {
    title: 'Teori Termodinamika, Teori Kinetik Gas & Distribusi Maxwell-Boltzmann',
    subtitle: 'Hukum Gas Ideal (PV = nRT), Hukum I Termodinamika & 4 Proses P–V',
    accentHex: '#FB923C',
    historyText:
      'James Clerk Maxwell (1860) dan Ludwig Boltzmann (1871) menjembatani dunia mikroskopis tumbukan atom dengan besaran makroskopis tekanan dan suhu. Suhu absolut (Kelvin) ternyata bukan sekadar angka termometer, melainkan ukuran langsung rata-rata energi kinetik translasi jutaan molekul gas yang bergerak acak.',
    scientists: [
      {
        name: 'James Clerk Maxwell',
        years: '1831–1879',
        role: 'Distribusi Kecepatan Molekul Gas',
        initials: 'JM',
        accentHex: '#FB923C',
        wikipediaSlug: 'James_Clerk_Maxwell',
      },
      {
        name: 'Ludwig Boltzmann',
        years: '1844–1906',
        role: 'Mekanika Statistik & Entropi S = k ln W',
        initials: 'LB',
        accentHex: '#F59E0B',
        wikipediaSlug: 'Ludwig_Boltzmann',
      },
    ],
    howItWorks: [
      'Tekanan gas P di dalam silinder piston muncul dari jutaan tumbukan elastis molekul gas terhadap dinding wadah tiap detik.',
      'Memperkecil volume piston (kompresi) membuat frekuensi tumbukan dinding melonjak, sehingga tekanan naik berbanding terbalik dengan volume (Hukum Boyle: P ∝ 1/V).',
      'Menaikkan suhu T mempercepat laju akar rata-rata kuadrat molekul v_rms = √(3RT/M), melebarkan kurva distribusi Maxwell-Boltzmann ke arah kecepatan tinggi.',
      'Berdasarkan Hukum I Termodinamika (ΔU = Q − W), kalor yang masuk dapat menaikkan energi dalam (suhu) dan/atau melakukan kerja mekanik mendorong piston (W = ∫P dV).',
    ],
    formulas: [
      {
        name: 'Persamaan Gas Ideal',
        formula: 'P · V = n · R · T',
        variables: 'P: tekanan (Pa), V: volume (m³), n: jumlah mol, R = 8.314 J/(mol·K), T: suhu (K)',
      },
      {
        name: 'Kecepatan Molekul (v_rms)',
        formula: 'v_rms = √(3 · R · T / M)',
        variables: 'M: massa molar gas (kg/mol); gas ringan seperti Helium bergerak jauh lebih cepat dari Argon',
      },
      {
        name: 'Hukum I Termodinamika',
        formula: 'ΔU = Q − W   (W = ∫ P dV)',
        variables: 'ΔU: perubahan energi dalam, Q: kalor masuk, W: usaha ekspansi gas (luas bawah kurva P–V)',
      },
    ],
    applications: [
      {
        title: 'Mesin Pembakaran Dalam & Turbin Gas',
        detail: 'Siklus Otto dan Diesel memanfaatkan kompresi adiabatik dan ekspansi isobarik gas panas untuk menggerakkan piston kendaraan.',
      },
      {
        title: 'Pendingin AC & Kulkas (Siklus Kompresi Uap)',
        detail: 'Memanfaatkan penurunan suhu gas saat ekspansi cepat untuk memindahkan kalor keluar ruangan.',
      },
      {
        title: 'Propulsi Roket Kriogenik',
        detail: 'Gas hasil pembakaran bersuhu ribuan Kelvin dan bermassa molar ringan (H₂O/H₂) menghasilkan v_rms dan daya dorong ekstrem.',
      },
      {
        title: 'Balon Udara Panas & Meteorologi',
        detail: 'Pemanasan udara memperbesar volume (Hukum Charles) dan menurunkan massa jenis sehingga menghasilkan gaya apung Archimedes.',
      },
    ],
    visualTitle: 'Diagram Kurva P–V & Tabel 4 Proses Utama Termodinamika',
    visualCaption: 'Luas daerah di bawah kurva P–V menyatakan besarnya usaha mekanik W yang dilakukan gas.',
  },
  earthquake: {
    title: 'Teori Seismologi, Dinamika Struktur MDOF & Rekayasa Tahan Gempa',
    subtitle: 'Gelombang P/S/Rayleigh/Love, Resonansi Gedung (fn ≈ 10/N), Likuifaksi & Peredam Modern (Chopra · USGS · BMKG)',
    accentHex: '#F59E0B',
    historyText:
      'Seismologi modern berkembang pesat sejak Charles Richter (1935) merumuskan skala magnitudo logaritmik dan Hiroo Kanamori (1977) menyempurnakannya menjadi Magnitudo Momen (Mw) yang akurat hingga gempa megathrust Mw 9+. Dalam teknik sipil, Anil K. Chopra dan para pelopor teknik kegempaan Jepang–AS memodelkan gedung bertingkat sebagai sistem pegas-massa-peredam terkopel (MDOF) untuk merancang Base Isolation, Cross-Bracing, dan Tuned Mass Damper.',
    scientists: [
      {
        name: 'Charles F. Richter',
        years: '1900–1985',
        role: 'Pelopor Skala Magnitudo Logaritmik Gempa',
        initials: 'CR',
        accentHex: '#F59E0B',
        wikipediaSlug: 'Charles_Francis_Richter',
      },
      {
        name: 'Hiroo Kanamori',
        years: '1936–sekarang',
        role: 'Pencipta Skala Magnitudo Momen (Mw)',
        initials: 'HK',
        accentHex: '#38BDF8',
        wikipediaSlug: 'Hiroo_Kanamori',
      },
    ],
    howItWorks: [
      'Saat patahan tektonik bergeser tiba-tiba, energi dilepaskan sebagai Gelombang P (longitudinal cepat tiba lebih dulu), diikuti Gelombang S (geser horizontal merusak setelah jeda t_S − t_P), lalu Gelombang Permukaan Rayleigh/Love yang menggulung bangunan tinggi.',
      'Setiap lantai gedung terkopel lewat persamaan dinamika struktur M·ü + C·u̇ + K·u = −M·ü_g(t). Jika frekuensi gempa menyamai frekuensi alami gedung (fn ≈ 10/N Hz), terjadi Resonansi yang melipatgandakan simpangan antar-lantai (inter-story drift).',
      'Kondisi geologi lokal sangat menentukan: cekungan tanah lunak (seperti Mexico City 1985) memperkuat gelombang periode panjang, sedangkan pasir jenuh air pada Mw ≥ 7.0 mengalami Likuifaksi—kehilangan daya dukung sehingga fondasi amblas dan miring.',
      'Rekayasa tahan gempa modern memutus gaya geser dari tanah (Base Isolation), mengunci rangka lateral (Cross-Bracing), atau memasang bandul puncak anti-fase (Tuned Mass Damper 660 ton ala Taipei 101).',
    ],
    formulas: [
      {
        name: 'Persamaan Dinamika Struktur MDOF (Chopra)',
        formula: 'M·ü + C·u̇ + K·u = −M·ü_g(t)',
        variables: 'M: matriks massa lantai, C: redaman, K: kekakuan kolom, ü_g(t): percepatan tanah',
      },
      {
        name: 'Frekuensi Alami & Rasio Drift Antar-Lantai',
        formula: 'fn ≈ 10 / N (Hz)   |   Drift = |u_i − u_(i−1)| / h',
        variables: 'N: jumlah lantai, h: tinggi antar-lantai (~3.2 m); drift > 2.5% memicu keruntuhan beton',
      },
      {
        name: 'Energi Gempa & Jarak Episentrum (S − P)',
        formula: 'E₂ / E₁ = 31.6^(ΔMw)   |   d ≈ 8.4 · (t_S − t_P) km',
        variables: 'Kenaikan +1.0 Mw = 10× amplitudo & ~31.6× energi; v_P ≈ 6.0 km/s, v_S ≈ 3.5 km/s',
      },
    ],
    applications: [
      {
        title: 'Gedung Pencakar Langit Taipei 101',
        detail: 'Bola baja emas TMD seberat 660 ton tergantung di lantai 87–92 meredam hingga 40% ayunan gempa & topan.',
      },
      {
        title: 'Rumah Sakit & Pusat Data Ber-Base Isolation',
        detail: 'Bantalan karet-timbal menjaga fasilitas vital tetap beroperasi utuh meski diguncang gempa Mw 8+.',
      },
      {
        title: 'Sistem Peringatan Dini Gempa (EEWS)',
        detail: 'Mendeteksi gelombang P cepat lebih dulu untuk mengirim peringatan beberapa detik sebelum gelombang S tiba.',
      },
      {
        title: 'Pemetaan Mikrozonasi & Mitigasi Likuifaksi',
        detail: 'Mencegah pembangunan tanpa tiang pancang dalam di atas endapan pasir jenuh air rawan likuifaksi.',
      },
    ],
    visualTitle: 'Deck Teori Teknik Kegempaan (4 Tab): Gelombang, Spektrum Resonansi, Retrofit & Kalkulator',
    visualCaption: 'USGS · Chopra (Dynamics of Structures) · Practical Engineering · BMKG Indonesia',
  },
};

// ---------------------------------------------------------------------------
// CACHED WIKIPEDIA REST API PORTRAIT FETCHER (Map + localStorage + Dedupe)
// ---------------------------------------------------------------------------
const WIKI_PORTRAIT_STORAGE_KEY = 'chem_physics_wiki_portraits_v1';
const WIKI_PORTRAIT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const memoryPortraitCache = new Map<string, string | null>();
const inflightPortraitRequests = new Map<string, Promise<string | null>>();

interface StoredPortraitEntry {
  url: string | null;
  ts: number;
}

function readStoredPortrait(slug: string): { hit: boolean; url: string | null } {
  if (typeof localStorage === 'undefined') return { hit: false, url: null };
  try {
    const raw = localStorage.getItem(WIKI_PORTRAIT_STORAGE_KEY);
    if (!raw) return { hit: false, url: null };
    const parsed = JSON.parse(raw) as Record<string, StoredPortraitEntry>;
    const entry = parsed[slug];
    if (!entry || typeof entry.ts !== 'number') return { hit: false, url: null };
    if (Date.now() - entry.ts > WIKI_PORTRAIT_TTL_MS) return { hit: false, url: null };
    return { hit: true, url: typeof entry.url === 'string' ? entry.url : null };
  } catch {
    return { hit: false, url: null };
  }
}

function writeStoredPortrait(slug: string, url: string | null): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(WIKI_PORTRAIT_STORAGE_KEY);
    const parsed: Record<string, StoredPortraitEntry> = raw ? JSON.parse(raw) : {};
    parsed[slug] = { url, ts: Date.now() };
    localStorage.setItem(WIKI_PORTRAIT_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore quota / privacy mode storage errors
  }
}

export function clearWikipediaPortraitCache(): void {
  memoryPortraitCache.clear();
  inflightPortraitRequests.clear();
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(WIKI_PORTRAIT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export async function fetchWikipediaPortrait(slug: string): Promise<string | null> {
  if (memoryPortraitCache.has(slug)) {
    return memoryPortraitCache.get(slug) ?? null;
  }

  const stored = readStoredPortrait(slug);
  if (stored.hit && stored.url) {
    memoryPortraitCache.set(slug, stored.url);
    return stored.url;
  }

  const existingPromise = inflightPortraitRequests.get(slug);
  if (existingPromise) return existingPromise;

  const request = (async () => {
    try {
      const endpoint = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`;
      const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
      if (!res.ok) {
        memoryPortraitCache.set(slug, null);
        return null;
      }
      const payload = (await res.json()) as {
        thumbnail?: { source?: string };
        originalimage?: { source?: string };
      };
      const resolvedUrl = payload?.thumbnail?.source || payload?.originalimage?.source || null;
      memoryPortraitCache.set(slug, resolvedUrl);
      if (resolvedUrl) {
        writeStoredPortrait(slug, resolvedUrl);
      }
      return resolvedUrl;
    } catch {
      memoryPortraitCache.set(slug, null);
      return null;
    } finally {
      inflightPortraitRequests.delete(slug);
    }
  })();

  inflightPortraitRequests.set(slug, request);
  return request;
}

// ---------------------------------------------------------------------------
// ZERO-BROKEN-IMAGE SCIENTIST PORTRAIT CARD (Wikipedia API + Monogram Fallback)
// ---------------------------------------------------------------------------
const ScientistPortraitCard: React.FC<{ scientist: ScientistProfile }> = ({ scientist }) => {
  const [portraitUrl, setPortraitUrl] = useState<string | null>(
    () => memoryPortraitCache.get(scientist.wikipediaSlug) ?? null
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setImgFailed(false);

    const cached = memoryPortraitCache.get(scientist.wikipediaSlug);
    if (cached !== undefined) {
      setPortraitUrl(cached);
      return;
    }

    setPortraitUrl(null);
    fetchWikipediaPortrait(scientist.wikipediaSlug).then((url) => {
      if (!cancelled) {
        setPortraitUrl(url);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [scientist.wikipediaSlug]);

  return (
    <div className="flex items-center gap-3 rounded-xl bg-slate-900/75 border border-white/10 p-2.5">
      <div
        className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-white/15 shadow-md flex items-center justify-center bg-slate-950"
        style={{ borderColor: `${scientist.accentHex}55` }}
      >
        {portraitUrl && !imgFailed ? (
          <img
            src={portraitUrl}
            alt={scientist.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-14 h-14 object-cover object-top"
          />
        ) : (
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-label={scientist.name}>
            <defs>
              <linearGradient id={`grad-${scientist.initials}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={scientist.accentHex} stopOpacity="0.35" />
                <stop offset="100%" stopColor="#0F172A" stopOpacity="0.95" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" fill={`url(#grad-${scientist.initials})`} />
            <circle cx="32" cy="24" r="11" fill={scientist.accentHex} fillOpacity="0.28" />
            <path
              d="M14 58 C16 44, 48 44, 50 58"
              fill={scientist.accentHex}
              fillOpacity="0.25"
            />
            <text
              x="32"
              y="39"
              textAnchor="middle"
              fill="#F8FAFC"
              fontSize="18"
              fontWeight="700"
              fontFamily="ui-monospace, monospace"
            >
              {scientist.initials}
            </text>
          </svg>
        )}
      </div>
      <div className="min-w-0">
        <div className="font-display text-xs font-bold text-[#F4F1EA] truncate">{scientist.name}</div>
        <div className="text-[10.5px] font-mono" style={{ color: scientist.accentHex }}>
          {scientist.years}
        </div>
        <div className="text-[11px] text-[#94A3B8] leading-snug mt-0.5">{scientist.role}</div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// BESPOKE INTERACTIVE VISUAL REFERENCE DIAGRAMS / TABLES
// ---------------------------------------------------------------------------



const WavesVisualRef: React.FC = () => {
  const regimes = [
    { label: 'Subsonik', range: 'M < 0.8', color: '#38BDF8', desc: 'Pesawat komersial · gelombang mendahului sumber' },
    { label: 'Transonik', range: '0.8 – 1.2', color: '#2DD4BF', desc: 'Gelombang kejut lokal mulai terbentuk (M = 1.0)' },
    { label: 'Supersonik', range: '1.2 – 5.0', color: '#F59E0B', desc: 'Jet tempur & Concorde · kerucut Sonic Boom jelas' },
    { label: 'Hipersonik', range: 'M > 5.0', color: '#FB7185', desc: 'Kapsul re-entry & roket · pemanasan plasma ekstrem' },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
      {regimes.map((r) => (
        <div
          key={r.label}
          className="rounded-xl bg-slate-950/75 border p-3 space-y-1"
          style={{ borderColor: `${r.color}55` }}
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-bold text-[#F4F1EA]">{r.label}</span>
            <span className="font-mono text-[11px] font-bold" style={{ color: r.color }}>
              {r.range}
            </span>
          </div>
          <p className="text-[11px] text-[#94A3B8] leading-snug">{r.desc}</p>
        </div>
      ))}
    </div>
  );
};

const ElectromagnetismVisualRef: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
    <div className="md:col-span-6 rounded-xl bg-slate-950/80 border border-white/10 p-3">
      <svg viewBox="0 0 340 165" className="w-full h-auto">
        {/* Origin */}
        <circle cx="115" cy="112" r="5" fill="#F8FAFC" />
        {/* v axis (right-up) */}
        <line x1="115" y1="112" x2="250" y2="112" stroke="#38BDF8" strokeWidth="3.2" />
        <polygon points="260,112 246,105 246,119" fill="#38BDF8" />
        <text x="266" y="116" fill="#38BDF8" fontSize="13" fontWeight="700" fontFamily="monospace">v</text>
        <text x="182" y="130" textAnchor="middle" fill="#7DD3FC" fontSize="10">Ibu Jari (Kecepatan)</text>

        {/* B axis (into plane diagonal) */}
        <line x1="115" y1="112" x2="188" y2="62" stroke="#C084FC" strokeWidth="3" strokeDasharray="5 3" />
        <polygon points="196,56 181,58 189,69" fill="#C084FC" />
        <text x="202" y="57" fill="#C084FC" fontSize="13" fontWeight="700" fontFamily="monospace">B</text>
        <text x="234" y="72" fill="#D8B4FE" fontSize="10">Jari Telunjuk (Medan)</text>

        {/* F_L axis (upward) */}
        <line x1="115" y1="112" x2="115" y2="26" stroke="#F59E0B" strokeWidth="3.2" />
        <polygon points="115,16 108,30 122,30" fill="#F59E0B" />
        <text x="126" y="26" fill="#F59E0B" fontSize="13" fontWeight="700" fontFamily="monospace">F_L (+q)</text>
        <text x="108" y="68" textAnchor="end" fill="#FDE68A" fontSize="10">Jari Tengah</text>

        {/* Right angle box */}
        <polyline points="115,96 131,96 131,112" fill="none" stroke="#94A3B8" strokeWidth="1.2" />

        {/* Opposite force for negative charge */}
        <line x1="115" y1="112" x2="115" y2="148" stroke="#FB7185" strokeWidth="2" strokeDasharray="3 2" />
        <polygon points="115,156 110,146 120,146" fill="#FB7185" />
        <text x="125" y="153" fill="#FB7185" fontSize="10" fontFamily="monospace">F_L (e⁻ berlawanan)</text>
      </svg>
    </div>

    <div className="md:col-span-6 space-y-2 text-xs text-[#CBD5E1]">
      <div className="rounded-lg bg-slate-900/75 border border-[#38BDF8]/35 p-2.5">
        <span className="font-mono font-bold text-[#38BDF8]">1. Ibu Jari → Arah Kecepatan (v)</span>: Arah gerak muatan positif (atau arah arus listrik konvensional I).
      </div>
      <div className="rounded-lg bg-slate-900/75 border border-[#C084FC]/35 p-2.5">
        <span className="font-mono font-bold text-[#C084FC]">2. Jari Telunjuk → Medan Magnet (B)</span>: Dari kutub Utara (N) menuju Selatan (S). Simbol ⊗ = masuk bidang, ⊙ = keluar bidang.
      </div>
      <div className="rounded-lg bg-slate-900/75 border border-[#F59E0B]/35 p-2.5">
        <span className="font-mono font-bold text-[#F59E0B]">3. Jari Tengah → Gaya Lorentz (F_L)</span>: Tegak lurus terhadap v dan B. Untuk elektron (e⁻), gaya berlawanan arah 180°.
      </div>
    </div>
  </div>
);

const MechanicsVisualRef: React.FC = () => {
  const angles = [
    { deg: 15, color: '#94A3B8' },
    { deg: 30, color: '#38BDF8' },
    { deg: 45, color: '#34D399' },
    { deg: 60, color: '#38BDF8' },
    { deg: 75, color: '#94A3B8' },
  ];
  const makePath = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    const rangeNorm = Math.sin(2 * rad); // max 1.0 at 45°
    const heightNorm = Math.sin(rad) * Math.sin(rad); // max 1.0 at 90°
    const x0 = 36;
    const y0 = 148;
    const xEnd = x0 + rangeNorm * 280;
    const xMid = (x0 + xEnd) * 0.5;
    const yCtrl = y0 - heightNorm * 220;
    return `M ${x0} ${y0} Q ${xMid} ${yCtrl} ${xEnd} ${y0}`;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
      <div className="md:col-span-7 rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
        <svg viewBox="0 0 360 172" className="w-full h-auto">
          <line x1="30" y1="148" x2="340" y2="148" stroke="#64748B" strokeWidth="1.5" />
          <line x1="36" y1="18" x2="36" y2="152" stroke="#64748B" strokeWidth="1.2" />
          {angles.map((a) => (
            <path
              key={a.deg}
              d={makePath(a.deg)}
              fill="none"
              stroke={a.color}
              strokeWidth={a.deg === 45 ? 3 : 1.8}
              strokeDasharray={a.deg > 45 ? '5 3' : undefined}
            />
          ))}
          <text x="176" y="72" textAnchor="middle" fill="#34D399" fontSize="11" fontWeight="700">
            45° (Jarak Maksimum R_max)
          </text>
          <text x="278" y="164" textAnchor="middle" fill="#38BDF8" fontSize="10" fontFamily="monospace">
            30° &amp; 60° (R sama)
          </text>
          <text x="176" y="164" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
            15° &amp; 75°
          </text>
        </svg>
      </div>
      <div className="md:col-span-5 space-y-2 text-xs text-[#CBD5E1]">
        <div className="rounded-lg bg-slate-900/75 border border-[#34D399]/40 p-2.5">
          <div className="font-bold text-[#34D399]">Sudut Optimal 45°</div>
          <div className="text-[11px] text-[#94A3B8] mt-0.5">
            Memberi nilai sin(2·45°) = sin(90°) = 1.0 sehingga jangkauan horizontal maksimum di ruang hampa.
          </div>
        </div>
        <div className="rounded-lg bg-slate-900/75 border border-[#38BDF8]/35 p-2.5">
          <div className="font-bold text-[#38BDF8]">Pasangan Komplemen (θ₁ + θ₂ = 90°)</div>
          <div className="text-[11px] text-[#94A3B8] mt-0.5">
            Tembakan 30° (datar &amp; cepat) dan 60° (tinggi &amp; lama) mendarat pada jarak R yang identik karena sin(60°) = sin(120°).
          </div>
        </div>
      </div>
    </div>
  );
};

const ThermodynamicsVisualRef: React.FC = () => {
  const rows = [
    { proc: 'Isotermal', constVar: 'T konstan', color: '#38BDF8', eq: 'P·V = k', deltaU: '0', work: 'nRT ln(V₂/V₁)' },
    { proc: 'Isobarik', constVar: 'P konstan', color: '#34D399', eq: 'V/T = k', deltaU: 'Q − PΔV', work: 'P · (V₂ − V₁)' },
    { proc: 'Isokorik', constVar: 'V konstan', color: '#F59E0B', eq: 'P/T = k', deltaU: 'Q', work: '0 (Piston diam)' },
    { proc: 'Adiabatik', constVar: 'Q = 0', color: '#FB7185', eq: 'P·V^γ = k', deltaU: '−W', work: '(P₁V₁−P₂V₂)/(γ−1)' },
  ];
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
      <div className="xl:col-span-5 rounded-xl bg-slate-950/80 border border-white/10 p-2.5">
        <svg viewBox="0 0 300 170" className="w-full h-auto">
          {/* Axes */}
          <line x1="36" y1="145" x2="282" y2="145" stroke="#94A3B8" strokeWidth="1.6" />
          <line x1="36" y1="18" x2="36" y2="145" stroke="#94A3B8" strokeWidth="1.6" />
          <text x="22" y="26" fill="#CBD5E1" fontSize="11" fontWeight="700" fontFamily="monospace">P</text>
          <text x="275" y="160" fill="#CBD5E1" fontSize="11" fontWeight="700" fontFamily="monospace">V</text>

          {/* Start state */}
          <circle cx="88" cy="48" r="4.5" fill="#F8FAFC" />

          {/* Isobarik: horizontal right */}
          <line x1="88" y1="48" x2="245" y2="48" stroke="#34D399" strokeWidth="2.5" />
          <text x="195" y="40" fill="#34D399" fontSize="10" fontWeight="700">Isobarik (P tetap)</text>

          {/* Isotermal: hyperbola */}
          <path d="M 88 48 Q 140 92 245 104" fill="none" stroke="#38BDF8" strokeWidth="2.5" />
          <text x="218" y="96" fill="#38BDF8" fontSize="10" fontWeight="700">Isotermal</text>

          {/* Adiabatik: steeper hyperbola */}
          <path d="M 88 48 Q 126 112 225 130" fill="none" stroke="#FB7185" strokeWidth="2.5" />
          <text x="176" y="138" fill="#FB7185" fontSize="10" fontWeight="700">Adiabatik (Q=0)</text>

          {/* Isokorik: vertical down */}
          <line x1="88" y1="48" x2="88" y2="132" stroke="#F59E0B" strokeWidth="2.5" />
          <text x="94" y="128" fill="#F59E0B" fontSize="10" fontWeight="700">Isokorik</text>
        </svg>
      </div>

      <div className="xl:col-span-7 overflow-x-auto">
        <table className="w-full text-left border-collapse text-[11.5px]">
          <thead>
            <tr className="border-b border-white/12 text-[#FDBA74] font-mono">
              <th className="py-2 pr-3">Proses</th>
              <th className="py-2 pr-3">Syarat</th>
              <th className="py-2 pr-3">Hukum</th>
              <th className="py-2 pr-3">ΔU</th>
              <th className="py-2">Usaha (W)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/8 text-[#CBD5E1]">
            {rows.map((r) => (
              <tr key={r.proc} className="hover:bg-white/[0.03]">
                <td className="py-2 pr-3 font-bold" style={{ color: r.color }}>
                  {r.proc}
                </td>
                <td className="py-2 pr-3 font-mono text-[11px]">{r.constVar}</td>
                <td className="py-2 pr-3 font-mono text-[11px] text-[#F4F1EA]">{r.eq}</td>
                <td className="py-2 pr-3 font-mono text-[11px]">{r.deltaU}</td>
                <td className="py-2 font-mono text-[11px] text-[#7DD3FC]">{r.work}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// MAIN REUSABLE PHYSICS THEORY & EDUCATIONAL REFERENCE DECK
// ---------------------------------------------------------------------------
export interface PhysicsTheoryPanelProps {
  moduleId: PhysicsModuleId;
  warpParams?: WarpSimParams;
  onWarpParamsChange?: (patch: Partial<WarpSimParams>) => void;
  earthquakeSync?: EarthquakeTheorySyncPayload;
}

export const PhysicsTheoryPanel: React.FC<PhysicsTheoryPanelProps> = ({
  moduleId,
  warpParams,
  onWarpParamsChange,
  earthquakeSync,
}) => {
  const data = THEORY_DATA[moduleId];

  return (
    <section className="rounded-2xl bg-slate-950/68 backdrop-blur-md border border-white/12 p-4 sm:p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="space-y-0.5">
          <div
            className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold"
            style={{ color: data.accentHex }}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Materi &amp; Referensi Ilmiah Modul</span>
          </div>
          <h3 className="font-display text-base sm:text-lg font-bold text-[#F4F1EA]">
            {data.title}
          </h3>
          <p className="text-xs text-[#94A3B8]">{data.subtitle}</p>
        </div>
      </div>

      {/* Row 1: History + Scientists | How It Works */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Sejarah & Ilmuwan Penemu */}
        <div className="lg:col-span-5 rounded-xl bg-slate-900/55 border border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <Sparkles className="w-4 h-4" style={{ color: data.accentHex }} />
            <span>Sejarah &amp; Ilmuwan Penemu</span>
          </div>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">{data.historyText}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5 pt-1">
            {data.scientists.map((sci) => (
              <ScientistPortraitCard key={sci.name} scientist={sci} />
            ))}
          </div>
        </div>

        {/* Cara Kerja (Prinsip Fisika) */}
        <div className="lg:col-span-7 rounded-xl bg-slate-900/55 border border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <FlaskConical className="w-4 h-4" style={{ color: data.accentHex }} />
            <span>Cara Kerja &amp; Prinsip Fisika</span>
          </div>
          <ol className="space-y-2.5">
            {data.howItWorks.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-xs text-[#CBD5E1] leading-relaxed">
                <span
                  className="w-5 h-5 rounded-md shrink-0 flex items-center justify-center font-mono text-[11px] font-bold mt-0.5 border"
                  style={{
                    color: data.accentHex,
                    borderColor: `${data.accentHex}55`,
                    backgroundColor: `${data.accentHex}18`,
                  }}
                >
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Row 2: Rumus & Variabel Utama + Manfaat Dunia Nyata */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-xl bg-slate-900/55 border border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <Sigma className="w-4 h-4" style={{ color: data.accentHex }} />
            <span>Rumus &amp; Variabel Utama</span>
          </div>
          <div className="space-y-2.5">
            {data.formulas.map((f) => (
              <div
                key={f.name}
                className="rounded-xl bg-slate-950/80 border border-white/10 px-3.5 py-2.5 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#94A3B8]">{f.name}</span>
                  <span
                    className="font-mono text-sm font-bold tracking-tight"
                    style={{ color: data.accentHex }}
                  >
                    {f.formula}
                  </span>
                </div>
                <div className="text-[11px] text-[#CBD5E1]">{f.variables}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl bg-slate-900/55 border border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <Cpu className="w-4 h-4" style={{ color: data.accentHex }} />
            <span>Manfaat &amp; Kegunaan di Dunia Nyata</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {data.applications.map((app) => (
              <div
                key={app.title}
                className="rounded-xl bg-slate-950/75 border border-white/10 p-3 space-y-1"
              >
                <div className="font-display text-xs font-bold text-[#F4F1EA]">{app.title}</div>
                <p className="text-[11px] text-[#94A3B8] leading-snug">{app.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3: Bespoke Visual Reference Diagram / Table per Module */}
      <div className="rounded-xl bg-slate-900/60 border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-display font-bold text-[#F4F1EA]">
            <Compass className="w-4 h-4" style={{ color: data.accentHex }} />
            <span>{data.visualTitle}</span>
          </div>
          <span className="text-[11px] text-[#94A3B8]">{data.visualCaption}</span>
        </div>

        {moduleId === 'wind-tunnel' && <AerodynamicsTheorySection />}
        {moduleId === 'optics' && <OpticsTheorySection />}
        {moduleId === 'gravity' && (
          <GravityTheorySection
            warpParams={warpParams}
            onWarpParamsChange={onWarpParamsChange}
          />
        )}
        {moduleId === 'waves' && <WaveTheorySection />}
        {moduleId === 'electromagnetism' && <ElectromagnetismVisualRef />}
        {moduleId === 'mechanics' && <MechanicsVisualRef />}
        {moduleId === 'thermodynamics' && <ThermodynamicsVisualRef />}
        {moduleId === 'earthquake' && (
          <EarthquakeTheorySection
            liveEarthquakeFreqHz={earthquakeSync?.earthquakeFreqHz}
            liveBuildingAFreqHz={earthquakeSync?.buildingAFreqHz}
            liveBuildingBFreqHz={earthquakeSync?.buildingBFreqHz}
            liveSoil={earthquakeSync?.soil}
            liveMw={earthquakeSync?.mw}
          />
        )}
      </div>
    </section>
  );
};

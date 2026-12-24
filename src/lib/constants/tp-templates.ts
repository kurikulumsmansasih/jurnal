import type { SemesterType } from "@/types/database";

export interface TpTemplateItem {
  code: string;
  description: string;
  atp_order?: number;
  atp_title?: string;
}

type SemesterTemplates = {
  ganjil: TpTemplateItem[];
  genap: TpTemplateItem[];
};

/**
 * Template TP/ATP SMA Fase E (Kelas X) & Fase F (Kelas XI-XII) per Semester (Ganjil & Genap)
 * Disusun selaras dengan Pembelajaran Mendalam (Memahami, Mengaplikasi, Merefleksi)
 * sesuai Permendikdasmen Nomor 1 Tahun 2026 tentang Standar Proses.
 */
const TP_TEMPLATES_BY_CODE: Record<string, Record<string, SemesterTemplates>> = {
  PAI: {
    X: {
      ganjil: [
        { code: "PAI-X.1", description: "Memahami dan menganalisis ayat Al-Qur'an tentang kompetisi dalam kebaikan serta menerapkannya dalam kehidupan sehari-hari." },
        { code: "PAI-X.2", description: "Menganalisis hakikat mencintai Allah Swt., khauf, raja', dan tawakal serta merefleksikan akhlak mulia di lingkungan sekolah." },
        { code: "PAI-X.3", description: "Menghindari perilaku berfoya-foya, riya', sum'ah, takabur, dan hasad dalam pergaulan remaja." },
      ],
      genap: [
        { code: "PAI-X.4", description: "Memahami prinsip muamalah (asuransi, bank, koperasi syariah) dan mengaplikasikan nilai kejujuran dalam aktivitas ekonomi sederhana." },
        { code: "PAI-X.5", description: "Menganalisis sejarah dan keteladanan dakwah ulama penyebar Islam di Nusantara." },
      ],
    },
    XI: {
      ganjil: [
        { code: "PAI-XI.1", description: "Menganalisis ayat Al-Qur'an tentang berpikir kritis dan mencintai ilmu pengetahuan serta merefleksikannya dalam diskusi ilmiah." },
        { code: "PAI-XI.2", description: "Memahami cabang-cabang iman dan memenuhi janji, mensyukuri nikmat, serta menjaga lisan." },
      ],
      genap: [
        { code: "PAI-XI.3", description: "Memahami adab menggunakan media sosial menurut ajaran Islam dan mengaplikasikan etika komunikasi digital yang santun." },
        { code: "PAI-XI.4", description: "Menganalisis ketentuan khutbah, tabligh, dan dakwah serta mempraktikkannya secara santun." },
      ],
    },
    XII: {
      ganjil: [
        { code: "PAI-XII.1", description: "Menganalisis ayat Al-Qur'an tentang sabar menghadapi musibah dan ujian serta merefleksikan keteguhan iman." },
        { code: "PAI-XII.2", description: "Memahami etika bermasyarakat dalam Islam (toleransi dan menjaga persatuan) serta menerapkannya." },
      ],
      genap: [
        { code: "PAI-XII.3", description: "Memahami ketentuan mawaris dan perkawinan dalam Islam serta menyusun simulasi penyelesaian kasus sederhana." },
        { code: "PAI-XII.4", description: "Menganalisis perkembangan peradaban Islam modern dan kontribusinya bagi ilmu pengetahuan dunia." },
      ],
    },
  },
  PANC: {
    X: {
      ganjil: [
        { code: "PANC-X.1", description: "Menganalisis cara pandang pendiri bangsa tentang rumusan Pancasila dan merefleksikan nilai gotong royong." },
        { code: "PANC-X.2", description: "Memahami penerapan Pancasila dalam konteks berbangsa dan bernegara di era digital." },
      ],
      genap: [
        { code: "PANC-X.3", description: "Memahami hierarki peraturan perundang-undangan RI dan mengaplikasikan kesadaran taat hukum di sekolah." },
        { code: "PANC-X.4", description: "Menganalisis makna Bhinneka Tunggal Ika dalam merawat keberagaman budaya lokal." },
      ],
    },
    XI: {
      ganjil: [
        { code: "PANC-XI.1", description: "Menganalisis dinamika penerapan demokrasi Pancasila dan menyusun gagasan partisipasi warga negara yang konstruktif." },
        { code: "PANC-XI.2", description: "Memahami sistem pemerintahan dan pembagian kekuasaan negara menurut UUD NRI Tahun 1945." },
      ],
      genap: [
        { code: "PANC-XI.3", description: "Memahami konsep harmonisasi hak dan kewajiban asasi manusia serta merefleksikan sikap toleransi." },
        { code: "PANC-XI.4", description: "Menganalisis peran aktif warga negara dalam menjaga keutuhan NKRI." },
      ],
    },
    XII: {
      ganjil: [
        { code: "PANC-XII.1", description: "Mengevaluasi praktik perlindungan dan penegakan hukum di Indonesia serta merancang kampanye kesadaran hukum." },
        { code: "PANC-XII.2", description: "Menganalisis pengaruh kemajuan IPTEK terhadap nilai-nilai Pancasila." },
      ],
      genap: [
        { code: "PANC-XII.3", description: "Menganalisis peran Indonesia dalam hubungan internasional dan kontribusi generasi muda bagi perdamaian dunia." },
        { code: "PANC-XII.4", description: "Merefleksikan pengamalan Pancasila dalam menghadapi tantangan global." },
      ],
    },
  },
  BIN: {
    X: {
      ganjil: [
        { code: "BIN-X.1", description: "Mengevaluasi gagasan dan informasi dalam teks laporan hasil observasi serta menyusun teks LHO berbasis pengamatan nyata." },
        { code: "BIN-X.2", description: "Menganalisis teks anekdot untuk menyampaikan kritik sosial secara santun dan kreatif." },
        { code: "BIN-X.3", description: "Menganalisis nilai dan pesan moral dalam hikayat serta membandingkannya dengan cerpen." },
      ],
      genap: [
        { code: "BIN-X.4", description: "Memahami struktur dan kebahasaan teks negosiasi serta mengaplikasikan keterampilan bernegosiasi secara logis." },
        { code: "BIN-X.5", description: "Menganalisis teks biografi tokoh inspiratif dan menulis teks biografi sederhana." },
        { code: "BIN-X.6", description: "Memahami unsur pembangun puisi dan merefleksikan makna melalui pembacaan/penulisan puisi." },
      ],
    },
    XI: {
      ganjil: [
        { code: "BIN-XI.1", description: "Menganalisis struktur dan kaidah teks argumentasi tentang isu aktual serta menulis esai argumentatif berbasis data." },
        { code: "BIN-XI.2", description: "Mengevaluasi teks berita dan menyampaikan informasi aktual secara objektif dan berimbang." },
      ],
      genap: [
        { code: "BIN-XI.3", description: "Memahami sistematika karya ilmiah sederhana dan menyusun proposal kegiatan/penelitian siswa." },
        { code: "BIN-XI.4", description: "Menganalisis pementasan drama dan menyusun naskah drama pendek bertema kehidupan remaja." },
      ],
    },
    XII: {
      ganjil: [
        { code: "BIN-XII.1", description: "Mengevaluasi informasi dalam teks editorial dan artikel opini serta menyusun tanggapan kritis." },
        { code: "BIN-XII.2", description: "Menulis surat lamaran pekerjaan dan daftar riwayat hidup sesuai kaidah bahasa Indonesia yang baku." },
      ],
      genap: [
        { code: "BIN-XII.3", description: "Menganalisis teks cerita sejarah dan menulis teks sejarah pribadi/lokal secara runtut." },
        { code: "BIN-XII.4", description: "Menyusun kritik sastra dan esai berdasarkan karya fiksi/nonfiksi yang dibaca." },
      ],
    },
  },
  MAT: {
    X: {
      ganjil: [
        { code: "MAT-X.1", description: "Menggeneralisasi sifat-sifat bilangan berpangkat (eksponen) dan logaritma serta mengaplikasikannya pada pemodelan pertumbuhan." },
        { code: "MAT-X.2", description: "Menyelesaikan masalah kontekstual barisan dan deret aritmetika maupun geometri." },
        { code: "MAT-X.3", description: "Memahami konsep vektor pada bidang datar dan operasinya dalam masalah fisika/geometri." },
      ],
      genap: [
        { code: "MAT-X.4", description: "Memahami perbandingan trigonometri pada segitiga siku-siku dan mengaplikasikannya untuk menghitung tinggi/jarak." },
        { code: "MAT-X.5", description: "Menyelesaikan sistem persamaan dan pertidaksamaan linear serta fungsi kuadrat dalam pemodelan masalah nyata." },
        { code: "MAT-X.6", description: "Menganalisis data statistika (pemusatan, penyebaran) dan peluang kejadian majemuk." },
      ],
    },
    XI: {
      ganjil: [
        { code: "MAT-XI.1", description: "Memahami konsep komposisi fungsi dan fungsi invers serta mengaplikasikannya dalam pemodelan masalah nyata." },
        { code: "MAT-XI.2", description: "Menganalisis sifat-sifat lingkaran, tali busur, dan garis singgung lingkaran." },
      ],
      genap: [
        { code: "MAT-XI.3", description: "Menganalisis diagram pencar (scatter plot), regresi linear, dan korelasi dua variabel." },
        { code: "MAT-XI.4", description: "Mengaplikasikan konsep bunga majemuk dan anuitas dalam literasi keuangan sederhana." },
      ],
    },
    XII: {
      ganjil: [
        { code: "MAT-XII.1", description: "Memahami konsep transformasi fungsi (translasi, refleksi, dilatasi) pada grafik fungsi." },
        { code: "MAT-XII.2", description: "Menentukan panjang busur dan luas juring lingkaran serta menyelesaikan masalah geometri terapan." },
      ],
      genap: [
        { code: "MAT-XII.3", description: "Mengaplikasikan kaidah pencacahan (aturan penjumlahan, perkalian, permutasi, kombinasi) serta peluang kejadian." },
        { code: "MAT-XII.4", description: "Mengevaluasi kesimpulan statistik dari data berkelompok secara kritis." },
      ],
    },
  },
  BIG: {
    X: {
      ganjil: [
        { code: "BIG-X.1", description: "Memahami dan memproduksi teks deskriptif lisan/tulis tentang tokoh atau tempat wisata lokal dengan struktur yang tepat." },
        { code: "BIG-X.2", description: "Menganalisis teks recount tentang pengalaman pribadi/peristiwa olahraga serta menyusunnya secara runtut." },
      ],
      genap: [
        { code: "BIG-X.3", description: "Memahami teks naratif (folktale/legend) dan merefleksikan pesan moral melalui presentasi kelas." },
        { code: "BIG-X.4", description: "Menyusun teks prosedur sederhana tentang gaya hidup sehat atau penggunaan teknologi." },
      ],
    },
    XI: {
      ganjil: [
        { code: "BIG-XI.1", description: "Menganalisis teks analytical exposition tentang isu lingkungan/teknologi dan menyampaikan argumen secara lisan/tulis." },
        { code: "BIG-XI.2", description: "Memahami ungkapan pendapat (giving & defending opinion) dalam diskusi kelompok berbahasa Inggris." },
      ],
      genap: [
        { code: "BIG-XI.3", description: "Menganalisis teks hortatory exposition dan menulis ajakan persuasif bertema sosial/lingkungan." },
        { code: "BIG-XI.4", description: "Memahami unsur kebahasaan cause-effect dan passive voice dalam konteks ilmiah sederhana." },
      ],
    },
    XII: {
      ganjil: [
        { code: "BIG-XII.1", description: "Mengevaluasi teks discussion dan menyampaikan argumen pro-kontra secara berimbang dalam bahasa Inggris." },
        { code: "BIG-XII.2", description: "Memahami teks berita (news item) dan melaporkannya dengan pelafalan dan intonasi yang jelas." },
      ],
      genap: [
        { code: "BIG-XII.3", description: "Menyusun application letter dan mempersiapkan simulasi wawancara kerja berbahasa Inggris." },
        { code: "BIG-XII.4", description: "Menganalisis caption, lagu, atau teks multimodal untuk refleksi nilai budaya." },
      ],
    },
  },
  PJOK: {
    X: {
      ganjil: [
        { code: "PJOK-X.1", description: "Mempraktikkan variasi keterampilan gerak permainan bola besar dan bola kecil serta merefleksikan sportivitas." },
        { code: "PJOK-X.2", description: "Mempraktikkan keterampilan gerak atletik dan bela diri pencak silat dengan aman." },
      ],
      genap: [
        { code: "PJOK-X.3", description: "Menganalisis konsep latihan kebugaran jasmani terkait kesehatan dan menyusun program latihan pribadi." },
        { code: "PJOK-X.4", description: "Memahami aktivitas senam lantai/irama dan prinsip pencegahan pergaulan bebas." },
      ],
    },
    XI: {
      ganjil: [
        { code: "PJOK-XI.1", description: "Mengevaluasi strategi penyerangan dan pertahanan dalam permainan olahraga beregu." },
      ],
      genap: [
        { code: "PJOK-XI.2", description: "Memahami pola hidup sehat, pencegahan cedera olahraga, dan manajemen aktivitas fisik harian." },
      ],
    },
    XII: {
      ganjil: [
        { code: "PJOK-XII.1", description: "Merancang dan mempraktikkan program latihan kebugaran jasmani berkelanjutan." },
      ],
      genap: [
        { code: "PJOK-XII.2", description: "Mengevaluasi peningkatan performa fisik pribadi dan menerapkan gaya hidup aktif sepanjang hayat." },
      ],
    },
  },
  INF: {
    X: {
      ganjil: [
        { code: "INF-X.1", description: "Menerapkan berpikir komputasional (dekomposisi, pengenalan pola, abstraksi, algoritma) untuk persoalan sehari-hari." },
        { code: "INF-X.2", description: "Memahami integrasi aplikasi perkantoran dan arsitektur sistem komputer serta jaringan internet." },
      ],
      genap: [
        { code: "INF-X.3", description: "Mengolah dan memvisualisasikan data menggunakan aplikasi pengolah angka." },
        { code: "INF-X.4", description: "Menulis program dasar terstruktur (percabangan dan perulangan) serta memahami keamanan digital." },
      ],
    },
    XI: {
      ganjil: [
        { code: "INF-XI.1", description: "Mengembangkan algoritma pemrograman lanjutan (array, fungsi, rekursi) untuk memecahkan masalah komputasi." },
      ],
      genap: [
        { code: "INF-XI.2", description: "Menganalisis dampak sosial informatika, etika AI, dan perlindungan data pribadi." },
      ],
    },
    XII: {
      ganjil: [
        { code: "INF-XII.1", description: "Merancang proyek kolaboratif rekayasa perangkat lunak sederhana berbasis kebutuhan nyata." },
      ],
      genap: [
        { code: "INF-XII.2", description: "Menguji, mengevaluasi, dan mempresentasikan produk aplikasi/analisis data tim." },
      ],
    },
  },
  SBD: {
    X: {
      ganjil: [
        { code: "SBD-X.1", description: "Mengamati dan mengeksplorasi unsur rupa/musik/tari yang terinspirasi kearifan lokal." },
      ],
      genap: [
        { code: "SBD-X.2", description: "Menciptakan karya seni sederhana dan merefleksikan makna estetika bersama." },
      ],
    },
    XI: {
      ganjil: [
        { code: "SBD-XI.1", description: "Merancang konsep karya seni kolaboratif berbasis tema sosial atau budaya." },
      ],
      genap: [
        { code: "SBD-XI.2", description: "Menampilkan dan mengevaluasi karya seni kolaboratif secara konstruktif." },
      ],
    },
    XII: {
      ganjil: [
        { code: "SBD-XII.1", description: "Merencanakan pameran atau pertunjukan karya seni tingkat sekolah." },
      ],
      genap: [
        { code: "SBD-XII.2", description: "Melaksanakan pameran/pertunjukan seni dan menyusun refleksi apresiasi seni." },
      ],
    },
  },
  PKWU: {
    X: {
      ganjil: [
        { code: "PKWU-X.1", description: "Menganalisis potensi sumber daya lokal untuk merancang ide produk kerajinan/pengolahan bernilai ekonomis." },
      ],
      genap: [
        { code: "PKWU-X.2", description: "Membuat desain kemasan sederhana dan menyusun rencana produksi produk kreatif." },
      ],
    },
    XI: {
      ganjil: [
        { code: "PKWU-XI.1", description: "Membuat prototipe produk wirausaha dan menghitung Harga Pokok Produksi (HPP)." },
      ],
      genap: [
        { code: "PKWU-XI.2", description: "Merancang strategi pemasaran digital untuk produk karya siswa." },
      ],
    },
    XII: {
      ganjil: [
        { code: "PKWU-XII.1", description: "Memproduksi produk siap jual dengan standar kualitas dan keselamatan kerja." },
      ],
      genap: [
        { code: "PKWU-XII.2", description: "Melaksanakan simulasi usaha/bazar dan mengevaluasi laporan laba-rugi sederhana." },
      ],
    },
  },
  FIS: {
    X: {
      ganjil: [
        { code: "FIS-X.1", description: "Menerapkan prinsip pengukuran dan angka penting menggunakan alat ukur (jangka sorong, mikrometer) dalam praktikum." },
      ],
      genap: [
        { code: "FIS-X.2", description: "Menganalisis konsep energi terbarukan dan transformasi energi serta merancang solusi hemat energi di sekolah." },
      ],
    },
    XI: {
      ganjil: [
        { code: "FIS-XI.1", description: "Menganalisis kinematika dan dinamika gerak lurus/melingkar serta Hukum Newton melalui eksperimen." },
        { code: "FIS-XI.2", description: "Menerapkan konsep usaha, energi, dan momentum dalam peristiwa tumbukan." },
      ],
      genap: [
        { code: "FIS-XI.3", description: "Memahami fluida statis/dinamis serta gelombang bunyi dan cahaya pada teknologi sehari-hari." },
        { code: "FIS-XI.4", description: "Menganalisis konsep suhu, kalor, dan hukum termodinamika." },
      ],
    },
    XII: {
      ganjil: [
        { code: "FIS-XII.1", description: "Menganalisis konsep listrik statis dan rangkaian listrik arus searah (DC) melalui percobaan." },
        { code: "FIS-XII.2", description: "Memahami medan magnet dan induksi elektromagnetik dalam generator dan transformator." },
      ],
      genap: [
        { code: "FIS-XII.3", description: "Menganalisis rangkaian arus bolak-balik (AC) dan gejala kuantum serta fisika inti." },
      ],
    },
  },
  KIM: {
    X: {
      ganjil: [
        { code: "KIM-X.1", description: "Memahami konsep kimia hijau untuk keberlanjutan lingkungan dan struktur atom." },
      ],
      genap: [
        { code: "KIM-X.2", description: "Menganalisis sistem periodik unsur serta menyetarakan persamaan reaksi kimia sederhana dan hukum dasar kimia." },
      ],
    },
    XI: {
      ganjil: [
        { code: "KIM-XI.1", description: "Menganalisis ikatan kimia, bentuk molekul, dan stoikiometri reaksi." },
        { code: "KIM-XI.2", description: "Menganalisis termokimia (entalpi reaksi) dan laju reaksi melalui percobaan." },
      ],
      genap: [
        { code: "KIM-XI.3", description: "Menganalisis kesetimbangan kimia dan pergeseran arah kesetimbangan." },
        { code: "KIM-XI.4", description: "Memahami konsep asam-basa, pH larutan, hidrolisis garam, dan larutan penyangga." },
      ],
    },
    XII: {
      ganjil: [
        { code: "KIM-XII.1", description: "Menganalisis sifat koligatif larutan elektrolit dan non-elektrolit." },
        { code: "KIM-XII.2", description: "Menganalisis reaksi redoks dan sel elektrokimia (sel Volta dan elektrolisis)." },
      ],
      genap: [
        { code: "KIM-XII.3", description: "Memahami kimia unsur, gugus fungsi senyawa karbon, dan makromolekul dalam kehidupan." },
      ],
    },
  },
  BIO: {
    X: {
      ganjil: [
        { code: "BIO-X.1", description: "Menganalisis keanekaragaman hayati serta peranan virus dalam kehidupan." },
      ],
      genap: [
        { code: "BIO-X.2", description: "Memahami perubahan lingkungan dan ekosistem serta menyusun proyek aksi pelestarian lingkungan sekolah." },
      ],
    },
    XI: {
      ganjil: [
        { code: "BIO-XI.1", description: "Menganalisis struktur dan fungsi sel serta transpor membran secara ilmiah." },
        { code: "BIO-XI.2", description: "Memahami struktur dan fungsi jaringan tumbuhan serta sistem gerak dan sirkulasi manusia." },
      ],
      genap: [
        { code: "BIO-XI.3", description: "Menganalisis sistem pencernaan, respirasi, ekskresi, koordinasi, dan sistem imun manusia." },
      ],
    },
    XII: {
      ganjil: [
        { code: "BIO-XII.1", description: "Menganalisis enzim, metabolisme sel (katabolisme dan anabolisme), serta substansi genetik." },
      ],
      genap: [
        { code: "BIO-XII.2", description: "Memahami prinsip pewarisan sifat, mutasi, evolusi, dan penerapan bioteknologi modern." },
      ],
    },
  },
  EKO: {
    X: {
      ganjil: [
        { code: "EKO-X.1", description: "Menganalisis kelangkaan, skala prioritas, dan literasi keuangan pribadi dalam pengambilan keputusan ekonomi." },
      ],
      genap: [
        { code: "EKO-X.2", description: "Memahami mekanisme pasar, permintaan-penawaran, serta peran bank dan lembaga keuangan." },
      ],
    },
    XI: {
      ganjil: [
        { code: "EKO-XI.1", description: "Menganalisis badan usaha, pendapatan nasional, dan ketenagakerjaan di Indonesia." },
      ],
      genap: [
        { code: "EKO-XI.2", description: "Menganalisis indeks harga, inflasi, serta kebijakan moneter dan kebijakan fiskal." },
      ],
    },
    XII: {
      ganjil: [
        { code: "EKO-XII.1", description: "Menganalisis pertumbuhan ekonomi, pembangunan ekonomi, dan perdagangan internasional." },
      ],
      genap: [
        { code: "EKO-XII.2", description: "Menyusun siklus akuntansi perusahaan jasa dan dagang sederhana secara teliti." },
      ],
    },
  },
  SOS: {
    X: {
      ganjil: [
        { code: "SOS-X.1", description: "Memahami objek kajian sosiologi dan fungsi sosiologi dalam membaca gejala sosial." },
      ],
      genap: [
        { code: "SOS-X.2", description: "Menganalisis interaksi sosial, nilai-norma, serta lembaga sosial di masyarakat." },
      ],
    },
    XI: {
      ganjil: [
        { code: "SOS-XI.1", description: "Menganalisis kelompok sosial dan permasalahan sosial akibat pengelompokan sosial." },
      ],
      genap: [
        { code: "SOS-XI.2", description: "Menganalisis konflik sosial, kekerasan, dan upaya membangun harmoni sosial di masyarakat majemuk." },
      ],
    },
    XII: {
      ganjil: [
        { code: "SOS-XII.1", description: "Menganalisis perubahan sosial dan dampak globalisasi di era digital." },
      ],
      genap: [
        { code: "SOS-XII.2", description: "Merancang dan mengevaluasi aksi pemberdayaan komunitas berbasis kearifan lokal." },
      ],
    },
  },
  GEO: {
    X: {
      ganjil: [
        { code: "GEO-X.1", description: "Memahami konsep dasar geografi, pendekatan, prinsip, peta, penginderaan jauh, dan SIG." },
      ],
      genap: [
        { code: "GEO-X.2", description: "Menganalisis dinamika litosfer, atmosfer, hidrosfer serta mitigasi bencana di wilayah Probolinggo." },
      ],
    },
    XI: {
      ganjil: [
        { code: "GEO-XI.1", description: "Menganalisis posisi strategis Indonesia sebagai poros maritim dan sebaran flora-fauna." },
      ],
      genap: [
        { code: "GEO-XI.2", description: "Menganalisis pengelolaan sumber daya alam berkelanjutan, dinamika kependudukan, dan mitigasi bencana." },
      ],
    },
    XII: {
      ganjil: [
        { code: "GEO-XII.1", description: "Menganalisis pola keruangan desa-kota dan pengembangan wilayah." },
      ],
      genap: [
        { code: "GEO-XII.2", description: "Menganalisis karakteristik negara maju-berkembang dan kerja sama antarnegara." },
      ],
    },
  },
  SEJ: {
    X: {
      ganjil: [
        { code: "SEJ-X.1", description: "Memahami konsep berpikir kronologis, diakronis, dan sinkronis dalam mengkaji peristiwa sejarah." },
      ],
      genap: [
        { code: "SEJ-X.2", description: "Menganalisis asal-usul nenek moyang, jalur rempah, dan kerajaan Hindu-Buddha serta Islam di Nusantara." },
      ],
    },
    XI: {
      ganjil: [
        { code: "SEJ-XI.1", description: "Menganalisis perjuangan bangsa Indonesia melawan kolonialisme hingga pergerakan nasional." },
      ],
      genap: [
        { code: "SEJ-XI.2", description: "Menganalisis peristiwa pendudukan Jepang hingga Proklamasi Kemerdekaan 17 Agustus 1945." },
      ],
    },
    XII: {
      ganjil: [
        { code: "SEJ-XII.1", description: "Menganalisis perjuangan mempertahankan kemerdekaan dan dinamika Demokrasi Liberal serta Terpimpin." },
      ],
      genap: [
        { code: "SEJ-XII.2", description: "Mengevaluasi perkembangan Indonesia masa Orde Baru hingga Reformasi secara objektif." },
      ],
    },
  },
  KKA: {
    X: {
      ganjil: [
        { code: "KKA-X.1", description: "Memahami konsep berpikir komputasional, algoritma dasar, dan dekomposisi masalah melalui studi kasus kontekstual." },
        { code: "KKA-X.2", description: "Mengaplikasikan pemrograman dasar (variabel, percabangan, perulangan) untuk membangun solusi sederhana." },
      ],
      genap: [
        { code: "KKA-X.3", description: "Memahami prinsip dasar kecerdasan artifisial (AI) dan pemanfaatannya secara etis dalam kehidupan sehari-hari." },
        { code: "KKA-X.4", description: "Merancang dan merefleksikan mini-proyek pemecahan masalah berbasis koding dan literasi data." },
      ],
    },
    XI: {
      ganjil: [
        { code: "KKA-XI.1", description: "Menerapkan struktur data dan algoritma pencarian/pengurutan dalam pemrograman modular." },
        { code: "KKA-XI.2", description: "Menganalisis kualitas dan bias data sebagai dasar pemodelan kecerdasan artifisial." },
      ],
      genap: [
        { code: "KKA-XI.3", description: "Mengaplikasikan konsep machine learning sederhana untuk klasifikasi/prediksi dari data nyata." },
        { code: "KKA-XI.4", description: "Merefleksikan etika, privasi, dan dampak sosial penerapan kecerdasan artifisial." },
      ],
    },
    XII: {
      ganjil: [
        { code: "KKA-XII.1", description: "Mengintegrasikan koding dan model AI sederhana dalam aplikasi berbasis masalah lingkungan sekolah." },
        { code: "KKA-XII.2", description: "Mengevaluasi performa solusi digital berdasarkan akurasi, efisiensi, dan keamanan data." },
      ],
      genap: [
        { code: "KKA-XII.3", description: "Menyajikan karya inovasi koding/AI dan merefleksikan kesiapan karier di era transformasi digital." },
      ],
    },
  },
  BJW: {
    X: {
      ganjil: [
        { code: "BJW-X.1", description: "Memahami dan menganalisis teks artikel berbahasa Jawa serta merefleksikan nilai unggah-ungguh basa." },
        { code: "BJW-X.2", description: "Menganalisis struktur dan pesan moral tembang Macapat serta mempraktikkan pembacaannya." },
      ],
      genap: [
        { code: "BJW-X.3", description: "Memahami dan mengaplikasikan unggah-ungguh basa (ngoko dan krama) dalam dialog kontekstual." },
        { code: "BJW-X.4", description: "Membaca dan menulis kalimat sederhana beraksara Jawa dengan teliti." },
      ],
    },
    XI: {
      ganjil: [
        { code: "BJW-XI.1", description: "Menganalisis teks sesorah/pidato berbahasa Jawa dan mempraktikkan penyampaiannya secara santun." },
        { code: "BJW-XI.2", description: "Menganalisis nilai kearifan lokal dalam cerita rakyat atau geguritan Jawa." },
      ],
      genap: [
        { code: "BJW-XI.3", description: "Mengaplikasikan penulisan aksara Jawa dalam paragraf pendek dan karya tulis sederhana." },
        { code: "BJW-XI.4", description: "Merefleksikan pelestarian bahasa dan tradisi Jawa di kalangan generasi muda." },
      ],
    },
    XII: {
      ganjil: [
        { code: "BJW-XII.1", description: "Menganalisis teks drama tradisional Jawa dan merefleksikan nilai budaya yang terkandung di dalamnya." },
        { code: "BJW-XII.2", description: "Menyusun teks pranatacara sederhana sesuai kaidah unggah-ungguh basa." },
      ],
      genap: [
        { code: "BJW-XII.3", description: "Mempraktikkan peran pranatacara/pidato adat Jawa serta merefleksikan keterampilan komunikasi budaya." },
      ],
    },
  },
  BMD: {
    X: {
      ganjil: [
        { code: "BMD-X.1", description: "Memahami kaidah ondhaggha bhasa Madura dan menerapkannya dalam percakapan sehari-hari." },
        { code: "BMD-X.2", description: "Menganalisis nilai moral dan kearifan lokal dalam cerita rakyat Madura." },
      ],
      genap: [
        { code: "BMD-X.3", description: "Memahami dan mengapresiasi karya sastra Madura (syair/papareghan) dalam konteks budaya lokal." },
        { code: "BMD-X.4", description: "Menyusun teks narasi/deskripsi sederhana berbahasa Madura secara santun." },
      ],
    },
    XI: {
      ganjil: [
        { code: "BMD-XI.1", description: "Menganalisis struktur dan isi teks pidato berbahasa Madura sesuai tingkat tutur." },
      ],
      genap: [
        { code: "BMD-XI.2", description: "Mempraktikkan komunikasi lisan dan tulis berbahasa Madura serta merefleksikan pelestarian budaya daerah." },
      ],
    },
    XII: {
      ganjil: [
        { code: "BMD-XII.1", description: "Mengevaluasi nilai-nilai luhur tradisi dan sastra Madura untuk kehidupan bermasyarakat modern." },
      ],
      genap: [
        { code: "BMD-XII.2", description: "Menghasilkan karya kreatif berbahasa Madura sebagai bentuk apresiasi kearifan lokal." },
      ],
    },
  },
  ANT: {
    X: {
      ganjil: [
        { code: "ANT-X.1", description: "Memahami konsep dasar antropologi, kebudayaan, dan metode pengamatan etnografi sederhana." },
      ],
      genap: [
        { code: "ANT-X.2", description: "Menganalisis keberagaman budaya lokal dan merefleksikan sikap toleransi serta penghargaan identitas." },
      ],
    },
    XI: {
      ganjil: [
        { code: "ANT-XI.1", description: "Menganalisis sistem kekerabatan, organisasi sosial, dan tradisi dalam masyarakat Indonesia." },
      ],
      genap: [
        { code: "ANT-XI.2", description: "Mengaplikasikan teknik wawancara dan observasi etnografi pada fenomena budaya sekitar sekolah." },
      ],
    },
    XII: {
      ganjil: [
        { code: "ANT-XII.1", description: "Mengevaluasi dinamika perubahan budaya di era globalisasi dan media digital." },
      ],
      genap: [
        { code: "ANT-XII.2", description: "Merancang laporan kajian budaya sederhana serta merefleksikan peran pemuda dalam merawat keberagaman." },
      ],
    },
  },
  BK: {
    X: {
      ganjil: [
        { code: "BK-X.1", description: "Memahami potensi diri, gaya belajar, dan adaptasi lingkungan sekolah menengah atas." },
      ],
      genap: [
        { code: "BK-X.2", description: "Mengidentifikasi minat, bakat, dan rencana pemilihan mata pelajaran pilihan Fase F." },
      ],
    },
    XI: {
      ganjil: [
        { code: "BK-XI.1", description: "Mengembangkan keterampilan regulasi emosi, manajemen waktu, dan relasi sosial sehat." },
      ],
      genap: [
        { code: "BK-XI.2", description: "Mengeksplorasi pilihan studi lanjut, profesi, dan perencanaan karier jangka menengah." },
      ],
    },
    XII: {
      ganjil: [
        { code: "BK-XII.1", description: "Mempersiapkan strategi pemilihan perguruan tinggi, jurusan, atau dunia kerja sesuai potensi diri." },
      ],
      genap: [
        { code: "BK-XII.2", description: "Merefleksikan kesiapan mental, akademik, dan perencanaan masa depan pasca kelulusan SMA." },
      ],
    },
  },
};

export function getTpTemplatesForSubject(
  subjectCode: string,
  subjectName: string,
  gradeLevel: string,
  semester: SemesterType = "ganjil"
): TpTemplateItem[] {
  const code = subjectCode.toUpperCase();
  const baseCode = code.endsWith("L") ? code.slice(0, -1) : code;
  const semKey = semester === "genap" ? "genap" : "ganjil";
  const semLabel = semester === "genap" ? "Genap" : "Ganjil";

  const templates =
    TP_TEMPLATES_BY_CODE[code]?.[gradeLevel]?.[semKey] ??
    TP_TEMPLATES_BY_CODE[baseCode]?.[gradeLevel]?.[semKey];

  if (templates && templates.length > 0) {
    if (code !== baseCode) {
      return templates.map((t, idx) => ({
        code: `${code}-${gradeLevel}.${semKey === "ganjil" ? idx + 1 : idx + 10}`,
        description: t.description,
        atp_order: t.atp_order ?? idx + 1,
        atp_title: t.atp_title || `Alur ${idx + 1} (${subjectName} Smt ${semLabel})`,
      }));
    }
    return templates.map((t, idx) => ({
      ...t,
      atp_order: t.atp_order ?? idx + 1,
      atp_title: t.atp_title || `Alur ${idx + 1} (Smt ${semLabel})`,
    }));
  }

  const offset = semKey === "genap" ? 4 : 1;
  return [
    {
      code: `${code}-${gradeLevel}.${offset}`,
      description: `Memahami konsep esensial ${subjectName} kelas ${gradeLevel} melalui eksplorasi kontekstual.`,
      atp_order: 1,
      atp_title: `Alur 1: Pemahaman Konsep (Smt ${semLabel})`,
    },
    {
      code: `${code}-${gradeLevel}.${offset + 1}`,
      description: `Mengaplikasikan pengetahuan dan keterampilan ${subjectName} dalam pemecahan masalah kolaboratif.`,
      atp_order: 2,
      atp_title: `Alur 2: Aplikasi & Proyek (Smt ${semLabel})`,
    },
    {
      code: `${code}-${gradeLevel}.${offset + 2}`,
      description: `Merefleksikan proses dan hasil belajar ${subjectName} untuk penguatan pemahaman berkelanjutan.`,
      atp_order: 3,
      atp_title: `Alur 3: Refleksi & Penguatan (Smt ${semLabel})`,
    },
  ];
}

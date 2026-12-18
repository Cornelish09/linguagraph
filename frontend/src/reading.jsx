import React, { useMemo } from "react";
import { BookOpen, ArrowRight } from "lucide-react";
import { useApp, useResource } from "./store";
import { align, clean, fmt, terms } from "./science.mjs";

export const nameOf = (node) =>
  clean(node.id)
    .toLowerCase()
    .replace(/(^|[ -])\p{L}/gu, (s) => s.toUpperCase());

const lessons = {
  languages:
    "Bayangkan katalog perpustakaan. Satu baris mewakili satu ragam bahasa. Angka seperti 37 dari 40 berarti ada catatan untuk 37 arti kata. Tiga sisanya belum tercatat di sini.",
  atlas:
    "Seperti pin di peta, setiap titik menandai satu lokasi contoh. Saat warna kelompok aktif, satu warna mewakili satu kelompok. Dua titik berdekatan bisa saja punya kosakata yang berbeda.",
  lexical:
    "Coba sejajarkan dua kata seperti menyusun keping huruf. Makin banyak bunyi yang perlu diganti, ditambah, atau dibuang, makin jauh kedua bentuknya. Celah di tengah kata membantu mencocokkan bunyi di kiri dan kanannya.",
  knn: "Bayangkan setiap orang memilih k teman. Pada Union, satu orang memilih sudah cukup untuk membuat garis. Pada Mutual, keduanya harus saling memilih. Coba geser jumlah pilihan dan amati garis yang tersisa.",
  gnn: "Seperti belajar bersama, tiap titik membawa catatan sendiri dan membaca ringkasan catatan tetangganya. Garis menunjukkan dari mana informasi datang. Coba Simulasi untuk mengikuti satu putaran.",
  embedding:
    "Seperti foto sebuah ruangan, gambar ini merangkum banyak sisi sekaligus. Persentase PCA menunjukkan seberapa banyak variasi yang masih terlihat. Dua titik yang tampak dekat bisa lebih jauh di data lengkap.",
  cluster:
    "Bayangkan memilah lagu berdasarkan kemiripan irama. Di sini komputer mengelompokkan pola bahasa. Nomor kelompok seperti nomor rak, tanpa urutan baik atau buruk.",
  anomaly:
    "Seperti satu nada yang menonjol dalam lagu, sebuah pola bisa berbeda dari sekitarnya. Peringkat 1 paling menonjol menurut cara yang dipilih. Data yang kurang lengkap juga bisa memengaruhi urutan.",
  benchmark:
    "Seperti memilih jalur perjalanan, hasilnya bergantung pada tujuan. Pilih pertanyaan, lalu bandingkan panjang batang untuk ukuran yang sama. Garis kecil menunjukkan variasi hasil antarpercobaan bila tersedia.",
  method:
    "Anggap ini label pada sebuah buku. Di sini Anda bisa memeriksa asal daftar kata, cara mengolahnya, dan batas kesimpulan yang bisa diambil.",
};

const numbers = {
  atlas:
    "Lintang menunjukkan seberapa jauh ke utara atau selatan dari khatulistiwa. Bujur menunjukkan posisi timur atau barat dari garis nol di Greenwich. Keduanya dihitung dalam derajat. Nomor kelompok menandai hasil pengelompokan, sedangkan nomor ulangan menandai percobaan.",
  knn: "k adalah banyaknya pilihan awal tiap titik. Derajat menghitung garis yang akhirnya menempel pada titik itu. Komponen menghitung kumpulan titik yang bisa saling dijangkau lewat garis. Isolat adalah titik tanpa garis.",
  embedding:
    "Dimensi adalah jumlah angka yang mewakili satu ragam. PC1 dan PC2 adalah dua arah yang memperlihatkan variasi terbanyak. Persentase di samping tiap arah menunjukkan bagiannya dari seluruh variasi. Warna menandai kelompok bila diaktifkan.",
  gnn: "Ulangan 0 adalah nama salah satu percobaan. Epoch menghitung berapa kali data latihan dipelajari. Dalam simulasi, bobot 1 mempertahankan pengaruh semula, 0 menghilangkannya, dan 2 menggandakannya sebelum perhitungan berikutnya.",
  cluster:
    "Silhouette mendekati 1 jika anggota kelompok lebih dekat ke kelompoknya sendiri. ARI membandingkan dua pembagian kelompok. Nilai 1 berarti keduanya sama, sedangkan 0 mendekati kecocokan acak. Jaccard menghitung bagian anggota yang sama dari gabungan dua kelompok.",
  anomaly:
    "LOF mencari titik yang lebih renggang dibandingkan sekitarnya. Isolation Forest melihat titik mana yang mudah dipisahkan. Bandingkan urutan dalam masing-masing cara. Skor keduanya memiliki skala berbeda.",
};
export function Lesson() {
  const { page, guided } = useApp();
  return guided && lessons[page] ? (
    <>
      <p className="lesson">{lessons[page]}</p>
      {numbers[page] && (
        <details className="explainMetrics">
          <summary>Apa arti angkanya?</summary>
          <p>{numbers[page]}</p>
        </details>
      )}
    </>
  ) : null;
}

export function examples(grid, a, b) {
  if (!grid || b == null) return [];
  return terms
    .flatMap((term, j) => {
      const left = grid[a][j][0],
        right = grid[b][j][0];
      if (!left || !right) return [];
      return [
        {
          term,
          index: j,
          left: left.form,
          right: right.form,
          d: align(left.tokens, right.tokens).distance,
        },
      ];
    })
    .sort((u, v) => u.d - v.d);
}

export function GraphReading({
  list,
  edge,
  filtered,
  reset,
  dismiss,
  spot,
  count,
  total,
}) {
  const {
    core: { nodes, m },
    compare,
    i,
  } = useApp();
  const forms = useResource("forms");
  const a = edge && edge.target !== i ? edge.source : i;
  const b = edge
    ? a === edge.source
      ? edge.target
      : edge.source
    : list[0]?.to;
  const words = useMemo(() => examples(forms?.grid, a, b), [forms, a, b]);
  const title = (j) => nameOf(nodes[j]);
  const few = list.slice(0, 5).map((e) => title(e.to));
  const names = new Intl.ListFormat("id").format(few);
  return (
    <article className="reading">
      <div aria-live="polite">
        <h2>Apa artinya?</h2>
        {!spot && (
          <p>
            Di seluruh gambar ada <b>{fmt(total, 0)} titik</b> dan{" "}
            <b>{fmt(count, 0)} garis</b>. Pilih satu titik untuk menelusuri
            hubungannya.
          </p>
        )}
        {edge ? (
          <p>
            Garis yang Anda pilih menghubungkan <strong>{title(a)}</strong> dan{" "}
            <strong>{title(b)}</strong>.{" "}
            <button className="link" onClick={dismiss}>
              Kembali ke {title(i)}
            </button>
          </p>
        ) : list.length ? (
          <p>
            <strong>{title(i)}</strong> terhubung langsung dengan{" "}
            <strong>{list.length} ragam bahasa</strong>
            {filtered && " setelah disaring"}
            {list.length > 5 ? ". Lima di antaranya " : ", yaitu "}
            {names}.
          </p>
        ) : (
          <p>
            Tidak ada garis yang terhubung dengan {title(i)} dalam tampilan ini.
          </p>
        )}
        {filtered && (
          <button className="link" onClick={reset}>
            Hapus penyaring
          </button>
        )}
      </div>
      <p>
        Seperti mencocokkan dua daftar belanja, kita cari barang yang sama, lalu
        bandingkan bunyi namanya. Garis pendek belum tentu berarti lebih mirip.
      </p>
      {b != null && (
        <section>
          <h3>
            <BookOpen size={23} /> Contoh kata
          </h3>
          {!forms ? (
            <p>Memuat daftar kata…</p>
          ) : (
            <>
              <p>
                Dari {m.counts.concepts} arti yang dicari,{" "}
                <b>{words.length} bisa dibandingkan</b> karena tercatat di kedua
                daftar.
              </p>
              {words.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      <th>Arti</th>
                      <th>{title(a)}</th>
                      <th>{title(b)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {words.slice(0, 2).map((w) => (
                      <tr key={w.term}>
                        <th>{w.term}</th>
                        <td>{w.left}</td>
                        <td>{w.right}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <small>
                Simbol ASJP mewakili bunyi. Huruf besar dan kecil bisa berbeda
                bunyinya.
              </small>
            </>
          )}
          <button
            className="primary compareWords"
            onClick={() => compare(a, b, words[0]?.index)}
          >
            Bandingkan kata <ArrowRight size={20} />
          </button>
        </section>
      )}
      <details>
        <summary>Mengapa ada garis?</summary>
        <p>
          {!edge && b != null && (
            <>
              Contoh diambil dari pasangan terdekat menurut hitungan perbedaan
              kata (LDND).{" "}
            </>
          )}
          Tabel menampilkan contoh yang paling mirip dari bentuk pertama tiap
          arti. Untuk menarik garis, komputer memperhitungkan semua bentuk yang
          tersedia pada arti yang bisa dibandingkan.
        </p>
        <p>
          Setiap ragam memilih {m.selection.choice.k} ragam dengan perbedaan
          kosakata terkecil. Cukup satu pihak memilih agar muncul garis. Karena
          itu jumlah garis bisa lebih banyak dari {m.selection.choice.k}.
          Kemiripan ini saja belum membuktikan asal-usul yang sama.
        </p>
        <p>
          LDND mengukur perbedaan setelah memperhitungkan kemiripan pada arti
          yang berbeda. Makin kecil nilainya, makin mirip daftar kata. Bobot
          yang lebih besar berarti hubungan lebih kuat. Keduanya bukan
          persentase.
        </p>
      </details>
    </article>
  );
}

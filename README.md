# LinguaGraph · backend v1.0 dan frontend v2.0

Penelitian Machine Learning pada Graf tentang klaster dan kandidat pencilan leksikal pada varietas Austronesia di Nusantara dan sekitarnya.

- [Backend mandiri](backend/README.md) menjalankan penelitian secara lokal dengan Python. [Laporan hasil](backend/experiments/linguagraph-v1-001/REPORT.md) memuat perbandingan GraphSAGE, baseline Devika dan kontrol pada 445 varietas, 40 konsep dan 1.623 edge.
- [Frontend v2.0](frontend/README.md) menyediakan Discover dan Explore berdasarkan [kontrak v2](backend/experiments/linguagraph-v1-001/export/manifest.json). Jalankan `npm run dev` dari frontend. Preview v1 dan data historis tetap terpisah dari build. Lihat [catatan QA](frontend/PROGRESS.md).
- [Status pengujian dan audit](backend/docs/PROGRESS.md) · [Dasar ilmiah](backend/docs/RESEARCH_GAP.md) · [Instruksi agen](AGENTS.md).

Glottolog 5.4 adalah kandidat rekonstruksi. Identitas Newick historis belum terkonfirmasi. Pertahankan 22 aset asli, jangan menjalankan seluruh sel notebook atau menimpa hasil Devika. Publikasi dan deployment menunggu persetujuan tim serta pemeriksaan atribusi dan hak distribusi.

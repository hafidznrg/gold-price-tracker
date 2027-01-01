/* global document, location, navigator, crypto, TextEncoder, setTimeout, window */
// D-87: bookmarklet Logam Mulia. Dijalankan pemilik dengan satu klik di halaman harga yang sudah ia
// buka sendiri; hanya membaca yang tampil, tanpa request tambahan. Pasang: `pnpm logammulia --bookmarklet`.
(async () => {
  const box = document.createElement('div');
  box.style.cssText =
    'position:fixed;top:16px;right:16px;z-index:2147483647;max-width:340px;padding:16px;' +
    'background:#fff;color:#111;border:2px solid #111;border-radius:8px;font:16px/1.4 sans-serif';
  const show = (text) => {
    box.textContent = text;
    document.body.append(box);
  };
  const close = () => setTimeout(() => box.remove(), 8000);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  try {
    if (!/(^|\.)logammulia\.com$/.test(location.hostname)) {
      throw new Error('buka dulu https://logammulia.com/harga-emas');
    }

    const lines = document.body.innerText.split(/\r?\n/).map((line) => line.trim());
    const updated = lines.findIndex((line) => line.startsWith('Terakhir diperbarui:'));
    const start = lines.indexOf('Emas Batangan', updated);
    const end = lines.indexOf('Perak Batangan', start);
    const boutique = lines.indexOf('Lokasi Butik');
    if (updated < 0 || start < 0 || end < 0 || boutique < 0) {
      throw new Error('tabel harga belum tampil; tunggu halaman selesai dimuat');
    }
    // Hanya butik dan tabel: nama akun di menu tidak boleh ikut, karena raw tersimpan di repo publik.
    const text = [...lines.slice(boutique, boutique + 2), ...lines.slice(updated, end + 1)].join(
      '\n',
    );

    show('Membaca grafik…');
    const points = (id) => {
      const found = (window.Apex?._chartInstances ?? []).find((c) => c.id === id);
      const data = found?.chart.w.config.series[0]?.data ?? [];
      return data.slice(-10).map(({ x, y }) => ({ x, y }));
    };
    const read = () => ({
      sell: points('chart-harga-emas'),
      buyback: points('chart-harga-emas-jual'),
    });
    // Grafik buyback baru dibuat setelah tab "Harga Jual" dibuka.
    [...document.querySelectorAll('[role="tab"]')]
      .find((tab) => tab.textContent.includes('Harga Jual'))
      ?.click();
    let chart = read();
    for (let i = 0; i < 60 && !(chart.sell.length && chart.buyback.length); i++) {
      await sleep(250);
      chart = read();
    }
    if (!chart.sell.length || !chart.buyback.length) throw new Error('grafik 1 g tidak terbaca');

    const body = JSON.stringify({ url: location.origin + location.pathname, text, chart });
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body));
    const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    // ASCII saja, agar encoding clipboard dan terminal tidak bisa merusak isinya.
    const payload = JSON.stringify({ sha256, body }).replace(
      /[\u007f-\uffff]/g,
      (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
    );

    const copy = async () => {
      await navigator.clipboard.writeText(payload);
      show('Tersalin. Jalankan: pnpm logammulia');
      close();
    };
    try {
      await copy();
    } catch {
      // Browser hanya mengizinkan salin saat halaman sedang fokus: minta satu klik di halaman.
      show('Data siap. ');
      const button = document.createElement('button');
      button.textContent = 'Salin';
      button.style.cssText =
        'padding:8px 16px;background:#111;color:#fff;border:0;border-radius:6px;cursor:pointer';
      button.onclick = () => copy().catch((err) => show('Gagal menyalin: ' + err.message));
      box.append(button);
    }
  } catch (err) {
    show('Gagal: ' + err.message);
    close();
  }
})();

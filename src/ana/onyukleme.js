// Arayüz ile ana süreç arasındaki tek kapı. Arayüzün dosya sistemine doğrudan erişimi yoktur.
import { contextBridge, ipcRenderer, webUtils } from 'electron';

const KANALLAR = new Set(['degisti', 'gecmis', 'hata', 'hazir', 'canli', 'kapaniyor']);

contextBridge.exposeInMainWorld('kasa', {
  async cagir(ad, ...veri) {
    const c = await ipcRenderer.invoke(ad, ...veri);
    if (c.hata) throw new Error(c.hata);
    return c.sonuc;
  },
  dinle(kanal, is) { if (KANALLAR.has(kanal)) ipcRenderer.on(kanal, (_o, veri) => is(veri)); },
  kapanmaCevabi(hata) { ipcRenderer.send('kapanma-cevabi', hata ?? null); },
  dosyaYolu(dosya) { return webUtils.getPathForFile(dosya).replace(/\\/g, '/'); },
});

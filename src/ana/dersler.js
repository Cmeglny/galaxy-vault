// "Ders" diye işaretlenenleri tek dosyada toplar: Veri/dersler.md. Claude bu dosyayı her projede, her sohbetin başında görür
// (~/.claude/CLAUDE.md içindeki @ satırıyla), bu yüzden kısa tutulur. Kaynak hep işaret notudur, bu dosya her seferinde baştan yazılır.
import fsp from 'node:fs/promises';
import path from 'node:path';
import { dosyaTuru, sadelestir } from '../ortak/metin.js';

const EN_COK = 60, UZUNLUK = 260;
const TUR = { model: '3D model', resim: 'resim', video: 'video', ses: 'ses', not: 'not' };
/** Tek satır. "@yol" Claude Code'da dosya ekleme satırı sayıldığı için bozulur. */
const tek = (s) => { const t = String(s ?? '').replace(/\s+/g, ' ').replace(/(^|[\s"'(])@(?=\S)/g, '$1@ ').trim(); return t.length <= UZUNLUK ? t : `${t.slice(0, UZUNLUK).replace(/\s+\S*$/, '')}…`; };

export const dersMi = (d) => d.tur === 'not' && d.kokTur !== 'hafiza' && sadelestir(String(d.veri?.tur ?? '')) === 'isaret' && sadelestir(String(d.veri?.durum ?? '')) === 'ders';

export function derslerMetni(dosyalar) {
  const l = [...dosyalar].filter(dersMi).sort((a, b) => String(b.veri.tarih ?? '').localeCompare(String(a.veri.tarih ?? '')) || a.ad.localeCompare(b.ad, 'tr'));
  const bas = '# Kullanıcının dersleri: her projede geçerli\n\nBu dosyayı Galaxy Vault yazar, elle değiştirme.\n';
  if (!l.length) return `${bas}\nHenüz ders yok.\n`;
  const satir = (d) => {
    const tur = TUR[dosyaTuru(String(d.veri.dosya ?? ''))], soz = tek(d.giris), kural = tek(d.veri.kural);
    return `- ${tur ? `(${tur}) ` : ''}${kural ? `${kural} Kullanıcının sözü: "${soz}"` : `"${soz}" (kuralı yazılmamış)`}\n  Ayrıntı: ${d.yol.replace(/\\/g, '/')}`;
  };
  return `${bas}
Kullanıcı bunları "bir daha hiçbir projede yapma" diye işaretledi. İşe başlamadan önce oku ve yapacağın işe benzeyen her derse uy. Dersin alındığı eski işi düzeltmeye kalkma, kullanıcı onu istemedi.
Yaptığın iş bir derse benziyorsa ayrıntı notunu ve içindeki görüntüyü de aç.${l.some((d) => !d.veri.kural) ? '\nKuralı yazılmamış ders görürsen işin bitince o notun ön bilgisine `kural:` satırı ekle: hatayı her projeye uyan tek cümleyle anlat.' : ''}

${l.slice(0, EN_COK).map(satir).join('\n')}
${l.length > EN_COK ? `\nBundan eski ${l.length - EN_COK} ders daha var: işaret notlarında \`durum: ders\` diye ara.\n` : ''}`;
}

/** Dosyayı güncel tutar; içerik aynıysa diske yazmaz. */
export class Dersler {
  constructor(depo, dosya) { this.depo = depo; this.dosya = dosya; this.sira = Promise.resolve(); }
  tazele() {
    return (this.sira = this.sira.catch(() => {}).then(async () => {
      const yeni = derslerMetni(this.depo.cozucu.dosyalar.values());
      if (await fsp.readFile(this.dosya, 'utf8').catch(() => null) === yeni) return false;
      await fsp.mkdir(path.dirname(this.dosya), { recursive: true });
      await fsp.writeFile(`${this.dosya}.yeni`, yeni); await fsp.rename(`${this.dosya}.yeni`, this.dosya);
      return true;
    }));
  }
}

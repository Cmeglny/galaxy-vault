// Program ilk açıldığında yazılan iki not: biri senin için kısa tarif, biri Claude için kurallar.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const BASLA = `Galaxy Vault, notlarını bu bilgisayarda düz dosyalar olarak tutar. Bu notu istediğin gibi değiştir ya da sil.

## Yazmak

- Sol üstteki artı işaretiyle yeni not aç. Kaydetmek için bir şey yapman gerekmez, yazdıkça kaydedilir.
- Notları bağlamak için bir şey yapman gerekmez. Bir notta başka bir notun adı geçince ya da iki not aynı konudan söz edince bağ kendiliğinden kurulur.
- Yanlış bir bağ görürsen notun sağındaki listeden çarpıya bas. İlla kendin bağlamak istersen \`[[\` yazıp listeden seç.
- Resim, ses, video ya da 3D modeli notun üstüne sürükle; notun içinde açılır.
- **Ctrl+K** her şeyi arar.

## Claude'a bırakmak

- Sol alttaki **Claude'a bırak** kutusuna dağınık yaz, ekran görüntüsü yapıştır. Sonra Claude'a "notlara bak" de; düzenli, birbirine bağlı notlara çevirir.
- Claude bir notu okurken ya da yazarken o not mavi ışıldar, haritada üstüne bir ışık uçar.

## İşaretlemek

- Bir modeli, resmi ya da videoyu aç, sorunlu yere tıkla, ne istediğini yaz.
- **Düzeltilsin** dersen Claude orayı düzeltir. **Ders olsun** dersen orası kalır, ama aynı hata hiçbir projede tekrarlanmaz: Claude dersleri her yeni sohbetin başında görür.
- İşaretler ekranındaki **Claude için kopyala** düğmesine bas, Claude'a yapıştır. Claude tam olarak nereye tıkladığını görür.
- Claude işi bitirince işaret "onayını bekliyor" bölümüne geçer. **Oldu** ya da **Olmadı** de.

## Haritayı süzmek

- Haritanın altındaki yazılara tıkla: yalnızca kararlar, yalnızca senin yazdıkların, yalnızca Claude'un yazdıkları. Birkaçını birden seçebilirsin.

## Karar vermek

- Neye neden karar verdiğini Kararlar ekranına yaz. Reddettiğin fikirleri de yaz ki tekrar önerilmesin.

## Geri almak

- Geçmiş ekranında turuncu nokta senin, mavi nokta dışarıdan (çoğunlukla Claude) yapılan değişikliktir. Her birini ayrı ayrı geri alabilirsin.
- Aynı noktalar notların kenarında da çıkar: o bölümü kimin yazdığını gösterir.
`;

const CLAUDE = `# Galaxy Vault: Claude için kurallar

Bu klasör kullanıcının notları. Kullanıcı bu dosyaları Galaxy Vault programında görür, sen doğrudan dosya olarak okuyup yazarsın. Yaptığın her değişiklik programda mavi olarak görünür ve kullanıcı onu tek tıkla geri alabilir. Kullanıcı teknik biri değil: notları Türkçe ve sade yaz.

## Gelen (\`Gelen/*.md\`)

Kullanıcının programdan bıraktığı ham notlar ve ekran görüntüleri. "Notlara bak" derse \`durum: bekliyor\` olanları işle:

1. Ham notu ve içindeki görüntüleri aç, ne demek istediğini anla.
2. Klasörlerdeki notlara bak. Konunun notu varsa oraya ekle, yoksa yeni not aç. Bir ham nottan birden çok not çıkabilir.
3. Ham notta yalnızca \`durum\` satırını \`işlendi\` yap ve sonuna \`Not: [[Oluşan not]]\` ekle. Ham metni değiştirme, silme.

## Sohbette atılan ekran görüntüleri

Kullanıcı sohbette ekran görüntüsü atınca istenen işi yap, sonra söylenmesini beklemeden nota da geçir: neyi gösterdi, ne istedi, ne yapıldı. Aynı konunun notu varsa oraya ekle, her görüntüye ayrı not açma.

## Güzel not nasıl yazılır

- Yeri: \`Proje ya da konu adı/Konu.md\`. Dosya adı konunun kendisi olsun, tarih ya da "ekran görüntüsü 1" değil.
- İlk satır notun ne olduğunu tek cümleyle söyler. Sonra \`##\` başlıkları ve kısa maddeler. Yapılacaklar \`- [ ]\`, bitenler \`- [x]\`.
- Görüntüyü \`Ekler/\` içine anlaşılır bir adla kopyala, ilgili yere tek başına bir satırda \`![[ad.png]]\` ile koy, altına ne göründüğünü yaz.
- Önemli istekleri kullanıcının kendi sözüyle \`>\` alıntısı olarak yaz. Bilmediğini uydurma, emin değilsen "emin değilim" de.
- Şifre, kart, kimlik bilgisi ya da başkasının özel yazışması görünüyorsa nota yazma ve görüntüyü kopyalama; kullanıcıya söyle.

## İşaretler (\`İşaretler/*.md\`)

Kullanıcının bir model, resim, ses ya da video üzerinde gösterdiği yerler. İşe başlarken \`durum: açık\` olanlara bak.

- \`dosya\`: işaretlenen dosyanın tam yolu.
- \`yer.tip: 3b\`: \`nokta\` ve \`yon\` glTF koordinatıdır (Y yukarı). Blender'da karşılığı \`(x, -z, y)\`. \`parca\` ve \`malzeme\` tıklanan mesh ile malzemenin adı.
- \`yer.tip: resim\`: \`x\` ve \`y\` sol üstten 0-1 arası oran.
- \`yer.tip: video\`: \`saniye\`, \`x\`, \`y\`. \`yer.tip: ses\`: \`saniye\`.
- \`goruntu\`: kullanıcının tıkladığı andaki ekranı, \`İşaretler/görüntüler/\` içinde. Mutlaka aç ve bak.

\`durum: ders\` olan işaret düzeltme isteği değildir: kullanıcı "burası kalsın ama bir daha hiçbir projede yapma" demiştir.

- Dersin alındığı eski işi düzeltme. Yaptığın iş bir derse benziyorsa notunu ve görüntüsünü aç, ona uy.
- \`kural\` satırı yoksa ön bilgiye ekle: hatayı her projeye uyan tek cümleyle anlat (\`kural: Yere düşen eşya dik durmasın, yatsın.\`). \`durum\` satırına dokunma.
- Derslerin listesini program \`Veri/dersler.md\` dosyasında tutar, onu elle değiştirme.
- Kullanıcı sohbette "bunu ders yap" derse ilgili işaretin \`durum\` satırını \`ders\` yap ve \`kural\` yaz.

İşi bitirince yalnızca \`durum\` satırını \`yapıldı\` yap ve notun sonuna \`## Yanıt\` başlığıyla ne yaptığını bir iki cümleyle yaz. \`onaylandı\` yazma, onu kullanıcı verir. "Olmadı" başlığı varsa önceki deneme yetmemiştir, önce onu oku.

## Kararlar (\`Kararlar/*.md\`)

- \`durum: kabul\` geçerli karar, \`durum: ret\` kullanıcının reddettiği fikir (tekrar önerme), \`durum: geçersiz\` yerine yenisi gelmiş karar.
- Kullanıcı sohbette bir karar verirse buraya ekle. Dosya adı: \`YYYY-AA-GG kısa karar.md\`.

\`\`\`
---
tur: karar
durum: kabul
konu: ses
tarih: 2026-01-31 14:05
---

Kararın kendisi, tek cümle.

**Neden:** kullanıcının söylediği sebep.
\`\`\`

## Notlar

- Bağ kurmak kullanıcının işi değil. Yeni not yazarken ya da bir notu değiştirirken ilgili notları söylenmeden \`[[Not adı]]\` ile bağla; önce klasördeki notların adlarına bak. Program ad geçişlerini ve ortak konuları zaten kendisi bağlar, sen onun göremeyeceği anlam bağlarını kur.
- Yalnızca bağ eklemek için kullanıcının kendi yazdığı metni değiştirme.
- Bağlantı \`[[Not adı]]\`, gömme \`![[dosya.glb]]\` ya da \`![[C:/tam/yol/dosya.png]]\`.
- Kullanıcının yazdığı notları kısaltma ya da yeniden düzenleme, istenen yeri değiştir.
`;

export async function ilkNotlariYaz(notlar) {
  const dolu = (await fsp.readdir(notlar)).some((d) => d.endsWith('.md'));
  if (dolu) return;
  await fsp.writeFile(path.join(notlar, 'Buradan başla.md'), BASLA);
  if (!fs.existsSync(path.join(notlar, 'CLAUDE.md'))) await fsp.writeFile(path.join(notlar, 'CLAUDE.md'), CLAUDE);
}

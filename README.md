<div align="center">

<img src="src/ui/cizim/galaksi-kucuk.webp" width="96" alt="">

# Galaxy Vault

**Notlarını yıldız haritasına çeviren, Claude ile birlikte kullandığın not programı.**

Windows için. Notların kendi bilgisayarında, düz Markdown dosyaları olarak durur.

**[İndir](https://github.com/Cmeglny/galaxy-vault/releases/latest)** · [Neyin ne işe yaradığı](#neyin-ne-işe-yaradığı) · [Katkı](#katkı) · [MIT lisansı](LICENSE)

<img src="docs/canli-harita.webp" width="900" alt="Not haritası: Claude notları okudukça yıldızlar mavi ışıldıyor, bir ışık nottan nota uçuyor">

</div>

> **In English:** Galaxy Vault is a local-first Markdown notes app for Windows, in the spirit of Obsidian. It links related notes by itself, lets you pin comments on 3D models, images, audio and video, and shows live which note Claude Code is reading or writing. The interface is in Turkish. MIT licensed, contributions welcome.

## Neyin ne işe yaradığı

| Bölüm | Ne işe yarar |
|---|---|
| [Notlar](#notlar) | Yazarsın, kendiliğinden kaydedilir. İçinde resim, ses, video ve 3D model açılır. |
| [Harita](#harita) | Notların arasındaki bağları yıldız haritası olarak gösterir. Bağları program kendisi kurar. |
| [İşaretler](#isaretler) | Modelde, resimde, videoda ya da seste bir yere tıklayıp "burası değişsin" ya da "bu ders olsun" dersin. |
| [Kararlar](#kararlar) | Neye neden karar verdiğini ve neleri reddettiğini saklar. |
| [Hafıza](#hafıza) | Claude'un projelerin hakkında ne hatırladığını gösterir, yanlışsa düzeltirsin. |
| [Geçmiş](#geçmiş) | Her değişikliği kimin yaptığını gösterir, tek tıkla geri alır. |
| [Claude'a bırak](#claudea-bırak) | Dağınık yazıyı ve ekran görüntüsünü bırakırsın, Claude düzenli nota çevirir. |
| [Canlı ışıklar](#claudeun-kullandığı-not-ışıldar) | Claude'un o an hangi notu okuduğunu ya da yazdığını gösterir. |

## Notlar

<img src="docs/not.webp" width="900" alt="İçinde 3D roket modeli olan bir not, sağda küçük harita ve ilgili notlar">

- Kaydet düğmesi yok, yazdıkça kaydedilir.
- Dosyayı notun üstüne sürükle, notun içinde açılsın: resim, ses, video, 3D model (`glb`, `gltf`, `obj`, `fbx`, `stl`).
- Yapılan işler yıldıza, bekleyenler gezegene dönüşür.
- Sağda notun küçük haritası, ilgili notlar ve son değişiklikler durur.
- Sen yazarken dosya dışarıdan da değişirse iki taraf birleştirilir. Aynı satır çakışırsa hangisinin kalacağını sorar.

## Harita

<img src="docs/harita.webp" width="900" alt="Notların sarmal bir galaksinin üstünde yıldızlar olarak durduğu harita">

Her yıldız bir not, her çizgi bir bağ. **Notları senin bağlaman gerekmez.** Program iki durumda kendisi bağlar:

1. Bir notta başka bir notun adı geçince. "Kamp listesine" gibi ekli hallerini de tanır.
2. İki not aynı konudan söz edince.

Alttaki yazılara tıklayınca harita süzülür: yalnızca kararlar, yalnızca senin yazdıkların, yalnızca Claude'un yazdıkları. Birkaçını birden seçebilirsin. Uyan notlar sağda liste olarak da çıkar.

<img src="docs/suzgec.webp" width="900" alt="Senin yazdıkların süzgeci açık: yalnızca o notlar parlıyor, sağda listeleri duruyor">

Kendiliğinden kurulan bağlar noktalı çizgidir. Yanlış olanı notun sağındaki listeden kaldırırsın. İstersen `[[` yazıp kendin de bağlayabilirsin.

<a id="isaretler"></a>

## İşaretler

<img src="docs/isaretle.webp" width="900" alt="3D roketin penceresine konmuş bir işaret ve yanında ne istendiğini anlatan yazı">

Bir şeyi tarif etmek yerine gösterirsin. Sorunlu yere tıkla, ne istediğini yaz. Program tıkladığın noktayı, parçanın adını, videoysa saniyesini ve o anki görüntüyü saklar.

<img src="docs/isaretler.webp" width="900" alt="İşaret listesi: Claude'un yanıtladığı ve onay bekleyen bir işaret, bir de açık işaret">

**Claude için kopyala** düğmesi işaretleri Claude'a verebileceğin hâle getirir. Claude işi bitirince işaret onayını bekler: **Oldu** ya da **Olmadı** dersin.

### Ders olsun

Her hata düzeltilsin istemezsin. **Ders olsun** dersen orası olduğu gibi kalır, ama aynı hata bir daha yapılmaz. Dersler tek bir projeye değil hepsine geçerlidir: program onları `Veri\dersler.md` dosyasında toplar, Claude Code da o dosyayı her yeni sohbetin başında görür ([nasıl tanıtılır](#claudea-tanıtmak)).

<img src="docs/ders.webp" width="900" alt="İşaret koyarken Düzeltilsin ve Ders olsun seçenekleri, Ders olsun seçili">

### Videoda ve seste

Önce istediğin ana gelir, sonra işaretlersin:

<img src="docs/video.webp" width="900" alt="Bir videonun üçüncü saniyesinde durmuş işaretleme ekranı">

## Kararlar

<img src="docs/kararlar.webp" width="900" alt="Kabul edilen ve reddedilen kararların tarihli listesi">

Fikri ve nedenini yaz, kabul et ya da reddet. Reddedilenler de durur ki aynı fikir tekrar önerilmesin. Reddettiğin fikri bir kara delik yutar.

## Hafıza

<img src="docs/hafiza.webp" width="900" alt="Claude'un bir proje için sakladığı hafıza notları">

Claude Code projelerin hakkında kendine notlar tutar. Bu ekran onları okunur hâlde gösterir. Yanlış bir şey görürsen düzeltir ya da unutturursun.

## Geçmiş

<img src="docs/gecmis.webp" width="900" alt="Bir nottaki değişikliğin eski ve yeni satırları, geri al düğmesi">

Turuncu nokta senin, mavi nokta dışarıdan (çoğunlukla Claude) yapılan değişikliktir. Her birini ayrı ayrı geri alabilirsin. Silinen notlar da buradan döner.

## Claude'a bırak

<img src="docs/birak.webp" width="900" alt="Dağınık bir yazı ve yapıştırılmış bir resimle Claude'a bırak kutusu">

Aklına geleni düzgün yazmaya uğraşma. Kutuya dök, ekran görüntüsünü `Ctrl+V` ile yapıştır, bırak. Sonra Claude'a "notlara bak" de: ham yazıyı düzenli, birbirine bağlı notlara çevirir.

## Claude'un kullandığı not ışıldar

<img src="docs/canli-not.webp" width="900" alt="Claude'un okuduğu not mavi ışıldıyor, altta Claude okuyor yazan şerit duruyor">

Claude Code bir notu okurken ya da yazarken o not listede mavi yanar, açıksa üstünden ışık geçer, haritada ışık nottan nota uçar. Program bunun için Claude Code'un bu bilgisayardaki oturum kayıtlarını okur. Hiçbirini saklamaz, hiçbir yere göndermez. Ayarlardan kapatılır.

## Arama

<img src="docs/ara.webp" width="900" alt="Satur yazınca Satürn geçen bütün notları bulan arama kutusu">

`Ctrl+K` notlarda, kararlarda, hafızada ve komutlarda aynı anda arar. Türkçe harfleri dert etmez, "satur" yazınca Satürn'ü bulur.

Açık notun içinde aramak için `Ctrl+F`, bulup değiştirmek için `Ctrl+H`:

<img src="docs/bul.webp" width="900" alt="Not içinde arama çubuğu: roket kelimesi yedi yerde bulunmuş, sıradaki parlıyor, altta değiştirme satırı açık">

Bulunan yerler notta parlar, çubuk kaçıncısında olduğunu gösterir, bulamayınca söyler. "istek" yazınca "İstek" de bulunur.

## Dokuz tema

<img src="docs/temalar.webp" width="900" alt="Altı yeni temanın haritaları: Kutup Işığı, Olay Ufku, Mercan Derinliği, Kiraz Çiçeği, Neon Ufuk ve Zümrüt Orman">

Andromeda, Okyanus ve Alev aynı galaksinin üç rengidir. Diğer altısı ayrı birer dünyadır: her birinin kendi gökyüzü, gezegenleri, haritadaki sarmalı, havası ve sol altta yüzen kendi astronotu var.

| Tema | Havası |
|---|---|
| **Kutup Işığı** | Dalgalanan kutup ışıkları, süzülen kar taneleri |
| **Olay Ufku** | Ortada kara delik, ona doğru çekilen altın kıvılcımlar |
| **Mercan Derinliği** | Yükselen kabarcıklar, nabız gibi atan denizanaları |
| **Kiraz Çiçeği** | Porselen gezegenler, dönerek düşen yapraklar |
| **Neon Ufuk** | Akan lazer ızgara, ışık çizgileri, krom gezegenler |
| **Zümrüt Orman** | Yanıp sönen ateşböcekleri, ağaçların arasından süzülen ışık |

<img src="docs/ayarlar.webp" width="900" alt="Ayarlar ekranında dokuz tema kartı">

Temayı Ayarlar ekranından seçersin. Hareketli gökyüzü de oradan kapatılır. Pencere arkadayken çizim zaten durur.

## Kurulum

### Hazır program

1. [İndirme sayfasından](https://github.com/Cmeglny/galaxy-vault/releases/latest) `GalaxyVault-…-windows.zip` dosyasını indir.
2. Zip'e sağ tıkla, **Tümünü ayıkla** de ve klasörü istediğin yere koy.
3. `Uygulama\GalaxyVault.exe` dosyasını aç.

Windows 10 ya da 11 (64 bit) yeterli, başka bir şey kurmak gerekmez. Program imzalı olmadığı için Windows ilk açılışta "bilinmeyen yayımcı" uyarısı gösterebilir. Zip'i GitHub, bu depodaki koddan kendisi üretir ([nasıl](.github/workflows/yayin.yml)).

Klasör şöyle durur:

```
GalaxyVault\
  Uygulama\   program
  Notlar\     notların, düz .md dosyaları
  Veri\       ayarlar ve değişiklik geçmişi, ilk açılışta oluşur
```

Güncellerken programı kapat ve yalnızca `Uygulama` klasörünü yenisiyle değiştir. `Notlar` ve `Veri` yerinde kalsın.

### Kaynaktan

[Git](https://git-scm.com/) ve [Node.js](https://nodejs.org/) 22.12 ya da daha yenisi gerekir.

```powershell
git clone https://github.com/Cmeglny/galaxy-vault.git GalaxyVault/program
cd GalaxyVault/program
npm install
npm run exe
```

Program bir üst klasörde, `GalaxyVault\Uygulama\GalaxyVault.exe` olarak oluşur. Güncellemek için programı kapat, `git pull`, `npm install` ve `npm run exe` çalıştır.

### Claude'a tanıtmak

Bunun için [Claude Code](https://code.claude.com/docs) gerekir, claude.ai'deki normal sohbet bilgisayarındaki dosyalara ulaşamaz. Bir kez yapman yeterli.

1. Galaxy Vault'u bir kez açıp kapat. Gereken `Notlar\CLAUDE.md` ve `Veri\dersler.md` dosyaları ilk açılışta oluşur.
2. Aşağıdaki metni kopyala, ilk satıra kendi klasörünü yaz ve Claude Code'a gönder:

```text
Galaxy Vault adlı not programını kurdum. Klasörü: BURAYA KLASÖRÜN YOLU (örnek: D:\GalaxyVault)
İçinde Uygulama, Notlar ve Veri klasörleri var. Yol yanlışsa bu üçünün yan yana durduğu klasörü bul.

Bunu her projede ve her yeni sohbette kullanmanı istiyorum:

1. Notlar\CLAUDE.md dosyasını oku, kuralları orada. Veri\dersler.md dosyasının var olduğunu da kontrol et.
2. Genel ayar dosyama (kullanıcı klasörümdeki .claude\CLAUDE.md) "Galaxy Vault" başlıklı kısa bir bölüm ekle. Dosya yoksa oluştur, varsa içindeki başka hiçbir satıra dokunma. Bölümde şunlar yazsın:
   - Notlarımın yeri. Yazmadan önce Notlar\CLAUDE.md okunacak.
   - Bir işe başlarken o projenin notlarına, Notlar\İşaretler içindeki "durum: açık" işaretlere ve Notlar\Kararlar içindeki kararlara bakılacak. "durum: ret" olan fikir tekrar önerilmeyecek.
   - "Notlara bak" dersem Notlar\Gelen içinde bekleyen ham notlar düzenli notlara çevrilecek.
   - İş bitince ilgili not kendiliğinden güncellenecek. Sohbette attığım ekran görüntüleri de nota geçirilecek. Şifre ve özel bilgi asla yazılmayacak.
   - "Bunu ders yap" dersem o işaret "durum: ders" yapılacak ve genel bir "kural:" satırı eklenecek.
3. Bölümün en altına, tek başına bir satır olarak dersler dosyamı @ ile ekle. Örnek: @D:/GalaxyVault/Veri/dersler.md
   Yolu / ile yaz, tırnak ya da kod işareti içine alma, yolda boşluk varsa boşluğun önüne \ koy.
4. Sonunda ne eklediğini bana kısaca göster.
```

İstemediğin maddeyi göndermeden sil. Çalıştığını anlamak için **yeni** bir sohbet açıp "Notlarım nerede ve Galaxy Vault derslerim neler?" diye sor.

`@` ile başlayan satır önemli: Claude Code o dosyayı her sohbetin başında kendisi okur, derslerin her projede geçerli olmasını bu sağlar. Hafıza ekranı ve [canlı ışıklar](#claudeun-kullandığı-not-ışıldar) için ayar gerekmez.

Claude kullanmadan da normal bir not programı olarak çalışır.

## Kısayollar

| Tuş | İş |
|---|---|
| `Ctrl+K` | Her yerde ara |
| `Ctrl+F`, `Ctrl+H` | Notun içinde bul, bul ve değiştir |
| `Enter`, `Shift+Enter` | Bulunanlarda sonraki, önceki |
| `Alt+Enter` | Bulunanların hepsini birden seç |
| `Ctrl+N` | Yeni not |
| `Ctrl+Shift+N` | Claude'a bırak |
| `Ctrl+1` … `Ctrl+5` | İşaretler, Kararlar, Hafıza, Geçmiş, Harita |
| `Ctrl+B`, `Ctrl+I` | Kalın, eğik |
| `F2`, `Delete` | Listede seçili notun adını değiştir, sil |
| `Boşluk`, `←`, `→` | Videoda oynat ya da durdur, kare kare ilerle |

## Gizlilik

Hesap yok, sunucu yok. Program internete bağlanmaz, notlardaki web adresleri kendi tarayıcında açılır. Bütün notlar, ayarlar ve geçmiş senin bilgisayarındaki klasörde durur. Bu depodaki görüntülerin hepsi uydurma notlarla çekildi.

## Katkı

Herkes geliştirebilir. Bir hata bulduysan ya da bir fikrin varsa [konu aç](https://github.com/Cmeglny/galaxy-vault/issues). Kod göndermek istersen:

1. Depoyu kendi hesabına çatalla (**Fork**) ve değişikliğini orada yap.
2. `npm test` ve dokunduğun yerin kullanım testini çalıştır.
3. Ne değiştiğini ve nedenini anlatan bir **pull request** aç.

İki şeye dikkat: kullanıcının not dosyalarına dokunan her değişikliğin testi olsun, arayüzdeki yazılar sade Türkçe kalsın.

### Kodun düzeni

Electron, CodeMirror 6, three.js ve d3-force ile yazıldı. Arayüz çatısı kullanılmadı.

| Klasör | İçinde ne var |
|---|---|
| `src/ana` | Dosyalar, birleştirme, geçmiş, Claude izleme, pencere |
| `src/ui` | Ekranlar, yazı alanı, 3D görüntüleyici, gökyüzü, harita |
| `src/ortak` | İki tarafın kullandığı işlevler: kendiliğinden bağlama, bağlantı çözme |
| `test` | Birim testleri, gerçek kullanımı deneyen testler, örnek dosyalar |

```powershell
npm run dev                          # derle ve aç
npm test                             # birim testleri
node test/ekran/akis.mjs yazma       # gerçek kullanım: yazma, medya, kayit, canli
node test/ekran/tanitim.mjs 1        # bu sayfadaki görüntüleri yeniden çek: 1, 2, 3
npm run zip                          # indirilen zip paketini hazırla
```

## Lisans

[MIT](LICENSE). Kodu ve çizimleri kullanabilir, değiştirebilir ve paylaşabilirsin. Lisans metnini yanında tutman yeterli.

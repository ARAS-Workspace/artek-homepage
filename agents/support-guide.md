# Destek Rehberi: içerik nasıl kurulur, neden eskir, nasıl güncellenir

Destek Rehberi, şirketlere açık kamu desteklerini ve teşvikleri anlatır. Bir genel bakış ve on bir konu sayfası vardır, hepsi Türkçe ve İngilizcedir. Rehberin kendi bilgisi yoktur: her tutar, oran, süre ve şart bir resmî metinden gelir. O metin değişince sayfa sessizce eskir.

Bu belge rehber güncellenirken açılır. Sonunda karşılaştırılacak bütün kaynaklar bağlantılarıyla yazar.

## İçerik nerede durur

Bütün dosyalar `src/pages/services/consultancy/support-guide` altındadır.

| Dosya                                     | İçinde ne var                                                                                           |
|-------------------------------------------|---------------------------------------------------------------------------------------------------------|
| `_shared/data/topics.json`                | Konular ve sayfaların tarihleri                                                                         |
| `_shared/data/sources.json`               | Bütün resmî kaynaklar ve hangi sayfanın hangisine dayandığı                                             |
| `_shared/data/provisions.json`            | Mevzuattan harfi harfine alınan cümleler                                                                |
| `<konu>/index.<dil>.mdx`                  | Sayfanın metni ve tabloları                                                                             |
| `<konu>/data/faq/data.<dil>.json`         | Sıkça sorulan sorular                                                                                   |
| `<konu>/components`, `_shared/components` | Hesap araçları ve sayfaya özgü parçalar                                                                 |
| `<konu>/meta.json`                        | Arama sonucunda görünen başlık ve açıklama                                                              |
| `tekmer/data/centers.json`                | TEKMER listesi                                                                                          |
| `<konu>/llms.<dil>.txt`                   | Sayfanın düz metni. Elle değiştirilmez, `npm run generate-llms` yazar ve sayfayla birlikte commit'lenir |

## Veri dosyaları nasıl doldurulur

### `topics.json`: konular ve tarihleri

Her konunun grubu, hangi amaca uyduğu, adı ve kapsamı burada yazar. Genel Bakış'taki kartlar bundan çizilir.

**Dikkat edilecek alan `asOf`.** Sayfanın üstündeki "… itibarıyla" tarihidir ve sayfanın kaynaklarının okunduğu günü söyler. Yalnız sayfanın bütün kaynakları yeniden okunduğunda değişir. Tek bir cümle düzeltilince değiştirilirse sayfa olduğundan güncel görünür. Genel Bakış'ın tarihi aynı dosyanın `overview` bölümündedir.

### `sources.json`: kaynaklar

`sources` her kaynağı bir kez tutar, `pages` her sayfanın hangi kaynaklara dayandığını sırasıyla yazar.

```json
"kosgeb-tekmer-directive": {
  "group": "legislation",
  "publisher": { "tr": "KOSGEB", "en": "KOSGEB" },
  "title": { "tr": "Teknoloji Merkezi Destek Programı Yönergesi, Rev. 5, 18.12.2026, m. 4–8, …", "en": "…" },
  "url": "https://webdosya.kosgeb.gov.tr/…"
}
```

| Alan                  | Nasıl doldurulur                                                                                                                                                                                   | Zamanla neden önemli                                                                                                                                                    |
|-----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Kimlik                | Kurum ya da tür başta, kısa ve İngilizce: `law-5746`, `kosgeb-tekmer-directive`. Çağrıda dönem de yazar: `tubitak-1501-call-2026-2`                                                                | Metin kaynağa bu adla bağlanır. Kimliğinde yıl, dönem ya da sürüm yazan kaynağın yenisi yeni kimlik alır. Ötekilerde ve uzatılan çağrıda yalnız başlık ve adres değişir |
| `group`               | `legislation` kanun, karar, yönetmelik, tebliğ, genelge, yönerge, uygulama esası. `programs` program sayfası, broşür, sunum. `calls` çağrı ve dönem kılavuzu. `figures` tablo, bülten, liste       | Bilginin ne kadar bağlayıcı olduğunu söyler. Hüküm kartı yalnız ilk gruptan alınabilir                                                                                  |
| `title`               | Belgenin adı, sürümü, sonra rehberin kullandığı maddeler, iki dilde. Sürüm kanunda işlenen son değişikliğin tarihi, yönergede revizyon ve tarih, çağrıda dönem, program sayfasında okunduğu gündür | **Karşılaştırmanın dayanağıdır.** Kurumun bugünkü sürümü başlıktakinden yeniyse kaynak eskimiştir. Maddeler neyin yeniden okunacağını gösterir                          |
| `url`                 | Kurumun kendi adresi                                                                                                                                                                               | Dosyaların çoğunun adresinde tarih vardır. Yeni sürüm çoğu zaman başka adreste çıkar, eskisi yerinde kalır ve değişmemiş görünür                                        |
| `pages` içindeki sıra | Sayfadaki [1], [2] numaralarının sırası                                                                                                                                                            | Araya eklenen ya da çıkarılan kaynak sonrakilerin numarasını kaydırır. Yeni kaynak sona eklenir, eskisinin yerini alan aynı sıraya yazılır                              |

Sayfa listesinde olmayan bir kaynağa atıf yaparsa ya da listesindeki bir kaynağı hiç kullanmazsa `npm run generate-llms` hata verip durur. Kullanılmayan kaynağı yalnız bu komut yakalar.

### `provisions.json`: hüküm kartları

Sayfadaki alıntı kartlarının metnidir. Kart, sonucu sözcüklere bağlı olan kurallarda kullanılır: bir sınır, bir süre, kolay yanlış okunan bir şart.

| Alan              | Nasıl doldurulur                                                        | Zamanla neden önemli                                                                                                                                         |
|-------------------|-------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `source`          | `sources.json` içindeki kimlik                                          | Mevzuat değişince bu kaynağa bağlı **bütün** kartlar yeniden okunur, bir kısmı yalnız sorulardadır                                                           |
| `where`           | Metnin adı ve maddesi, iki dilde                                        | Değişiklikte madde numarası kayabilir                                                                                                                        |
| `quote`           | Resmî metinden harfi harfine, Türkçe. Yazımı ve noktalaması düzeltilmez | Ziyaretçi sözü kaynağında arayabilir. Kartın altındaki açıklama ve sorunun cevabı bu sözcükleri tırnak içinde tekrar eder, alıntı değişince onlar da değişir |
| `before`, `after` | Alıntı cümlenin ortasından başlıyorsa ya da cümle sürüyorsa `true`      | Kart orada "…" gösterir                                                                                                                                      |
| `translation`     | Alıntının İngilizce çevirisi                                            | Alıntıyla birlikte değişir                                                                                                                                   |

**Karttaki tutar güncel olmayabilir.** Bazı kararlar ilk yılın tutarını yazar ve her yıl güncellenmesini öngörür. Karttaki söz doğru kalır ve değiştirilmez, geçerli tutar yanındaki metinde yılıyla yazar.

### `centers.json`: TEKMER listesi

KOSGEB'in il sayfalarından alınır. `read` listenin okunduğu gündür, her ilin `updated` alanı KOSGEB'in o sayfaya yazdığı güncelleme günüdür. Harita, il tablosu ve sayfadaki toplam bu listeden sayılır.

- Bir ilin günü değişince `sources.json` içindeki başlığı da değişir.
- İlin adı haritadakiyle (`public/data/geoData.topojson`) harfi harfine aynı yazılır. `Sirnak` diye yazılan il cümlede, tabloda ve listede sayılır, haritada 0 görünür ve bunu hiçbir denetim yakalamaz.
- Yeni bir il yalnız KOSGEB'in TEKMERLER sayfasındaki haritada görünür. `centers.json` içinde ad sırasındaki yerine yazılır. Ardından `sources.json` içindeki kaydı, `tekmer` listesi, `kosgeb-tekmer-list` başlığındaki il sayısı ve sayfanın iki dilindeki atıf değişir.

### `data/faq`: sorular

Her sorunun üç alanı vardır: `question`, cevabın dayandığı kartın kimliği `provision` ve `answer`. Cevap düz metindir, kaynak numarası taşımaz. Bu yüzden cevapta geçen bir tutar ya da tarih kaynağın kimliğiyle aranınca bulunmaz, ayrıca okunur.

### Hesap araçları

Sınır, oran ve açılıştaki örnek kodun içindeki sabitlerdir. Açıklama metinleri aracın `lang.<dil>.json` dosyasındadır ve yılı ya da okuma gününü söyleyebilir.

| Araç                                   | Sabitler                                                          | Kaynağı                                                                                                                                                     |
|----------------------------------------|-------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `TubitakShareCalculator`               | 1505'in oranları ve üst sınırı                                    | 1505 Uygulama Esasları, TEYDEB limit tablosu                                                                                                                |
| `MarketplaceAdCalculator`              | Reklamda satış payı, oranlar, pazaryeri tanıtımının yıllık sınırı | 5986 sayılı Karar ve genelgesi, e-ihracat limit dosyası. Satış payı aracın açıklamasında ve `src/local/llms/lib/MarketplaceAdCalculator.ts` içinde de yazar |
| `SupportStaffCalculator`               | Personel eşiği ve iki oran                                        | 4691 sayılı Kanun ve Yönetmeliği                                                                                                                            |
| `FteCalculator` (`_shared/components`) | Merkezlerin en az personel sayısı                                 | 5746 sayılı Kanun ve onu değiştiren kararlar. Sayılar Yatırıma Destek belgesinden okunur                                                                    |

Ar-Ge sayfasındaki sektör listesi ve üstünde yazan iki personel sınırı `rd-centers/components/SectorCodes` içindedir.

### Örnek: yeni yılın tablosu çıkınca

Ticaret Bakanlığı yeni yılın e-ihracat üst limitlerini yayımladığında sırasıyla şunlar değişir. Ardından aşağıdaki güncelleme sırasının son iki adımı gelir.

1. **Kaynak kaydı:** `sources.json` içinde yeni yılın kimliğiyle yeni bir kayıt açılır, başlığına yeni yıl, adresine yeni dosya yazılır.
2. **Sayfanın listesi:** `pages` altındaki `export` listesinde eski kimliğin yerine yenisi yazılır. Sıra korunduğu için numaralar kaymaz.
3. **Metin:** `export` sayfasının iki dilinde tablodaki tutarlar, altındaki paragrafta şirketin yıllık toplamı, "… için" yazan yıllar ve eski kimliği taşıyan bütün `<Cite of="…" />` atıfları değişir.
4. **Hesap aracı:** `MarketplaceAdCalculator` içindeki yıllık sınır ve iki dildeki açıklamalarında yazan yıl.
5. **`meta.json`:** oradaki yıl bütün ihracat tutarları içindir, öteki tablolar da yenilenince değişir.
6. **Eski kayıt:** hiçbir sayfada kalmadıysa `sources.json`'dan çıkarılır.

## Sayfadaki parçalar

- **Dört değer:** konunun ilk aranan dört bilgisi. Tek bir çağrının tutarı buraya yazılmaz, çünkü çağrı kapanınca sayfanın en görünür yeri eskir.
- **Uyarı notu:** iki resmî metin ayrışıyor ya da metindeki bir tutar veya atıf eskimiş. Not iki tarafı da yazar. Her güncellemede iki taraf da yeniden okunur, fark kapandıysa not kalkar.
- **Örnek hesap:** kuralın sayıyla gösterimi. Sınır değişince örnek de yeniden hesaplanır, hesap aracı aynı örnekle açılır.
- **Son günü olan cümle:** o günden önce de sonra da doğru kalacak biçimde yazılır. "31 Aralık 2026'ya kadar başvurabilir" ertesi gün yanlış olur. "Son başvuru tarihi 31 Aralık 2026'dır" ve "başvuru dönemi 9 Temmuz–31 Aralık 2026'dır" doğru kalır. Dönem, destekten ilk söz edilen paragrafta ve bütçe tablosundaki satırında yazar.

## Bilgi neden eskir

| Bilgi                            | Neden değişir                                                                                                                | Nasıl anlaşılır                                                                        |
|----------------------------------|------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|
| Yıllık tutar ve üst sınır        | Mevzuat her yıl enflasyona ya da yeniden değerleme oranına göre güncellenmesini öngörür                                      | Tutarın yanında yıl yazar ("2026 için"). Yıl dönünce kurumun yeni tablosu aranır       |
| Çağrı                            | Belli günlerde açılır ve kapanır, her dönem koşulu ve bütçesi değişebilir                                                    | Metindeki kapanış günü geçmiştir ya da kurum yeni çağrı duyurmuştur                    |
| Program sayfası ve limit tablosu | Kurum sürüm belirtmeden aynı adreste değiştirebilir                                                                          | Başlıkta sürüm yerine okuma günü vardır. Atıf yapılan bölüm ya da sekme yeniden okunur |
| Yönerge ve uygulama esası        | Yıl içinde revize edilir                                                                                                     | Revizyon numarası ya da tarihi başlıktakinden büyüktür                                 |
| Kanun, karar, yönetmelik, tebliğ | Değişiklik ayrı bir metinle gelir. Mevzuat Bilgi Sistemi onu asıl metne işler, Resmî Gazete'deki ilk metin olduğu gibi kalır | Mevzuat Bilgi Sistemi'ndeki son değişiklik tarihi ya da Resmî Gazete'de yeni bir metin |
| Süreli teşvik                    | Kanun, karar ya da geçici madde bir son gün koyar                                                                            | "Uygulama süresinin sonu" gibi değerler. Gün geçince, uzatan bir metin yoksa bitmiştir |
| İstatistik ve liste              | Kurum dosyayı yeni sayılarla yeniler                                                                                         | Dosyanın üzerindeki tarih                                                              |

## Düzenli güncelleme gerektirenler

| Veri                                         | Ne zaman                               | Kaynağı                                                                                                                                                                 | Birlikte değişenler                                                                                                                                                                         |
|----------------------------------------------|----------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 9903 sayılı Karar'ın TL tutarları            | Yıl başında                            | `incentive-amounts-2026`. `incentive-note-6` ve `incentive-presentation-v11` da aynı yılın tutarını yazar, yenisi çıkmadıysa Dijital Dönüşüm'ün eşik tablosundan kalkar | Yatırım Teşvik'in alt sınırları ve örneği. Dijital Dönüşüm'ün eşikleri, faiz ve makine desteği tutarları, örneği. Genel Bakış'taki atıf                                                     |
| 5973 ve 5986 sayılı Kararların üst sınırları | Yıl başında                            | `trade-fair-limits-2026`, `trade-branding-design-limits-2026`, `trade-urge-green-limits-2026`, `trade-e-export-limits-2026`                                             | İhracat tabloları, aralarındaki paragraflar, uyarı notundaki örnek, `meta.json`, pazaryeri hesap aracı                                                                                      |
| 10962 sayılı Karar'ın dijital ürün sınırları | Yıl başında                            | Karar ve genelgesi ilk yılın tutarını yazar. Yenisi Ticaret Bakanlığı'nın sitesinde ilan edilir, kaynaklarda henüz böyle bir tablo yoktur                               | İhracat sayfasında dijital ürün ve marka programı paragrafları                                                                                                                              |
| KOSGEB'in yıllık üst limiti                  | Yıl başında                            | `kosgeb-tekmer`, `kosgeb-segem`                                                                                                                                         | TEKMER tablosu, kat hesabı, Performans ve taksit örnekleri. KOSGEB sayfasında SEGEM satırı ve uyarı notu                                                                                    |
| Sigorta primi teşvikleri                     | Yıl başında ve broşür yenilenince      | `sgk-incentives`                                                                                                                                                        | Ar-Ge, Tasarım, Teknoloji Geliştirme Bölgeleri ve TEKMER'in prim cümleleri, TEKMER'in örnek hesabı                                                                                          |
| TEYDEB üst sınırları                         | Yıl başında, yıl içinde de değişebilir | `teydeb-upper-limits`                                                                                                                                                   | TÜBİTAK'ta 1505 ve 1507 değerleri, tablolar, 1505'in metni, örneği, sorusu ve hesap aracı, 1711 notu, raporlama ve ödeme sınırları. Uluslararası Programlar'da 1509, 1709 ve koordinatörlük |
| 1001 ve 1005 üst sınırları                   | Yıl başında                            | `tubitak-1001`, `tubitak-1005`                                                                                                                                          | TÜBİTAK'ın 1001 değeri ve ARDEB tablosu                                                                                                                                                     |
| 1831'in TL sınırı                            | Yılda iki kez                          | `tubitak-1831`, `tubitak-1831-call`                                                                                                                                     | Yeşil dönüşüm tablosu ve uyarı notu. Sınır dolar tutarının karşılığıdır                                                                                                                     |
| Faiz desteği puanı ve anlaşmalı bankalar     | Her denetimde                          | `kosgeb-digital`, `kosgeb-capacity`, `kosgeb-global-competitiveness`                                                                                                    | KOSGEB'in metni ve bütçe tablosu. Dijital Dönüşüm'ün değeri, kredi tablosu, örneği ve sorusu                                                                                                |
| TEKMER listesi                               | Her denetimde                          | `kosgeb-tekmer-list` ve il kayıtları                                                                                                                                    | `centers.json`, il kaynaklarının başlıkları                                                                                                                                                 |
| Merkez ve bölge bültenleri                   | Yılda bir                              | `rd-centers-bulletin`, `design-centers-bulletin`, `zones-bulletin`                                                                                                      | Üç sayfanın istatistik notu. Ar-Ge ve tasarım bültenleri sitenin istatistik sayfalarını da besler                                                                                           |

> [!WARNING]
> Bir tutarı yalnız sayfa metninde aratıp değiştirmek yetmez. Hesap araçlarının sabitleri, soruların cevapları ve örnek hesaplar aynı tutarı ayrı ayrı taşır ve hiçbiri ötekini uyarmaz. Derleme eksik kaynağı yakalar, eski tutarı yakalamaz.
>
> Tersi de olur: aynı rakam başka bir desteğin ya da kapanmış bir çağrının tutarı olabilir. Yanındaki kaynağa bakılmadan toplu değiştirme yapılmaz.
>
> İki dil birlikte değişir. Tutarı, tarihi ya da kaynak başlığı yalnız bir dilde değişen sayfa bütün denetimlerden geçer.

## Kontrol takvimi

Genel denetim yılda iki kez, ocak ve temmuz başında yapılır ve "her denetimde" yazan bütün satırları kapsar. Takvimdeki günlerde yalnız o satıra bakılır. Gün gelmeden önce sürenin uzatılıp uzatılmadığına bakılır. Uzatıldıysa yeni tarih yazılır. Uzatılmadıysa son günü olan cümle olduğu gibi kalır, artık sunulmayan desteğin bölümü yeniden yazılır.

| Tarih                        | Sayfa                                                  | Neden                                                                                                                                                                               | Ne yapılır                                                                                                                                                                                             |
|------------------------------|--------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 31 Aralık 2026               | TEKMER                                                 | Önceki programdan geçenler için Kuruluş Desteğinin son başvuru günüdür                                                                                                              | Yönergenin geçici maddesi ve program sayfasındaki sorular okunur                                                                                                                                       |
| 31 Aralık 2026               | KOSGEB                                                 | İş kurmada bir yıl şartını kaldıran geçiş hükmü ve Yapay Zekâ Kredisi'nin başvuru dönemi biter                                                                                      | Girişimci yönergesi ve KOSGEB duyuruları okunur. Kredi kapandıysa bölümü, bütçe satırı, sorusu ve `meta.json` değişir                                                                                  |
| 1 Ocak 2027                  | İhracat                                                | Desteği ihracatın yarısıyla sınırlayan iki kural başlar: Marka ve TURQUALITY® başvurularında toplam ihracat, e-ihracat faaliyetlerinde e-ihracat değeri esas alınır                 | İki genelgeye ayrı ayrı bakılır                                                                                                                                                                        |
| Ocak 2027                    | Uluslararası Programlar                                | Eurostars'ın 12. çağrısı açıldı, buna bağlı 1709 ulusal çağrısı beklenir                                                                                                            | TÜBİTAK duyurusu aranır, "Türkiye başvurusu" bölümü yeni çağrıdan yazılır                                                                                                                              |
| 7 ve 11 Ocak 2027            | TÜBİTAK                                                | 1832 çağrısının ön kaydı ve kendisi kapanır                                                                                                                                         | Uzatma ve yeni çağrı aranır                                                                                                                                                                            |
| Ocak–Şubat ve Temmuz–Ağustos | TÜBİTAK                                                | 1501 ve 1507 başvuruları çoğunlukla bu aylarda alınır                                                                                                                               | Son çağrıya bağlı bütün satırlar, not ve paragraflar yeni duyurudan yazılır                                                                                                                            |
| 31 Ocak 2027                 | KOSGEB                                                 | Yeşil Sanayi çağrısının proje başvurusu biter, projeler 1 Nisan'da başlar                                                                                                           | Çağrı paragrafı geçmiş zamana geçer                                                                                                                                                                    |
| 12 Şubat ve 9 Nisan 2027     | Yatırım Teşvik                                         | Teknoloji Hamlesi çağrısının ön ve kesin başvurusu biter                                                                                                                            | Çağrı planı okunur. Metin, tablo ve sorular birlikte değişir                                                                                                                                           |
| 3 ve 4 Mart 2027             | Uluslararası Programlar                                | 1509 kapsamındaki Türkiye–İspanya çağrısı ve Eurostars'ın 12. çağrısı kapanır                                                                                                       | Cümleler geçmiş zamana geçer, yeni çağrı ve ölçütleri aranır                                                                                                                                           |
| 10 Mayıs 2027                | Uluslararası Programlar                                | 1709'un 2026/2 çağrısında ikinci aşama başvurusu biter                                                                                                                              | Bölüm geçmiş zamana geçer                                                                                                                                                                              |
| 31 Aralık 2027               | Ar-Ge, Tasarım, Teknoloji Geliştirme Bölgeleri         | İmalat sektöründeki 5 puanlık prim indirimi bu güne kadardır. Süreyi 24.12.2026 tarihli [12145 sayılı Karar](https://www.resmigazete.gov.tr/eskiler/2026/12/20261224-17.pdf) uzattı | Cumhurbaşkanı'nın uzatma yetkisi de bu gün biter. Sonrası için 5510 sayılı Kanun'un geçici 108. maddesinde değişiklik aranır. İndirim biterse üç sayfadaki "imalat sektöründe 5 puanlık" ifadesi çıkar |
| 2027 sonu                    | Uluslararası Programlar                                | Ufuk Avrupa'nın 2021–2027 dönemi biter                                                                                                                                              | Sayfadaki 2028–2034 önerisinin kabul edilip edilmediğine bakılır                                                                                                                                       |
| 31 Aralık 2028               | Ar-Ge, Tasarım, Teknoloji Geliştirme Bölgeleri, TEKMER | 5746 sayılı Kanun'un, 4691 sayılı Kanun'daki istisnaların ve 6652 sayılı Karar'daki ilave indirimin süresi biter                                                                    | Her biri ayrı uzatılabilir, üçü de aranır                                                                                                                                                              |
| 31 Aralık 2030               | Yatırım Teşvik, Dijital Dönüşüm                        | 9903 sayılı Karar'a göre müracaatların son günüdür                                                                                                                                  | Karar'daki değişiklik aranır                                                                                                                                                                           |

**Günü belli olmayanlar.** Şu programların yeni çağrısı her denetimde aranır: TÜBİTAK 1001, 1707, 1709, 1711, 1832 ve 1833, Eureka Network, Eurostars koordinatörlük desteği, KOSGEB Kapasite Geliştirme, Küresel Rekabetçilik, İstihdamı Koruma, Yeşil Sanayi, İş Geliştirme ve Yapay Zekâ Kredisi, TEKMER Hızlandırma, Teknoloji Hamlesi, SERKA'nın teknik destek programı.

**Örnek tarihler.** Soruların cevaplarındaki "10 Ocak 2027'de yapılan bir başvuruda …" gibi tarihler son gün değildir. Hesap doğru kalır, istenirse ileri alınır.

> [!NOTE]
> Takvim 28 Aralık 2026'da sayfalardan çıkarıldı. Günü geçen satır iş bitince silinir. Sayfaya yeni bir çağrı ya da süre girince satırı eklenir.

## Güncelleme sırası

1. **Kaynağı oku.** Aşağıdaki listeden konunun kaynakları açılır ve başlıktaki sürümle karşılaştırılır. Dosyanın yenisi çoğu zaman başka adrestedir, kurumun program, mevzuat ya da duyuru sayfasında aranır. TEYDEB limit tablosu ve yıl içinde bakanlık bültenleri aynı adreste yenilenebilir, yeniden indirilir.
2. **Farkın anlamına bak.** Yalnız düzen ya da sözcük değiştiyse sayfa değişmez. Tutar, oran, süre, tarih ya da şart değiştiyse metin değişir. Madde numarası kaydıysa kartın yeri, kaynak başlığı ve maddeyi anan cümleler değişir. Kaynak açılmıyorsa cümle olduğu gibi kalır ve okunamadığı not edilir.
3. **Bilginin geçtiği her yeri bul.** Önce kaynağın kimliğiyle aranır. Sonra kimlik taşımayan yerlere bakılır: sorular, hesap araçları, `meta.json`. Aynı tutar `2.300.000`, `2,300,000`, `2300000`, `2_300_000` ya da "2,3 milyon" biçiminde yazılabilir.
4. **Kapanan çağrıyı geçmiş zamana al.** Yenisi açılana kadar tarihiyle örnek olarak kalır. Yenisi açılınca bölüm yeni çağrının metninden yazılır, eski koşullar taşınmaz.
5. **Kaydı yenile.** `sources.json` içindeki başlık ve adres, `provisions.json` içindeki alıntı, çeviri ve madde. Sayfanın bütün kaynakları okunduysa `topics.json` içindeki tarih. TEYDEB tablosunun okunduğu gün TÜBİTAK ve Uluslararası Programlar sayfalarında, bir soruda ve 1505 aracında da yazar.
6. **Bu belgeyi yenile:** bağlantı, takvim satırı, kimlik.
7. **Düz metinleri yaz:** `npm run generate-llms`.

Personel sınırları ve teşvik oranları rehberin dışında `center-setup` sayfasında, programlara kimin başvurabileceği `project` sayfasında da yazar. Rehberde değişen bilgi oralarda da aranır.

## Karıştırılan ifadeler

- **Proje bütçesi, destek, çağrı bütçesi:** projenin maliyeti, kurumun katkısı, çağrıdaki bütün projelere ayrılan kaynak.
- **Geri ödemesiz, geri ödemeli, faiz desteği:** birincisi hibedir, ikincisini işletme geri öder. Üçüncüsünde krediyi banka verir, kurum faizin bir kısmını karşılar.
- **Puan:** faizde, primde ve destek oranında yüzde puanıdır. Başvuru değerlendirmesinde nottur.
- **TZE (tam zaman eşdeğer):** kişi sayısı değil, Ar-Ge ya da tasarım işine ayrılan çalışma süresidir.
- **Teknoloji Hamlesi Programı:** Teknoloji Odaklı Sanayi Hamlesi Programı ile aynıdır. Adı değişti, kurumların kendi sitelerinde eski ad geçebilir.

## Konular ve kaynakları

Her kaynak bir kez yazar, sonunda `sources.json` içindeki kimliğiyle. Bir konu güncellenirken kendi listesiyle birlikte ortak listede o sayfanın adını taşıyan kaynaklar da okunur.

### Ortak kaynaklar

Birden çok sayfanın dayandığı kaynaklardır. Biri değişince yanında yazan sayfaların hepsine bakılır.

- [30.05.2025, 9903 sayılı Yatırımlarda Devlet Yardımları Hakkında Karar](https://www.resmigazete.gov.tr/eskiler/2025/05/20250530-2.pdf) · Resmî Gazete · `decision-9903` · Genel Bakış, Yatırım Teşvik Sistemi, Dijital Dönüşüm Destekleri
- [5973 sayılı İhracat Destekleri Hakkında Karar, 07.03.2026 değişikliği işlenmiş metin](https://ticaret.gov.tr/data/69afdacb269de120c032b73a/5973%20Say%C4%B1l%C4%B1%20Karar.pdf) · Ticaret Bakanlığı · `decision-5973` · Genel Bakış, İhracat Destekleri
- [1505 Uygulama Esasları, Mart 2026](https://tubitak.gov.tr/sites/default/files/2026-03/1505_uygulama_esaslari_29.12.2025_77YK_05.03.2026_907659_baskanlik_oluru_islenmis_hali.pdf) · TÜBİTAK · `tubitak-1505-rules` · Genel Bakış, TÜBİTAK Destekleri
- [5746 sayılı Kanun, 21.05.2026 tarihli ve 7582 sayılı Kanun değişikliği işlenmiş metin](https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatNo=5746&MevzuatTertip=5&MevzuatTur=1) · Mevzuat Bilgi Sistemi · `law-5746` · Ar-Ge Merkezleri, Tasarım Merkezleri, Teknoloji Geliştirme Bölgeleri, Teknoloji Merkezleri (TEKMER)
- [Araştırma, Geliştirme ve Tasarım Faaliyetlerinin Desteklenmesine İlişkin Uygulama ve Denetim Yönetmeliği, Resmî Gazete 10.08.2016, 25.08.2022 değişikliği işlenmiş metin](https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatNo=22741&MevzuatTertip=5&MevzuatTur=7) · Mevzuat Bilgi Sistemi · `regulation-5746` · Ar-Ge Merkezleri, Tasarım Merkezleri, Teknoloji Merkezleri (TEKMER)
- [10.01.2023, sayı 32069, 6652 sayılı Cumhurbaşkanı Kararı](https://www.resmigazete.gov.tr/eskiler/2023/01/20230110-2.pdf) · Resmî Gazete · `decision-6652` · Ar-Ge Merkezleri, Tasarım Merkezleri
- [3065 sayılı Katma Değer Vergisi Kanunu, 24.06.2026 tarihli ve 7587 sayılı Kanun değişikliği işlenmiş metin](https://www.mevzuat.gov.tr/MevzuatMetin/1.5.3065.htm) · Mevzuat Bilgi Sistemi · `law-3065` · Ar-Ge Merkezleri, Tasarım Merkezleri, Teknoloji Geliştirme Bölgeleri
- [1509 Uygulama Esasları, 05.03.2026 tarihli Başkanlık Olur’u ile işlenmiş metin](https://tubitak.gov.tr/sites/default/files/2026-03/05.03.2026_tarihli_Baskanlik_Olur_u_77YK_Yetki_1509_islenmis_hali.pdf) · TÜBİTAK · `tubitak-1509-rules` · TÜBİTAK Destekleri, Uluslararası Programlar
- [1511 Uygulama Esasları, 27.11.2026 tarihli metin](https://tubitak.gov.tr/sites/default/files/2026-11/1511_10_YK_BaskanlikOlur_u_27.11.2026_1043556_sayili_islenmis_hali.pdf) · TÜBİTAK · `tubitak-1511-rules` · TÜBİTAK Destekleri, Yatırım Teşvik Sistemi
- [KOBİ Dijital Dönüşüm Destek Programı Yönergesi, Rev. 06, 09.10.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/KOB%C4%B0%20Dijital%20Donusum%20DP/2026/2026.10.09/KOBI%CC%87DijitalDo%CC%88nu%CC%88s%CC%A7u%CC%88mDestekProgram%C4%B1Yo%CC%88nergesi.pdf) · KOSGEB · `kosgeb-digital-directive` · KOSGEB Destekleri, Dijital Dönüşüm Destekleri
- [Stratejik Ürün Destek Programı Yönergesi, Rev. 04, 06.05.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/Stratejik%20Urun/2026/2026.05.06/Stratejik_%C3%9Cr%C3%BCn_Destek_Program%C4%B1_Y%C3%B6nergesi.pdf) · KOSGEB · `kosgeb-strategic-product-directive` · KOSGEB Destekleri, Yatırım Teşvik Sistemi
- [YÖNDE - Yönderlik ve Değerlendirme Destek Programı Yönergesi, Rev. 5, 09.10.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/YONDE/2026/2026.10.12/YO%CC%88NDE_-_Yo%CC%88nderlik_ve_Deg%CC%86erlendirme_Destek_Program%C4%B1_Yo%CC%88nergesi_12.10.2026.pdf) · KOSGEB · `kosgeb-yonde-directive` · KOSGEB Destekleri, Dijital Dönüşüm Destekleri
- [09.07.2025, Teknoloji Odaklı Sanayi Hamlesi Programı Uygulama Usul ve Esasları Tebliğinde Değişiklik Yapılmasına Dair Tebliğ](https://www.resmigazete.gov.tr/eskiler/2025/07/20250709-14.htm) · Resmî Gazete · `technology-initiative-amendment-2025` · KOSGEB Destekleri, Yatırım Teşvik Sistemi
- [1505 Üniversite-Sanayi İşbirliği Destek Programı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1505-universite-sanayi-isbirligi-destek-programi) · TÜBİTAK · `tubitak-1505` · Genel Bakış, TÜBİTAK Destekleri
- [9903 sayılı Karar’da TL tutarlarının güncellenmesi, 1 Ocak 2026](https://www.sanayi.gov.tr/assets/pdf/destek-tesvikler/YTSKarardaYerAlanTLCinsindekiTutarlarinGuncellenmesi.pdf) · Sanayi ve Teknoloji Bakanlığı · `incentive-amounts-2026` · Genel Bakış, Yatırım Teşvik Sistemi, Dijital Dönüşüm Destekleri
- [KOBİ Dijital Dönüşüm Destek Programı, program sayfası](https://www.kosgeb.gov.tr/site/tr/genel/destekdetay/9144/kobi-dijital-donusum-destek-programi) · KOSGEB · `kosgeb-digital` · Genel Bakış, KOSGEB Destekleri, Dijital Dönüşüm Destekleri
- [Ar-Ge ve Tasarım Merkezlerine Yönelik Teşvikler, 28.08.2023](https://yatirimadestek.gov.tr/pdf/assets/upload/dosyalar/detay_arge_ve_tasarim_merkezleri_destegi.pdf) · Yatırıma Destek · `centers-guide-2023` · Ar-Ge Merkezleri, Tasarım Merkezleri
- [Sigorta Primi Teşvikleri 2026, 03.08.2026 tarihli dosya](https://www.sgk.gov.tr/Download/DownloadFile?f=bffda8a4-202a-4af5-b1c4-d645f4f69aab.pdf&d=de85036d-ef64-49f1-834c-916a79f1a923) · SGK · `sgk-incentives` · Ar-Ge Merkezleri, Tasarım Merkezleri, Teknoloji Geliştirme Bölgeleri, Teknoloji Merkezleri (TEKMER)
- [1509 Uluslararası Sanayi Ar-Ge Projeleri Destekleme Programı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/uluslararasi-ortakli-destek-programlari/1509-tubitak-uluslararasi-sanayi-ar-ge-projeleri-destekleme-programi) · TÜBİTAK · `tubitak-1509` · TÜBİTAK Destekleri, Uluslararası Programlar
- [1511 Öncelikli Alanlar Araştırma Teknoloji Geliştirme ve Yenilik Projeleri Destekleme Programı (Teknoloji Odaklı Sanayi Hamlesi Programı), program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1511-tubitak-oncelikli-alanlar-arastirma-teknoloji-gelistirme-ve-yenilik-p-d-pteknoloji-odakli-sanayi-hamlesi-programi) · TÜBİTAK · `tubitak-1511` · TÜBİTAK Destekleri, Yatırım Teşvik Sistemi
- [Mali Rapor Hazırlama Kılavuzu, sürüm 01.04, 23.03.2026](https://tubitak.gov.tr/sites/default/files/2026-04/Mali_Rapor_Hazirlama_Kilavuzu.pdf) · TÜBİTAK TEYDEB · `teydeb-financial-report-guide` · TÜBİTAK Destekleri, Uluslararası Programlar
- [Stratejik Ürün Destek Programı, program sayfası](https://www.kosgeb.gov.tr/site/tr/genel/destekdetay/6492) · KOSGEB · `kosgeb-strategic-product` · KOSGEB Destekleri, Yatırım Teşvik Sistemi
- [YÖNDE - Yönderlik ve Değerlendirme Destek Programı, program sayfası](https://www.kosgeb.gov.tr/site/tr/genel/destekdetay/9165/yonde-yonderlik-ve-degerlendirme-destek-programi) · KOSGEB · `kosgeb-yonde` · KOSGEB Destekleri, Dijital Dönüşüm Destekleri
- [1709-EUREKA-EUROSTARS 2026/2, Eurostars-3 Programı Ulusal Çağrı Duyurusu](https://tubitak.gov.tr/sites/default/files/2026-09/1709-EUREKA-EUROSTARS_CAGRI_DUYURUSU_20262.pdf) · TÜBİTAK · `tubitak-1709-call-2026-2` · Genel Bakış, Uluslararası Programlar
- [Destek programları ve çağrıları üst limitleri (Excel), 22.12.2026’da alınan sürüm](https://tubitak.gov.tr/sites/default/files/2024-03/teydeb_destek_programlari_ve_cagrilari_ust_limitleri.xlsx) · TÜBİTAK TEYDEB · `teydeb-upper-limits` · TÜBİTAK Destekleri, Uluslararası Programlar

### Ar-Ge Merkezleri ve Tasarım Merkezleri

`rd-centers`, `design-centers`

| Dikkat edilecek                         | Neden                                                                                                                                                                                                                            |
|-----------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| En az personel sayısı ve sektör listesi | Kanun'daki sayıyı Cumhurbaşkanı kararı değiştirebilir, Ar-Ge kartındaki sayı bu yüzden sayfadaki sınırdan farklıdır. Kararların kendisi kaynaklarda yoktur, sayılar Yatırıma Destek belgesinden okunur. Yeni karar ayrıca aranır |
| Girişim sermayesi yükümlülüğü (Tasarım) | Cumhurbaşkanı kararıyla değişebilir. Karar Kanun'un metnine işlenmez, dipnot yalnız sayısını verir. Kararın kendisi de okunur                                                                                                    |
| Kanun ile Yönetmelik arasındaki fark    | Kanun'daki 40 kat sınırı Yönetmelik'te yoktur. Sınır girince uyarı notu kalkar. Girmezse nottaki tarih yenilenir, Yönetmelik'e bağlı kartlar yine okunur                                                                         |
| İstatistik notu                         | Bülten yenilenince ay ve sayfa numaraları değişir. Ar-Ge'de patent toplamındaki fark yeniden hesaplanır                                                                                                                          |

- [Ar-Ge merkezleri, 30 Kasım 2026](https://www.sanayi.gov.tr/assets/pdf/istatistik/ArGeMerkeziIstatistik2026.pdf?1778371200050=) · Sanayi ve Teknoloji Bakanlığı · `rd-centers-bulletin`
- [Tasarım merkezleri, 30 Kasım 2026](https://www.sanayi.gov.tr/assets/pdf/istatistik/TasarimMerkezi2026.pdf?1781209675984=) · Sanayi ve Teknoloji Bakanlığı · `design-centers-bulletin`

### Teknoloji Geliştirme Bölgeleri

`technology-development-zones`

| Dikkat edilecek                      | Neden                                                                                                                                                                                    |
|--------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| İstisnaların son günü                | Kazanç ve ücret 4691 sayılı Kanun'un geçici maddesinde ayrı fıkralardadır, prim desteği 5746 sayılı Kanun'dadır. Yazılımda KDV istisnasının kendi günü yoktur, kazanç istisnasıyla biter |
| Girişim sermayesi yükümlülüğü        | Tasarım Merkezleri'ndeki gibi, dipnottaki karar da okunur                                                                                                                                |
| Kanun ile Yönetmelik arasındaki fark | Aynı 40 kat sınırı, bu kez 4691 sayılı Kanun'un Yönetmeliğinde yoktur                                                                                                                    |

- [4691 sayılı Kanun, 20.07.2025 tarihli ve 7555 sayılı Kanun değişikliği işlenmiş metin](https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatNo=4691&MevzuatTertip=5&MevzuatTur=1) · Mevzuat Bilgi Sistemi · `law-4691`
- [Teknoloji geliştirme bölgeleri, Kasım 2026](https://www.sanayi.gov.tr/assets/pdf/istatistik/TGBIstatistikiBilgiler2026.pdf?1784628899286=) · Sanayi ve Teknoloji Bakanlığı · `zones-bulletin`
- [Teknoloji Geliştirme Bölgeleri Uygulama Yönetmeliği, Resmî Gazete 10.08.2016, 27.03.2025 değişikliği işlenmiş metin](https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatNo=22742&MevzuatTertip=5&MevzuatTur=7) · Mevzuat Bilgi Sistemi · `regulation-4691`

### Teknoloji Merkezleri (TEKMER)

`tekmer`

| Dikkat edilecek                             | Neden                                                                                                                 |
|---------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Hızlandırma çağrısı                         | Sayfadaki çağrı kapanmış bir dönemin örneğidir. İçindeki tutar o döneme aittir, yıllık limitle birlikte değiştirilmez |
| Program sayfası ile yönerge arasındaki fark | KOSGEB sorularını düzeltirse uyarı notu kalkar                                                                        |
| Kanun ile Yönetmelik arasındaki fark        | Ar-Ge ve Tasarım sayfalarındaki notun aynısıdır                                                                       |

- [Teknoloji Merkezi Destek Programı Yönergesi, Rev. 5, 18.12.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/TKENOLOJ%C4%B0%20MERKEZ%C4%B0%20DP/2026.12.17/Teknoloji_Merkezi_Destek_Program%C4%B1_Yo%CC%88nergesi.pdf) · KOSGEB · `kosgeb-tekmer-directive`
- [Teknoloji Merkezi Destek Programı, program sayfası](https://www.kosgeb.gov.tr/site/tr/genel/destekdetay/9297/teknoloji-merkezi-destek-programi) · KOSGEB · `kosgeb-tekmer`
- [2026-01 COP31 Hızlandırma Çağrısı, 09.08.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/Haber/2026/2026-01_COP31_H%C4%B1zland%C4%B1rma_%C3%87a%C4%9Fr%C4%B1s%C4%B1_09_08_2026.pdf) · KOSGEB · `kosgeb-tekmer-call-2026-01`
- [TEKMERLER sayfası, Türkiye haritası](https://www.kosgeb.gov.tr/site/tr/genel/tekmerlerimiz) · KOSGEB · `kosgeb-tekmer-list`
- KOSGEB il listeleri (`kosgeb-tekmer-<il>`): [Ankara](https://www.kosgeb.gov.tr/site/tr/genel/detay/9346/ankara), [Antalya](https://www.kosgeb.gov.tr/site/tr/genel/detay/9350/antalyadaki-tekmerler), [Bitlis](https://www.kosgeb.gov.tr/site/tr/genel/detay/9348/bitlisteki-tekmerler), [Bursa](https://www.kosgeb.gov.tr/site/tr/genel/detay/9392/bursa), [Eskişehir](https://www.kosgeb.gov.tr/site/tr/genel/detay/9495/eskisehir), [Gaziantep](https://www.kosgeb.gov.tr/site/tr/genel/detay/9511/gaziantep), [Kayseri](https://www.kosgeb.gov.tr/site/tr/genel/detay/9510/kayseri), [Kilis](https://www.kosgeb.gov.tr/site/tr/genel/detay/9447/kilis), [Tekirdağ](https://www.kosgeb.gov.tr/site/tr/genel/detay/9349/tekirdagdaki-tekmerler), [Yalova](https://www.kosgeb.gov.tr/site/tr/genel/detay/9351/yalovadaki-tekmerler), [İstanbul](https://www.kosgeb.gov.tr/site/tr/genel/detay/9345/istanbuldaki-tekmerler), [İzmir](https://www.kosgeb.gov.tr/site/tr/genel/detay/9347/izmirdeki-tekmerler), [Şırnak](https://www.kosgeb.gov.tr/site/tr/genel/detay/9352/sirnak)

### TÜBİTAK Destekleri

`tubitak`

| Dikkat edilecek     | Neden                                                                                                                         |
|---------------------|-------------------------------------------------------------------------------------------------------------------------------|
| 1501 ve 1507        | Ek puan ve 1501'in destek sınırı her çağrının duyurusundadır. 1507'nin bütçe sınırı program sayfasında ve limit tablosundadır |
| 1831                | Sürekli açıktır, takvimde görünmez. Kapanış duyurusu ayrıca aranır                                                            |
| 1511 oranları       | Program sayfası ile uygulama esasları farklı söyler. Aynı uyarı notu Yatırım Teşvik sayfasında da vardır                      |
| Öteki uyarı notları | 1501'in başvuru sahibi, 1711'in bütçesi, 1831 ve 1833'ün tutarları, fizibilite raporunun sınırı                               |

1832 ve 1707'nin aşağıda yalnız çağrı dosyası vardır. Yenileri [ulusal destek programları](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari) sayfasında aranır.

- [1501 Uygulama Esasları, 29.12.2025 tarihli 77 YK değişiklikleri işlenmiş metin](https://tubitak.gov.tr/sites/default/files/2026-01/77_YK_1501_islenmis_hali.pdf) · TÜBİTAK · `tubitak-1501-rules`
- [1515 Uygulama Esasları, 06.03.2026 tarihli 77 YK metni](https://tubitak.gov.tr/sites/default/files/2026-03/1515_Uygulama_Esaslari_77YK_islenmis_0.pdf) · TÜBİTAK · `tubitak-1515-rules`
- [1707 Sipariş Ar-Ge 2026-3 çağrı duyurusu, süre uzatımlı metin](https://tubitak.gov.tr/sites/default/files/2026-11/Siparis_Ar-Ge_2026-3_Cagri_Dokumani-sure_uzatimi.pdf) · TÜBİTAK · `tubitak-1707-call-2026-3`
- [1711 Yapay Zekâ Ekosistem 2026 güncel çağrı metni](https://tubitak.gov.tr/sites/default/files/2026-09/1711_YZE_2026_Cagri_Metni_Guncel.pdf) · TÜBİTAK · `tubitak-1711-call-2026`
- [1831 Yeşil İnovasyon Teknoloji Mentörlük Çağrısı, çağrı sayfası](https://tubitak.gov.tr/tr/destekler/destek/sanayi/ulusal-destek-programlari/cagri-1831-yesil-inovasyon-teknoloji-mentorluk-cagrisi) · TÜBİTAK · `tubitak-1831-call`
- [1832 Sanayide Yeşil Dönüşüm 2026-3 çağrı duyurusu, v2](https://tubitak.gov.tr/sites/default/files/2026-12/1832_2026_3_Cagri_Duyurusu_v2.pdf) · TÜBİTAK · `tubitak-1832-call-2026-3`
- [1833 SAYEM Yeşil Dönüşüm 2026-1 çağrı duyurusu](https://tubitak.gov.tr/sites/default/files/2026-04/1833_SAYEM_Cagri_Duyurusu.pdf) · TÜBİTAK · `tubitak-1833-call-2026-1`
- [1501 Sanayi Ar-Ge 2026 yılı 2. çağrı duyurusu, 13.07.2026 v2](https://tubitak.gov.tr/sites/default/files/2026-07/1501_Sanayi_Ar-Ge_Destek_Programi_2026-2_Proje_Cagri_Metni_13.07.2026_v2.pdf) · TÜBİTAK · `tubitak-1501-call-2026-2`
- [1507 KOBİ Ar-Ge Başlangıç 2026 yılı 2. çağrı duyurusu, 06.11.2026](https://tubitak.gov.tr/sites/default/files/2026-11/1507_KOBI_Ar-Ge_Baslangic_Destek_Programlari_2026-2_Proje_Cagri_Metni_06.11.2026_0.pdf) · TÜBİTAK · `tubitak-1507-call-2026-2`
- [1501 Sanayi Ar-Ge Projeleri Destekleme Programı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1501-tubitak-sanayi-ar-ge-projeleri-destekleme-programi) · TÜBİTAK · `tubitak-1501`
- [1507 KOBİ Ar-Ge Başlangıç Destek Programı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1507-tubitak-kobi-ar-ge-baslangic-destek-programi) · TÜBİTAK · `tubitak-1507`
- [1001 Bilimsel ve Teknolojik Araştırma Projelerini Destekleme Programı, program sayfası](https://tubitak.gov.tr/tr/destekler/akademik/ulusal-destek-programlari/1001-bilimsel-ve-teknolojik-arastirma-projelerini-destekleme-programi) · TÜBİTAK ARDEB · `tubitak-1001`
- [1005 Ulusal Yeni Fikirler ve Ürünler Araştırma Destek Programı, program sayfası](https://tubitak.gov.tr/tr/destekler/akademik/ulusal-destek-programlari/1005-ulusal-yeni-fikirler-ve-urunler-arastirma-destek-programi) · TÜBİTAK ARDEB · `tubitak-1005`
- [1515 Öncül Ar-Ge Laboratuvarları Destekleme Programı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1515-oncul-ar-ge-laboratuvarlari-destekleme-programi) · TÜBİTAK · `tubitak-1515`
- [1602 Patent Destek Programı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1602-tubitak-patent-destek-programi) · TÜBİTAK · `tubitak-1602`
- [1711 Yapay Zekâ Ekosistem Çağrısı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1711-yapay-zeka-ekosistem-cagrisi) · TÜBİTAK · `tubitak-1711`
- [1833 SAYEM Yeşil Dönüşüm Çağrısı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1833-sayem-yesil-donusum-cagrisi) · TÜBİTAK · `tubitak-1833`
- [1833 SAYEM Yeşil Dönüşüm 2026-1 bilgilendirme sunumu, Nisan 2026](https://tubitak.gov.tr/sites/default/files/2026-05/1833_SAYEM_2026_CAGRISI_BILGILENDIRME_WEB_13.04.26_1.pdf) · TÜBİTAK · `tubitak-1833-presentation-2026-1`
- [1831 Yeşil İnovasyon Teknoloji Mentörlük 2024-1 çağrı duyurusu, 15.05.2025 güncellemesi](https://tubitak.gov.tr/sites/default/files/2025-05/1831_2024-1_Cagri_Duyurusu15052025_tarihli_guncelleme_0.pdf) · TÜBİTAK · `tubitak-1831-call-2024-1`
- [1831 Yeşil İnovasyon Teknoloji Mentörlük Çağrısı, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/ulusal-destek-programlari/1831-yesil-inovasyon-teknoloji-mentorluk-cagrisi) · TÜBİTAK · `tubitak-1831`
- [1507 Uygulama Esasları, 25.09.2026 tarihli 84 YK değişiklikleri işlenmiş metin](https://tubitak.gov.tr/sites/default/files/2026-10/1507_UE_25.09.2026_84YK_islenmis_hali_0.pdf) · TÜBİTAK · `tubitak-1507-rules`

### Uluslararası Programlar

`international-programs`

| Dikkat edilecek                           | Neden                                                                                                                                       |
|-------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|
| 1709 ve 1719 ulusal çağrıları             | Uluslararası çağrıya bağlı açılır, ama açılış ve kapanış günleri ondan farklıdır. Uluslararası çağrı açılınca TÜBİTAK'ın duyurusu da aranır |
| 1509'un oranları, bütçe sınırı ve kapsamı | Program sayfası, limit tablosu ve uygulama esasları farklı söyler. Biri düzelirse uyarı notu değişir                                        |
| 1709 ve 1719'un oranları                  | Çağrılar sabit sayı, dayandıkları Yönerge üst sınır yazar. Yeni çağrı üst sınır yazarsa uyarı notları kalkar                                |

- [(AB) 2021/695 sayılı Ufuk Avrupa Tüzüğü, 24.12.2025 tarihli İngilizce konsolide metin](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02021R0695-20251224) · EUR-Lex · `regulation-eu-2021-695`
- [1719 Eureka Network 2026 Afetlere Dayanıklılık, Müdahale ve İyileştirme Ulusal Çağrı Duyurusu](https://tubitak.gov.tr/sites/default/files/2026-06/Eureka_Network_Afetlerde_Direnclilik_Ulusal_Cagri_Metni-2026.pdf) · TÜBİTAK · `tubitak-1719-call-2026-disaster`
- [Ufuk Avrupa 2026–2027 Çalışma Programı Genel Ekleri, 29.09.2026](https://ec.europa.eu/info/funding-tenders/opportunities/docs/2021-2027/horizon/wp-call/2026-2027/wp-15-general-annexes_horizon-2026-2027_en.pdf) · Avrupa Komisyonu · `ec-horizon-general-annexes-2026-2027`
- [Eurostars-3 11. çağrı sayfası, Eureka proje platformu](https://myeurekaproject.org/competition/29/overview) · Eureka · `eureka-eurostars-call-11`
- [1709-EUREKA-EUROSTARS 2026 yılı 2. çağrısı duyurusu, 20.07.2026](https://tubitak.gov.tr/tr/duyuru/1709-eureka-eurostars-2026-yili-2-cagrisi-acildi) · TÜBİTAK · `tubitak-1709-call-2026-2-news`
- [Eurostars Koordinatörlük Desteği Programı 2026/2 Ulusal Çağrı Duyurusu](https://tubitak.gov.tr/sites/default/files/2026-06/Eurostars_Koordinatorluk_Destegi_Programi_2026-2_Ulusal_Cagri_Duyurusu.pdf) · TÜBİTAK · `tubitak-eurostars-coordination-call-2026-2`
- [Ufuk Avrupa portalı, Çağrılar / Konu Başlıkları / Fonlama Çeşitleri](https://ufukavrupa.org.tr/tr/basvuru-ve-degerlendirme-sureci/cagrilar-konu-basliklari-fonlama-cesitleri) · TÜBİTAK · `tubitak-horizon-funding-types`
- [1719 Eureka Network Çağrıları, program sayfası](https://tubitak.gov.tr/tr/destekler/sanayi/uluslararasi-ortakli-destek-programlari/1719-eureka-network-cagrilari) · TÜBİTAK · `tubitak-1719`
- [Ufuk Avrupa program sayfası](https://research-and-innovation.ec.europa.eu/funding/funding-opportunities/funding-programmes-and-open-calls/horizon-europe_en) · Avrupa Komisyonu · `ec-horizon-europe`
- [Yenilik Destek Programı Uygulama Esasları Yönergesi, 06.03.2026 tarihli Başkanlık Olur’u ile işlenmiş metin](https://tubitak.gov.tr/sites/default/files/2026-03/Yenilik_Destek_Programi_Uygulama_Esaslari_Yonergesi_77_YK_Baskanlik_Olur_u_islenmis_hali_0.pdf) · TÜBİTAK · `tubitak-innovation-support-directive`
- [EUREKA Programı Kapsamında Proje Konsorsiyumları Oluşturma Amaçlı Seyahat ve Koordinatörlük Desteği Uygulama Esasları, 27.09.2024](https://tubitak.gov.tr/sites/default/files/2024-11/TEYDEB_EUREKA_Esaslari_69_YK_islenmis_hali.pdf) · TÜBİTAK · `tubitak-eureka-coordination-rules`
- [Eurostars-3 12. çağrı sayfası, Eureka proje platformu](https://myeurekaproject.org/competition/31/overview) · Eureka · `eureka-eurostars-call-12`
- [Eureka Network Türkiye–İspanya 2026 yılı çağrısı duyurusu, 26.10.2026](https://tubitak.gov.tr/tr/duyuru/eureka-network-turkiye-ispanya-2026-yili-cagrisi-acildi) · TÜBİTAK · `tubitak-eureka-spain-call-2026`

### KOSGEB Destekleri

`kosgeb`

| Dikkat edilecek                  | Neden                                                                                                                                                                                                |
|----------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Yürürlükten kaldırılan destekler | Kapanan programın sayfası başvuru şartlarıyla yayında kalır, kapanış günü yalnız bu listede yazar. Süren bir programın içinden kaldırılan destek listede yer almaz, yönergenin dipnotlarından okunur |
| Dönemli programlar               | Dönemin koşulu kılavuzda, duyuruda, çağrı metninde ya da takvim formunda yazar. Kapasite Geliştirme'de büyüme hesabının yılları da dönemle değişir                                                   |
| Faiz desteği puanı               | Başkanlık belirler, yönerge değişmeden değişebilir. Geçerli puan program sayfasından, kılavuzdan ya da duyurudan okunur                                                                              |
| KOBİ tanımı                      | Yönetmelikteki parasal sınırlar değişince hangi işletmenin başvurabileceği değişir                                                                                                                   |
| Uyarı notları                    | Küresel Rekabetçilik'in başvuru yolları, YÖNDE'nin şartları, Yapay Zekâ Kredisi, SEGEM'in başlangıç yılı. YÖNDE notu Dijital Dönüşüm'de de vardır                                                    |

- [Küçük ve Orta Büyüklükteki İşletmeler Yönetmeliği, Resmî Gazete 25.05.2023, 07.08.2025 değişikliğiyle](https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatNo=7297&MevzuatTertip=5&MevzuatTur=21) · Mevzuat Bilgi Sistemi · `regulation-sme`
- [İstihdamı Koruma Destek Programı Yönergesi, Rev. 5, 01.05.2026, 2026-1 dönemi](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/%C4%B0stihdam%C4%B1%20Koruma/2026/2026.05.01/%C4%B0stihdam%C4%B1_Koruma_Destek_Program%C4%B1_Y%C3%B6nergesi_.pdf) · KOSGEB · `kosgeb-employment-protection-directive-2026-1`
- [Girişimci Destek Programı Yönergesi, Rev. 16, 06.11.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/Giri%C5%9Fimcilik/2026/2026.10.06/GDP_Yo%CC%88nergesi_%2816%29_%281%29.pdf) · KOSGEB · `kosgeb-entrepreneur-directive`
- [Yapay Zeka Kredi Yönergesi, Rev. 02, 20.10.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/Yapay%20Zeka%20Kredi%20Programi/2026/2026.09.28/Yapay_Zeka_Kredi_Yo%CC%88nergesi_Rev.02.pdf) · KOSGEB · `kosgeb-ai-credit-directive`
- [Kapasite Geliştirme Destek Programı Yönergesi, Rev. 16, 15.11.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/KAPAS%C4%B0TE%20GEL%C4%B0ST%C4%B0RME/2026/2026.10.12/00-Kapasite_Gelis%CC%A7tirme_Destek_Program%C4%B1_Yo%CC%88nergesi_15.11.26-796225.pdf) · KOSGEB · `kosgeb-capacity-directive`
- [İstihdamı Koruma Destek Programı Uygulama Esasları, UE-39/03, 11.04.2025](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/%C4%B0stihdam%C4%B1%20Koruma/2025/2025.04.15/UE-39.02_%C4%B0stihdam%C4%B1_Koruma_Destek_Program%C4%B1_Uygulama_Esaslar%C4%B1.pdf) · KOSGEB · `kosgeb-employment-protection-rules-2025`
- [Yeşil Sanayi Destek Programı, 2026-01 Sanayide Temiz ve Döngüsel Ekonomi Proje Teklif Çağrısı, 16 Kasım 2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/YE%C5%9E%C4%B0L%20SANAY%C4%B0%20DP/2026/Sanayide_Temiz_ve_Do%CC%88ngu%CC%88sel_Ekonomi_Proje_Teklif_C%CC%A7ag%CC%86r%C4%B1s%C4%B1.pdf) · KOSGEB · `kosgeb-green-industry-call-2026-1`
- [Kapasite Geliştirme Destek Programı Başvuru Kılavuzu, Haziran 2026, sürüm 2.0](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/KAPAS%C4%B0TE%20GEL%C4%B0ST%C4%B0RME/2026/Kapasite_Gelis%CC%A7tirme_Destek_Program%C4%B1_Bas%CC%A7vuru_K%C4%B1lavuzu__2.0.pdf) · KOSGEB · `kosgeb-capacity-guide-2026-2`
- [Kapasite Geliştirme Destek Programı Başvuru Kılavuzu, Ağustos 2026, sürüm 2.1](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/KAPAS%C4%B0TE%20GEL%C4%B0ST%C4%B0RME/2026/2026.08.21/Kapasite_Gelis%CC%A7tirme_Destek_Program%C4%B1_Bas%CC%A7vuru_K%C4%B1lavuzu_v2.1.pdf) · KOSGEB · `kosgeb-capacity-guide-2026-3`
- [Girişimci Destek Programı, program sayfası](https://www.kosgeb.gov.tr/site/tr/genel/destekdetay/1231/girisimci-destek-programi) · KOSGEB · `kosgeb-entrepreneur`
- [Sektörel Gelişim Merkezi (SEGEM) Destek Programı, 20 Aralık 2025](https://kosgeb.gov.tr/site/tr/genel/detay/9327/sektorel-gelisim-merkezi-segem-destek-programi) · KOSGEB · `kosgeb-segem`
- [Kapasite Geliştirme Destek Programı, program sayfası](https://www.kosgeb.gov.tr/site/tr/genel/destekdetay/9200/kapasite-gelistirme-destek-programi) · KOSGEB · `kosgeb-capacity`
- [KOBİ Teknolojik Ürün Yatırım (TEKNOYATIRIM) Destek Programı, program sayfası](https://kosgeb.gov.tr/site/tr/genel/destekdetay/6443/kobi-teknolojik-urun-yatirim-teknoyatirim-destek-programi) · KOSGEB · `kosgeb-teknoyatirim`
- [KOSGEB’den Teknoloji Girişimlerine Yapay Zekâ Kredi Programı, 9 Temmuz 2026 tarihli duyuru](https://www.kosgeb.gov.tr/site/tr/genel/detay/9427/kosgebden-teknoloji-girisimlerine-yapay-zek-kredi-programi) · KOSGEB · `kosgeb-ai-credit-news`
- [Küresel Rekabetçilik Destek Programı, program sayfası](https://kosgeb.gov.tr/site/tr/genel/destekdetay/9206) · KOSGEB · `kosgeb-global-competitiveness`
- [Küresel Rekabetçilik Destek Programı 2026 yılı 1. başvuru dönemi duyurusu, 7 Eylül 2026](https://www.kosgeb.gov.tr/site/tr/genel/detay/9476/kobilerin-kuresel-rekabet-gucunu-artiracak-destek-programina-basvurular-basladi) · KOSGEB · `kosgeb-global-competitiveness-call-2026-1`
- [İstihdamı Koruma Destek Programı, program sayfası](https://www.kosgeb.gov.tr/site/tr/genel/destekdetay/9224/istihdami-koruma-destek-programi) · KOSGEB · `kosgeb-employment-protection`
- [Yeşil Sanayi Destek Programı Yönergesi, Rev. 01, 09.12.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/YE%C5%9E%C4%B0L%20SANAY%C4%B0%20DP/2026/Yes%CC%A7il_Sanayi_Destek_Program%C4%B1_Yo%CC%88nergesi.pdf) · KOSGEB · `kosgeb-green-industry-directive`
- [SEGEM Destek Programı Yönergesi, Rev. 02, 13.10.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/SEGEM/2026/2026.10.14/SEGEM_Destek_Program%C4%B1_Yo%CC%88nergesi.pdf) · KOSGEB · `kosgeb-segem-directive`
- [Yürürlükten Kaldırılan Destekler listesi, 22 Aralık 2026’da okunan sürüm](https://www.kosgeb.gov.tr/site/tr/genel/destekler/6530/yururlukten-kaldirilan-destekler) · KOSGEB · `kosgeb-closed-programs`
- [Küresel Rekabetçilik Destek Programı Yönergesi, Rev. 11, 15.11.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/KURESEL%20REKABETC%C4%B0L%C4%B0K/2026/2026.11.23/Ku%CC%88resel_Rekabetc%CC%A7ilik_Destek_Program%C4%B1_Yo%CC%88nergesi.pdf) · KOSGEB · `kosgeb-global-competitiveness-directive`

### Yatırım Teşvik Sistemi

`investment-incentives`

| Dikkat edilecek                | Neden                                                                                                                     |
|--------------------------------|---------------------------------------------------------------------------------------------------------------------------|
| Karar ve tebliğ değişiklikleri | Bölge tablosu, destek süreleri ve müracaatın son günü bunlara bağlıdır. Resmî Gazete'deki ilk metin değişikliği göstermez |
| Teknoloji Hamlesi çağrısı      | Yeni çağrı kendi ürün listesi ve rapor bedelleriyle gelir                                                                 |

- [21.06.2025, 2025/1 sayılı Yatırımlarda Devlet Yardımları Hakkında Kararın Uygulanmasına İlişkin Tebliğ](https://www.resmigazete.gov.tr/eskiler/2025/06/20250621-14.htm) · Resmî Gazete · `incentive-communique-2025-1`
- [Teknoloji Hamlesi Programı Elektronik, Makine ve Yapay Zekâ Teknolojileri Çağrısı Duyurusu, Aralık 2026](https://hamle.sanayi.gov.tr/Files/dokumanlar/EMYZ_CagriDuyurusu2026.pdf) · Sanayi ve Teknoloji Bakanlığı · `technology-initiative-call-emyz-2026`
- [Teknoloji Hamlesi Programı Uygulama Usul ve Esasları Tebliği, 08.05.2026 değişikliği işlenmiş metin](https://hamle.sanayi.gov.tr/Files/dokumanlar/Teknoloji%20Hamlesi%20Program%C4%B1%20Uygulama%20Usul%20ve%20Esaslar%C4%B1%20Tebli%C4%9Fi_2026.pdf) · Sanayi ve Teknoloji Bakanlığı · `technology-initiative-communique`
- [Teknoloji Hamlesi Programı Çağrı Planı sayfası, Elektronik, Makine ve Yapay Zekâ Teknolojileri Çağrısı takvimi](https://www.hamle.gov.tr/Home/CagriPlani) · Sanayi ve Teknoloji Bakanlığı · `technology-initiative-call-plan`
- [Elektronik, Makine ve Yapay Zekâ Teknolojileri Çağrısı Kapsamındaki Öncelikli Ürün Listesi, Aralık 2026](https://hamle.sanayi.gov.tr/Files/dokumanlar/EMYZ_OncelikliUrunListesi2026.pdf) · Sanayi ve Teknoloji Bakanlığı · `technology-initiative-products-emyz-2026`

### Dijital Dönüşüm Destekleri

`digital-transformation`

| Dikkat edilecek          | Neden                                                                                                                                                                    |
|--------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| KOSGEB kredisinin limiti | Yönergede ve program sayfasında yazar. Değişince dört değer, tablo ve KOSGEB sayfası değişir. Örnek hesap KOSGEB'in Excel dosyasından gelir, ancak o yenilenince değişir |
| Eski Karar'a atıf        | KOSGEB yönergesi yürürlükten kalkan bir Karar'ı anar. Yönerge düzelirse uyarı notu kalkar                                                                                |

- [26.07.2024, sayı 32613, Dijital Dönüşüm Destek Programı Uygulama Esaslarına İlişkin Tebliğ](https://www.resmigazete.gov.tr/eskiler/2024/07/20240726-16.htm) · Resmî Gazete · `communique-digital-transformation`
- [Yatırım Teşvik Sistemi sunumu, V11](https://www.sanayi.gov.tr/assets/pdf/destek-tesvikler/YatirimTesvikSistemiSunumuV11.pdf) · Sanayi ve Teknoloji Bakanlığı · `incentive-presentation-v11`
- [Yatırım Teşvik Sistemi notu, 09.03.2026 tarihli dosya](https://www.sanayi.gov.tr/assets/pdf/destek-tesvikler/TesvikSistemiNotu6.pdf) · Sanayi ve Teknoloji Bakanlığı · `incentive-note-6`
- [12.07.2025, sayı 32954, Dijital Dönüşüm Destek Programı Uygulama Esaslarına İlişkin Tebliğde Değişiklik Yapılmasına Dair Tebliğ](https://www.resmigazete.gov.tr/eskiler/2025/07/20250712-5.htm) · Resmî Gazete · `communique-digital-transformation-amendment-2025`
- [KOBİ Dijital Dönüşüm Destek Programı Destek Hesaplama Tablosu, Yönerge Ek-15, Rev. 01, 11.05.2026](https://webdosya.kosgeb.gov.tr/Content/Upload/Dosya/KOB%C4%B0%20Dijital%20Donusum%20DP/2026/2026.05.12/KOB%C4%B0_Dijital_D%C3%B6n%C3%BC%C5%9F%C3%BCm_Destek_Program%C4%B1_Destek_Hesaplama_Tablosu.xlsx) · KOSGEB · `kosgeb-digital-calculation-table`

### İhracat Destekleri

`export`

| Dikkat edilecek              | Neden                                                                                                                                           |
|------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------|
| E-ihracatın yıllık sınırları | Sayfa bu dosyadan dört sınır alır. Üçü tablodadır, şirketin toplamı altındaki paragraftadır. Hesap aracı yalnız pazaryeri tanıtımınınkini taşır |
| Yıllık sınırın süresi        | E-İhracat Genelgesi'nin 13. ve 20. maddeleri farklı söyler. Genelge düzelirse uyarı notu kalkar                                                 |
| Hedef ülke artışı            | Oranı ve ülke listesini Bakanlık belirler, liste değişince hangi giderin artırımlı desteklendiği değişir                                        |

5973 sayılı Karar'ın yeni tabloları "5973 sayılı Karar destek üst limitleri" sayfasından bağlanır. E-ihracat tablosu o sayfada yoktur, Bakanlığın sitesinde ayrıca aranır.

- [5986 sayılı E-İhracat Destekleri Hakkında Karar, 17.01.2026 değişikliği işlenmiş metin](https://ticaret.gov.tr/data/632b13e013b8767974670b91/E-ihracat%20Karar.pdf) · Ticaret Bakanlığı · `decision-5986`
- [27.02.2026, 10962 sayılı Hizmet İhracatının Tanımlanması, Sınıflandırılması ve Hizmet Sektörlerinin Desteklenmesi Hakkında Karar](https://ticaret.gov.tr/data/69a9d756269de18b843851b7/%C3%87er%C3%A7eve%20Karar.pdf) · Ticaret Bakanlığı · `decision-10962`
- [Marka ve TURQUALITY® Desteğine İlişkin Genelge, 30.10.2026](https://ticaret.gov.tr/data/63403c7213b87692b0e3b9d6/Marka%20ve%20TURQUALITY%C2%AE%20Deste%C4%9Fine%20%C4%B0li%C5%9Fkin%20Genelge.pdf) · Ticaret Bakanlığı · `trade-turquality-circular`
- [Hizmet Sektörlerinin Desteklenmesine İlişkin Genelge, 05.03.2026](https://ticaret.gov.tr/data/69abe397269de14590bea074/0.%20Hizmet%20Sekt%C3%B6rlerinin%20Desteklenmesine%20%C4%B0li%C5%9Fkin%20Genelge.pdf) · Ticaret Bakanlığı · `trade-service-sectors-circular`
- [5973 sayılı Karar destek üst limitleri, 08.05.2026](https://ticaret.gov.tr/destekler/ihracat-destekleri/5973-sayili-ihracat-destekleri-hakkinda-karar-destek-ust-limitleri) · Ticaret Bakanlığı · `trade-5973-upper-limits`
- [Destek Yönetim Sistemi (DYS), 22.12.2026 tarihinde okunan sayfa](https://www.ticaret.gov.tr/destekler/destek-yonetim-sistemi-dys) · Ticaret Bakanlığı · `trade-dys`
- [2026 yılı fuar destek üst limitleri, 5973 sayılı Karar m. 7](https://ticaret.gov.tr/data/5c500e9e13b87628e000a0d0/2026%20Destek%20%C3%9Cst%20Limitleri.pdf) · Ticaret Bakanlığı · `trade-fair-limits-2026`
- [E-İhracat Desteklerine İlişkin Genelge, 16.11.2026 değişiklikleriyle](https://ticaret.gov.tr/data/6447baf113b8761694f892bb/E-%C4%B0HRACAT%20DESTEKLER%C4%B0NE%20%C4%B0L%C4%B0%C5%9EK%C4%B0N%20GENELGE%2016.11.2026.pdf) · Ticaret Bakanlığı · `trade-e-export-circular`
- [2026 yılına ilişkin e-ihracat destekleri üst limitleri](https://ticaret.gov.tr/data/632b145a13b8767974670b9a/2026%20Y%C4%B1l%C4%B1na%20%C4%B0li%C5%9Fkin%20E-%C4%B0hracat%20Destekleri%20%C3%9Cst%20Limitleri.xlsx) · Ticaret Bakanlığı · `trade-e-export-limits-2026`
- [E-İhracat Destekleri Rehberi, Mayıs 2026](https://ticaret.gov.tr/data/632b143413b8767974670b97/E-%C4%B0hracat%20Destekleri%20Rehberi.pdf) · Ticaret Bakanlığı · `trade-e-export-guide-2026`
- [Uluslararası Rekabetçiliğin Geliştirilmesi ve Yeşil Dönüşüm Destekleri üst limitleri, 2022–2026](https://ticaret.gov.tr/data/63c0063e13b8763b44f9df24/2026%20Destek%20%C3%9Cst%20Limitleri_Ur-GE%20ve%20Ye%C5%9Fil%20D%C3%B6n%C3%BC%C5%9F%C3%BCm%20Destekleri.pdf) · Ticaret Bakanlığı · `trade-urge-green-limits-2026`
- [Markalaşma ve Tasarım Destekleri üst limitleri, 2022–2026](https://ticaret.gov.tr/data/63c0063e13b8763b44f9df24/Markala%C5%9Fma%20Dairesi%20-%202026%20Destek%20Limitleri.pdf) · Ticaret Bakanlığı · `trade-branding-design-limits-2026`

### Kalkınma Ajansları

`development-agencies`

| Dikkat edilecek      | Neden                                                                                       |
|----------------------|---------------------------------------------------------------------------------------------|
| Teknik destek örneği | Tek bir ajansın kapanmış programıdır. Başka bir ajansa ya da yıla taşımak ayrı bir karardır |

- [Kalkınma Ajansları Proje ve Faaliyet Destekleme Yönetmeliği, Resmî Gazete 08.11.2008, 15.03.2023 değişikliğiyle](https://www.mevzuat.gov.tr/anasayfa/MevzuatFihristDetayIframe?MevzuatNo=12584&MevzuatTertip=5&MevzuatTur=7) · Mevzuat Bilgi Sistemi · `regulation-agency-support`
- [2026 Yılı Teknik Destek Programı Başvuru Rehberi, TRA2/26/TD, 09.02.2026](https://www.serka.gov.tr/assets/upload/dosyalar/2026-yili-teknik-destek-programi-basvuru-rehberi.pdf) · Serhat Kalkınma Ajansı · `serka-technical-support-2026`
- [Bölge Planı sayfası, 22.12.2026](https://www.dogaka.gov.tr/tr/planlama/bolge-plani) · Doğu Akdeniz Kalkınma Ajansı · `dogaka-regional-plan`
- [Güncel Destekler, 22.12.2026 tarihli liste](https://ka.gov.tr/destekler) · Kalkınma Ajansları · `ka-supports`
- [2026 Yılı Ara Faaliyet Raporu](https://www.dogaka.gov.tr/assets/upload/dosyalar/dogaka-2026-ara-faaliyet-raporu-1.pdf) · Doğu Akdeniz Kalkınma Ajansı · `dogaka-interim-report-2026`
- [Kalkınma Planlamasında İstatistiki Bölge Birimleri Sınıflandırması sayfası, 22.12.2026](https://www.serka.gov.tr/kurumsal/kalkinma-ajanslari-hakkinda/kalkinma-planlamasinda-istatistiki-bolge-birimleri-siniflandirmasi/) · Serhat Kalkınma Ajansı · `serka-nuts-table`
- [22.09.2002, sayı 24884, 2002/4720 sayılı Bakanlar Kurulu Kararı](https://www.resmigazete.gov.tr/eskiler/2002/09/20020922.htm) · Resmî Gazete · `decision-2002-4720`
- [Kalkınma Ajansları sayfası, 22.12.2026](https://ka.gov.tr/kalkinma-ajanslari) · Kalkınma Ajansları · `ka-agencies`
- [2026 Yılı Teknik Destek Programı Kapanış İlanı, 02.09.2026](https://www.serka.gov.tr/duyuru/duyurular-2026-yili-teknik-destek-programi-kapanis-ilani/2969) · Serhat Kalkınma Ajansı · `serka-technical-support-2026-closing`

### Genel Bakış

`home`

Yalnız ortak kaynaklara dayanır ve hiçbir tutar yazmaz. Yeni yılın tutar tablosu ya da yeni 1709 çağrısı başka kimlik alınca tablodaki atıf değişir. Konu eklenirse `meta.json` içindeki konu sayısı da değişir.

## Okunması farklı olan kaynaklar

- **9903 ve 6652 sayılı kararlar** Resmî Gazete'de taranmış görüntüdür, içinde metin araması yapılamaz.
- **1831 çağrı sayfasının** başlığında sürüm yoktur, sayfadaki tutar doğrudan okunur.
- **Ufuk Avrupa Tüzüğü** (EUR-Lex) doğrulama isteyebilir, tarayıcıda açılır.

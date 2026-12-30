# ARTEK Homepage

[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL%203.0-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare)](https://workers.cloudflare.com/)

***ARTEK Homepage***, *React* ve *Carbon Design System* ile oluşturulmuş, çoklu dil desteğine sahip modern kurumsal web sitesi projesidir.

🌐 **Canlı Site:** [www.artek.tc](https://www.artek.tc)

---

## 🏗️ Mimari

Tüm sistem üretim (production) ortamında tamamen `Cloudflare Pages` ve `Workers` üzerinde çalışır.

### Üç Katmanlı Mimari

`ARTEK Homepage` proje mimarisini bütünsel olarak üç ana konsept ile açıklamak mümkündür:

- **React Frontend** son kullanıcı ile etkileşim katmanıdır ve kullanıcı arayüzünü yönetir.
- **Workers** katmanı sistemin iki backend servisinden oluşur. Kodları bu deponun kendi dallarında durur:
  - *Mail Worker* iletişim formundan gelen mesajları e-postayla iletir ([`workers/mail-worker`](https://github.com/ARAS-Workspace/artek-homepage/tree/workers/mail-worker)).
  - *AI Worker* AI Asistan'a sorulan soruları sitenin kendi metnine dayanarak Claude ile cevaplar ([`workers/ai-worker`](https://github.com/ARAS-Workspace/artek-homepage/tree/workers/ai-worker)).
- **Scripts & Tools** ise geliştirme ve üretim süreçlerini destekleyen araçlardan oluşur. Derleme betikleri, prerender ve testler [www-framework](https://github.com/ARAS-Workspace/www-framework) deposunun `tools` dalından gelir. Siteye özel betikler `scripts/` altında durur: marka görsellerini hazırlayan betikler ve iletişim formunun testleri.

```mermaid
  graph LR
    Homepage[ARTEK Homepage]

    Homepage --> Frontend[React Frontend]
    Homepage --> Workers[Workers]
    Homepage --> Scripts[Scripts & Tools]

    Workers --> MailWorker[Mail Worker]
    Workers --> AIWorker[AI Worker]
```

### Veri Akışı & Entegrasyonlar

```mermaid
flowchart TB
    User["User"] -- Request --> CFPages["Cloudflare Pages <br> _worker.js"]
    CFPages -- Serve Static Build --> Frontend["React Frontend"]
    Frontend -- Contact Form --> MailWorker["Mail Worker"]
    MailWorker -- Send Email --> Resend["Resend API"]
    Frontend -- AI Chat --> AIWorker["AI Worker"]
    AIWorker -- Read Site Text --> CFPages
    AIWorker -- Ask Claude --> Gateway["Cloudflare AI Gateway"]
    AIWorker -- Save Turn --> D1[("Cloudflare D1")]
    Frontend -- Update UI --> CFPages
    CFPages -- Response --> User

    style CFPages fill:#F38020,stroke:#333,stroke-width:2px,color:#000000
    style Frontend fill:#BBDEFB,stroke:#333,stroke-width:2px,color:#000000
    style MailWorker fill:#F38020,stroke:#333,stroke-width:2px,color:#000000
    style AIWorker fill:#F38020,stroke:#333,stroke-width:2px,color:#000000
```

---

## 📁 Proje Yapısı

Sitenin kaynağı `src/` altında üç alana ayrılır: paylaşılan modüller, sitenin kendine özgü dosyaları ve sayfalar.

```
artek-homepage/
├── base/          ortak paketler, Vite ve TypeScript ayarları, giriş dosyaları (www-framework)
├── src/
│   ├── shared/    paylaşılan modüller (www-framework)
│   ├── local/     sitenin değerleri, düzeni, menüsü, SEO ve llms kuralları
│   ├── pages/     sayfalar, kendi bileşenleri ve içerikleri
│   └── router/    rota tablosu
├── tools/         derleme betikleri, prerender ve testler (www-framework)
├── scripts/       siteye özel betikler ve araçlar
├── agents/        içeriğin nasıl kurulduğunu ve güncellendiğini anlatan belgeler
├── public/        görseller, fontlar ve il haritası
├── framework.sh   ortak dalları getirir
└── dist/          derleme çıktısı
```

`src/shared` sitenin dosyalarından bir şey almaz. `src/local` de sayfalardan bir şey almaz. Bu yönü ve klasörlerin düzenini `npm run test:structure` denetler.

### Ortak Modüller

Siteye özgü olmayan parçalar [www-framework](https://github.com/ARAS-Workspace/www-framework) deposunda durur. Her parça orada ayrı bir daldır ve bu depoda bir submodule olarak yer alır.

| Klasör       | Dal      | İçinde duranlar                                                         |
|--------------|----------|-------------------------------------------------------------------------|
| `src/shared` | `shared` | Bileşenler, metinleri ve stilleri, dil ve tema modülleri.               |
| `tools`      | `tools`  | Derleme betikleri, prerender ve testler.                                |
| `base`       | `base`   | Ortak paketlerin listesi, Vite ve TypeScript ayarları, giriş dosyaları. |

Yeni bir klonda bu üç klasör boştur. Önce klasörler doldurulur, ardından paketler kurulur.

```bash
./framework.sh
```

```bash
npm ci
```

Derleme betiklerinin ve `llms` üreticisinin kendi paketleri vardır.

```bash
npm --prefix tools/scripts ci
```

```bash
npm --prefix tools/agentic-data-builder ci
```

`./framework.sh update` her dalın en yeni commit'ini getirir, sitenin ve araçların paketlerini kurar. Betiğin öteki işlevleri ve ortak bir parçanın nasıl değiştirileceği www-framework'ün [README](https://github.com/ARAS-Workspace/www-framework/blob/main/README-TR.md) dosyasında yazılıdır.

### Sayfa Eklemek

1. `src/pages` altında sayfanın klasörünü açın ve iki gövdeyi yazın: `index.tr.mdx` ve `index.en.mdx`. İlk başlık (`#`) sayfanın başlığıdır.
2. `meta.json` dosyasına başlığı ve açıklamayı `seo.tr` ve `seo.en` altında yazın.
3. `index.tsx` dosyasını yazın. Kısa bir örnek `src/pages/kvkk/index.tsx`, soru bölümü olan bir örnek `src/pages/services/consultancy/project/index.tsx` dosyasıdır. Sorular `data/faq/data.tr.json` ve `data/faq/data.en.json` dosyalarında durur.
4. Sayfayı `src/router/index.tsx` dosyasına `lazy(() => import('@pages/...'))` ile ekleyin ve rotasını yazın. Sayfası başka bir yolla alınan rotada derleme durur.
5. Menüdeki satırı `src/local/nav/nav.ts`, danışmanlık sayfalarının yan menüsündeki satırı `src/local/sidenav/consultancy/consultancy.ts` dosyasına ekleyin. Etiketler aynı klasörlerin `lang` dosyalarındadır.
6. `npm run generate-llms` komutunu çalıştırın ve yazdığı `llms.*.txt` dosyalarını commit'leyin. Kök dizin (`src/pages/home/llms.tr.txt` ve `llms.en.txt`) elle yazılır. Sayfa orada da anılacaksa satırını iki dosyaya ekleyin. Gövde sitenin kendi bileşenlerinden birini çiziyorsa bileşenin kuralını `src/local/llms/lib/<Etiket>.ts` dosyasına yazın ve `src/local/llms/rules.ts` tablosuna satırını ekleyin. Kuralı olmayan bir bileşen kalırsa komut onu adıyla söyler ve hata verir.
7. `npm run test:structure`, `npm run prod`, `npm run test:worker` ve `npm run test:browser` komutlarını çalıştırın. Derlenen siteye `npm run preview` ile bakılır: site, yayındaki gibi `http://localhost:8788` adresinde açılır.

---

## 🤝 Neden Açık Kaynak?

Bilgiyi gizleyen tüketir, paylaşan çoğaltır. Tarih boyunca insanlığın en büyük sıçramaları,
fikirlerin özgürce dolaşabildiği anlarda gerçekleşti. Açık kaynak, bu kadim gerçeğin modern ifadesidir.

Bir fikir, yayıldıkça güçlenir. Eleştirildikçe olgunlaşır. Üzerine eklendikçe büyür.
Bu proje, yalnızca bugün değil yarın da açık kalması için paylaşma cesareti gösteren
([daima açık](LICENSE)) herkesin ortak eseri olmayı hedefliyor.

### AGPL-3.0 Lisansı & Etik Yükümlülük

Bu proje **AGPL-3.0** lisansı altında yayınlanmıştır. Bu, projeyi fork eden veya kendi projelerinde kullanan herkesin de kaynak kodlarını açık tutma **etik yükümlülüğü** altında olduğu anlamına gelir. Network üzerinden servis sağlayan uygulamalar için GPL'in en güçlü versiyonu olan AGPL, açık kaynak felsefesinin devamını garanti altına alır.

**Katkı politikamız için:**
[CONTRIBUTING.md](CONTRIBUTING.md) dosyasına göz atabilirsiniz. (Not: Bu repository harici katkı kabul etmemektedir.)

**Detaylı lisans bilgileri için:**
[LICENSE](LICENSE) dosyasını inceleyebilirsiniz.

---

## 📧 İletişim

**ARTEK İnovasyon Arge Sanayi ve Tic. Ltd. Şti.**

- 🌐 Web Sitesi: [www.artek.tc](https://www.artek.tc)
- 📧 Genel Sorularınız için: info@artek.tc

**Geliştirici İletişim Bilgileri:**
- 👤 Rıza Emre ARAS
- 📧 r.emrearas@proton.me

---

> *"Dünyada her şey için, medeniyet için, hayat için, muvaffakiyet için en hakiki mürşit ilimdir, fendir.*
> *İlim ve fennin haricinde mürşit aramak gaflettir, cehalettir, dalalettir."*
>
> — **Mustafa Kemal Atatürk**, 22 Eylül 1924, Samsun, İstiklal Ticaret Mektebi Öğretmenlerine Hitaben Yaptığı Konuşma
>
> <sub>[Atatürk'ün Söylev ve Demeçleri, Cilt II, s.349, ATAM Yayınları](http://atam.gov.tr/wp-content/uploads/2024/03/Ataturkun-Soylev-ve-Demecleri-C2.pdf)</sub>

---

<!--suppress HtmlDeprecatedAttribute -->
<div align="center">

![ARTEK Logo](assets/logo-tr-dark.png#gh-light-mode-only)
![ARTEK Logo](assets/logo-tr-light.png#gh-dark-mode-only)

</div>

---

<div align="center">

 **© Artek İnovasyon Arge Sanayi ve Ticaret Limited Şirketi, Tüm hakları saklıdır.**

</div>
# Artek Mail Worker

**ARTEK Mail Worker**, kurumsal web sitemiz için geliştirilmiş, *Cloudflare Workers* platformu üzerinde çalışan sunucusuz bir iletişim formu e-posta servisidir.

*Resend* ile entegre olan sistem, *Cloudflare Turnstile* bot koruması sayesinde güvenli form gönderimi sağlar. Kullanıcılardan gelen mesajları profesyonel HTML e-posta şablonları ile hem ARTEK ekibine hem de kullanıcıya (otomatik yanıt) gönderir. İki dilli (TR/EN) destek sunar.

> 🔒 **Güvenlik:** Turnstile bot koruması, köken listesi (CORS), alan ve gövde sınırları ile spam ve bot saldırılarına karşı koruma sağlar.

> 🌍 **Çok Dilli:** Türkçe ve İngilizce dil desteği ile hem validation mesajları hem de e-posta şablonları otomatik olarak kullanıcının diline göre ayarlanır.

> 📧 **İki Yönlü E-posta:** Hem ARTEK ekibine bildirim gönderir (reply-to özelliği ile) hem de kullanıcıya otomatik yanıt e-postası gönderir.

**ARTEK Mail Worker**, `ARTEK Homepage` projesinin bir parçasıdır. Kodu `artek-homepage` deposunun `workers/mail-worker` dalında durur.


## Mimari

```mermaid
flowchart TD
    Start([User: Contact Form]) --> Submit[Form Submit]
    Submit --> Worker[Mail Worker]

    Worker --> Request{Method, Content-Type<br/>Body Size}
    Request -->|Rejected| Error4xx[ 400 / 405 / 413]
    Request -->|Accepted| Validate{Validation}
    Validate -->|Invalid| Error400[ 400 Bad Request]
    Validate -->|Valid| Turnstile{Turnstile<br/>Verification + Hostname}

    Turnstile -->|Failed| Error403[ 403 Forbidden]
    Turnstile -->|Passed| LoadTemplate[Load HTML Templates<br/>TR/EN]

    LoadTemplate --> SendTeam[Send to ARTEK Team]
    SendTeam --> TeamSuccess{Success?}
    TeamSuccess -->|Failed| Error500[ 500 Server Error]
    TeamSuccess -->|Success| Queue[Auto-Reply into the Queue]
    Queue --> Success200[ 200 Success]
    Queue -.->|Tried until It Is Out| SendUser[Send Auto-Reply to User]

    SendTeam -.->|Email| TeamInbox[ ARTEK Team<br/>Multiple Recipients]
    SendUser -.->|Email| UserInbox[ User Email<br/>Auto-Reply]

    Success200 --> End([Response to User])
    Error4xx --> End
    Error400 --> End
    Error403 --> End
    Error500 --> End
```

---

## API

### Endpoint

```
POST /send
```

Worker isteğin yoluna bakmaz, tek uç noktası vardır. `OPTIONS` isteğine köken listesine göre CORS başlıklarıyla yanıt verir.

### İstek Gövdesi

```json
{
  "name": "Ahmet Yılmaz",
  "email": "ahmet@example.com",
  "phone": "+90 555 123 4567",
  "company": "Example A.Ş.",
  "subject": "Ürün Bilgisi Talebi",
  "message": "Merhaba, ürünleriniz hakkında detaylı bilgi almak istiyorum...",
  "turnstileToken": "0.abc123...",
  "locale": "tr"
}
```

#### Zorunlu Alanlar
- `name` (string, 2-100 karakter)
- `email` (string, yalnız adres, en fazla 254 karakter. Ayraç, tırnak, virgül, iki nokta ya da noktalı virgül taşıyan bir değer reddedilir)
- `subject` (string, 3-200 karakter, satır sonları boşluğa çevrilir)
- `message` (string, 10-5000 karakter)
- `turnstileToken` (string)

#### İsteğe Bağlı Alanlar
- `phone` (string, en fazla 40 karakter)
- `company` (string, en fazla 200 karakter)
- `locale` (string: "tr" | "en", başka bir değer ya da yokluğu "tr" sayılır)

Uzunluklar değerin baştaki ve sondaki boşlukları atılmış hâliyle sayılır. Gövdenin en fazla 32 KiB'ı tutulur, daha büyüğü 413 alır.

### Başarılı Yanıt

```json
{
  "success": true,
  "message": "Mesajınız başarıyla gönderildi. En kısa sürede size dönüş yapacağız."
}
```

**HTTP Status:** `200 OK`

### Hata Yanıtları

#### Validation Hatası
```json
{
  "error": "Ad Soyad en az 2 karakter olmalıdır"
}
```
**HTTP Status:** `400 Bad Request`

#### Güvenlik Doğrulama Hatası
```json
{
  "error": "Güvenlik doğrulaması başarısız oldu."
}
```
**HTTP Status:** `403 Forbidden`

#### Sunucu Hatası
```json
{
  "error": "Email gönderilemedi. Lütfen daha sonra tekrar deneyin."
}
```
**HTTP Status:** `500 Internal Server Error`

### Hata Kodları

- **400** - Geçersiz istek / Validation hatası / `Content-Type` `application/json` değil / geçersiz JSON
- **403** - Turnstile güvenlik doğrulaması başarısız ya da doğrulama listede olmayan bir alan adından geliyor
- **405** - Method not allowed (yalnız POST ve OPTIONS desteklenir)
- **413** - İstek gövdesi 32 KiB'tan büyük
- **500** - E-posta gönderme hatası / Sunucu hatası

Gövde okunduktan sonraki hata mesajları formun diline göre gelir. Öncekiler (400, 405, 413) İngilizcedir, site formu bunları göndermez.

### CORS

Yanıtlar yalnız listedeki kökenlere açılır: `https://www.artek.tc`, `https://artek.tc`, `https://artek.pages.dev`, `https://preview.artek.pages.dev`. `ENVIRONMENT=development` iken yerel geliştirme kökenleri de eklenir. Her yanıt, hata yanıtları dahil, `Vary: Origin` taşır.

---

## E-posta Şablonları

Sistem iki farklı e-posta şablonu kullanır ve her ikisi de Türkçe/İngilizce dil desteğine sahiptir:

### 1. İletişim Bildirimi (ARTEK Ekibine)
- **Dosya:** `src/templates/{locale}/contact-notification.html`
- **Alıcı:** ARTEK ekip üyeleri (çoklu alıcı desteği)
- **Reply-To:** Kullanıcının e-posta adresi (direkt yanıt için)
- **Konu:** `[ARTEK Contact] {kullanıcının konusu}`

### 2. Otomatik Yanıt (Kullanıcıya)
- **Dosya:** `src/templates/{locale}/auto-reply.html`
- **Alıcı:** Formdaki e-posta adresi
- **Zamanı:** Bildirim gittikten sonra bir kuyruğa konur ve oradan gönderilir. Resend o anda alamazsa beş kez daha denenir. Gönderilemezse günlüğe yazılır, form gönderilmiş sayılır
- **İçerik:** Otomatik yanıt ziyaretçinin yazdığı hiçbir şeyi taşımaz: formdaki adresin formu dolduranın olduğu bilinmez
- **Konu:** `Mesajınız Alındı - ARTEK` (TR) / `Your Message Received - ARTEK` (EN)

**Şablon Yapısı:**
```
src/templates/
├── tr/
│   ├── contact-notification.html
│   └── auto-reply.html
└── en/
    ├── contact-notification.html
    └── auto-reply.html
```

---

## Yapılandırma

### Environment Variables

#### Development (.dev.vars)

```bash
ENVIRONMENT=development
RESEND_API_KEY=re_123456789_YourTestApiKeyHere
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
RECIPIENT_EMAILS=delivered+recipient1@resend.dev,delivered+recipient2@resend.dev
```

#### Production (Wrangler Secrets)

```bash
# Production secrets'ları CLI ile ayarlayın
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put RECIPIENT_EMAILS
```

**Not:** Production'da `RECIPIENT_EMAILS` gerçek e-posta adreslerini içermelidir (virgülle ayrılmış):
```
info@artek.tc,support@artek.tc,sales@artek.tc
```

### Anahtar Yenileme

Önce yenisi yerine konur ve form bir kez gönderilerek denenir, eskisi ondan sonra sonlandırılır.

- **`RESEND_API_KEY`:** Resend panelinde yenisi açılır, `wrangler secret put` ile konur, denenir, eskisi silinir. Eskisi önce silinirse form 500 alır ve günlükte `notification_failed` görünür
- **`TURNSTILE_SECRET_KEY`:** Turnstile panelinde formun widget'ının ayarlarından yenilenir (Rotate Secret Key). Eskisi iki saat daha geçerlidir, yenisi bu sürede konur. Kaçırılırsa hiçbir form gönderilemez ve günlükte `turnstile_secret_refused` görünür

### Otomatik Yanıt Kuyruğu

Otomatik yanıt Cloudflare Queues'daki `artek-auto-replies` kuyruğundan gönderilir. Kuyruk bir kez, worker deploy edilmeden önce oluşturulur:

```bash
npx wrangler queues create artek-auto-replies --message-retention-period-secs 3600
```

- **İçeriği:** ziyaretçinin e-posta adresi, formun dili ve yanıtın kimliği. Formun geri kalanı kuyruğa girmez
- **Süresi:** bir mesaj en fazla bir saat durur. Sitenin KVKK metni bu süreyi söyler, biri değişirse öteki de değişir. Süre kuyruğun kendi ayarıdır, iş akışı onu her deploy'dan önce yeniden yazar ve kuyruk yoksa durur. `wrangler deploy` tek başına koşarsa olmayan kuyruğu kendisi kurar, o kuyruk mesajı dört gün tutar
- **Denemeler:** Resend meşgul, kapalı ya da yavaşsa yanıt beş kez daha denenir. Aralar sırasıyla 30 saniye, 2, 5, 10 ve 20 dakikadır. Resend'in reddettiği bir adres yeniden denenmez
- **Tek e-posta:** her deneme aynı kimliği taşır (`Idempotency-Key`), Resend aynı kimlikle ikinci bir e-posta göndermez
- **Token:** deploy token'ının Cloudflare'de Queues'u düzenleme izni olmalıdır

### Statik Yapılandırma

**Dosya:** `src/config.ts`

```typescript
export const CONFIG = {
  email: {
    fromAddress: 'contactform@notifications.artek.tc',
    fromNameContactForm: 'ARTEK Contact Form',
    fromNameAutoReply: 'ARTEK',
    subjectPrefix: '[ARTEK Contact]',
    devAutoReplyEmail: 'delivered+auto-reply@resend.dev',
    notificationTimeoutMs,                              // bildirim için Resend'e tanınan süre, 10 saniye
    queueTimeoutMs,                                     // otomatik yanıtı kuyruğa koymak için, 5 saniye
    autoReplyTimeoutMs,                                 // otomatik yanıtın her denemesi için, 20 saniye
    autoReplyWaits,                                     // denemelerin arası, 30 saniyeden 20 dakikaya
  },
  cors: { allowedOrigins, devOrigins, maxAgeSeconds },  // köken listesi
  turnstile: { expectedHostnames, timeoutMs },          // doğrulamanın alan adları
  validation: { maxRequestBodySize, name, email, ... }, // sınırlar
  localization: { supportedLocales, defaultLocale },
} as const;
```

### Development Mode Özellikleri

Development ortamında güvenli test için:

1. **Auto-Reply Yönlendirme:** Gerçek kullanıcılara e-posta gönderilmez, Resend test adresine yönlendirilir. Kuyruğu `wrangler dev` yerelde kurar
2. **Yerel Kökenler:** `cors.devOrigins` köken listesine eklenir
3. **Hostname Denetimi:** Turnstile'ın test anahtarları gerçek bir alan adı bildirmediği için atlanır
4. **Test E-postaları:** `delivered@resend.dev` domain'i ile test

```typescript
const to = isDevelopment
  ? CONFIG.email.devAutoReplyEmail  // Test address
  : data.email;                      // Real user email
```

Günlükler her iki ortamda da yapılandırılmış JSON'dur. Gönderilemeyen e-posta `notification_failed` ya da `auto_reply_failed` ile, Resend'in verdiği ad ve durumla yazılır. Süresi dolanın adı `timeout`'tur. Kuyruğa konamayan otomatik yanıt `auto_reply_not_queued`, bütün denemeleri sonuçsuz kalan `auto_reply_given_up` ile yazılır. Worker'ın kendi günlük satırlarında ziyaretçinin yazdığı metin, adresi ve IP'si bulunmaz. Cloudflare'in istek günlüğü istek başlıklarını, IP adresi dahil, 7 gün tutar.

---

## Geliştirme

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev        # wrangler dev, http://localhost:8788
npm run typecheck  # tsc, kaynak ve testler
npm test           # vitest
```

---

## Testler

Testler Cloudflare'in Vitest eklentisiyle (`@cloudflare/vitest-plugin`) worker'ın kendi çalışma zamanında koşar. Sunucu açılmaz, ağa çıkılmaz, e-posta gönderilmez: Turnstile, Resend ve kuyruk `test/harness.mts` içinde sahte olarak yanıtlanır, başka bir adrese giden çağrı testi düşürür. Her alanın kendi dosyası vardır (`test/*.mts`). `contract.mts` formun sözleşmesini tutar.

`Test mail-worker` iş akışı (`.github/workflows/test-mail-worker.yml`) her push'ta tip denetimini, paketlemeyi (`wrangler deploy --dry-run`) ve testleri koşar.

---

## Deploy

Deploy yalnız elle istenir ve yalnız bu daldan yapılır:

```bash
.github/scripts/deploy.sh
```

Betik `Deploy mail-worker` iş akışını (`.github/workflows/deploy-mail-worker.yml`) `workers/mail-worker` dalında tetikler. İş akışı başka bir daldan gelen isteği reddeder, `Test mail-worker`'ı koşar ve geçerse `deploy-ec2` runner'ında kuyruğun süresini yazıp `wrangler deploy` ile yayınlar.

- **Depo sırları:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (yalnız Wrangler'ın kimliği, iş sonunda silinir)
- **Sıra:** İngilizce otomatik yanıt sitenin İngilizce sayfasına bağlanır (`https://www.artek.tc/en`). Site bu sayfayla production'a çıkmadan worker deploy edilmez. İş akışı deploy'dan önce sayfayı ister. 404 ya da İngilizce olmayan bir sayfa deploy'u durdurur. Başka bir cevap uyarı olarak yazılır ve deploy sürer, bu yüzden uyarılar okunur
- **Geri alma:** `npx wrangler versions list` sürümleri gösterir, `npx wrangler rollback <sürüm>` seçileni yeniden yayımlar. Ardından daldaki değişiklik geri alınır, yoksa sonraki deploy onu yeniden getirir
- **Çalışma anı sırları:** Cloudflare'de durur, `wrangler secret put` ile ayarlanır, CI'a girmez
- **Alan adı:** Worker'ın alan adı Cloudflare panelinde bağlıdır, `wrangler.jsonc` rota taşımaz ve deploy bu bağa dokunmaz

---

## Proje Yapısı

```
workers/mail-worker (dal kökü)
├── .github/
│   ├── scripts/
│   │   └── deploy.sh
│   └── workflows/
│       ├── deploy-mail-worker.yml
│       └── test-mail-worker.yml
├── src/
│   ├── index.ts
│   ├── config.ts
│   ├── cors.ts
│   ├── mail.ts
│   ├── turnstile.ts
│   ├── types.ts
│   ├── templates.ts
│   ├── translations.ts
│   ├── html.d.ts
│   ├── templates/
│   │   ├── tr/
│   │   │   ├── contact-notification.html
│   │   │   └── auto-reply.html
│   │   └── en/
│   │       ├── contact-notification.html
│   │       └── auto-reply.html
│   ├── utils/
│   │   ├── body.ts
│   │   ├── logging.ts
│   │   └── response.ts
│   └── validation/
│       └── request.ts
├── test/
│   ├── harness.mts
│   ├── contract.mts
│   ├── ...           (alan başına bir dosya)
│   ├── env.d.ts
│   └── tsconfig.json
├── .dev.vars.example
├── .env.example
├── wrangler.jsonc
├── vitest.config.mts
├── tsconfig.json
├── package.json
├── LICENSE
├── README.md
└── README_EN.md
```

---

## İletişim

**ARTEK İnovasyon Arge Sanayi ve Tic. Ltd. Şti.**

- 🌐 [www.artek.tc](https://www.artek.tc)
- 📧 info@artek.tc

**Geliştirici:** Rıza Emre ARAS - r.emrearas@proton.me

# Artek AI Worker

**ARTEK AI Worker**, kurumsal web sitemizin yapay zekâ sayfasının (`/ai`) arkasındaki AI Asistan'dır (AI assistant). *Cloudflare Workers* üzerinde çalışır ve ziyaretçinin sorularını sitenin kendi metnine dayanarak *Claude* ile cevaplar.

Model *Cloudflare AI Gateway* üzerinden çağrılır. Sitenin bütün metni her mesajda bağlam olarak gönderilir ve prompt cache'te (istem önbelleği) tutulur. Cevap SSE (Server-Sent Events, sunucunun gönderdiği olay akışı) ile parça parça gelir. Tamamlanan her tur, konuşmaya bağlı bir integrity chain (bütünlük zinciri) ile *Cloudflare D1*'e yazılır.

> 🔒 **Güvenlik:** Oturum *Cloudflare Turnstile* doğrulamasıyla açılır. Konuşma anahtarı ve zincir, ziyaretçinin geri gönderdiği geçmişin worker'ın ürettiği geçmiş olduğunu doğrular. Anthropic anahtarı worker'da durmaz, gateway'de saklanır.

> 📏 **Sınırlar:** Her oturum 60 saniyede 8 sohbet isteği gönderebilir. Gateway'in bütün site için bir istek sınırı ve harcama tavanları vardır. Ziyaretçinin bir mesajı en çok 4 KB, bir konuşma en çok 256 KB olabilir.

> 🗓️ **Kayıt:** Konuşma kayıtları D1'de 90 gün tutulur. Daha eskileri her gün çalışan zamanlanmış görevle silinir.

> 🌍 **İki Dilli:** Türkçe ve İngilizce. Sitenin metni konuşmanın dilinde okunur, ret mesajları konuşmanın dilinde gelir.

**ARTEK AI Worker**, `ARTEK Homepage` projesinin bir parçasıdır. Kodu `artek-homepage` deposunun `workers/ai-worker` dalında durur. Sayfadaki sohbet penceresi sitenin ortak çatısındaki `ai-chat` bileşenidir.


## Mimari

```mermaid
flowchart TD
    Page([Visitor: /ai]) --> Challenge[Turnstile Challenge]
    Challenge --> Session[POST /api/v1/session]
    Session --> Verify{siteverify<br/>+ Hostname}
    Verify -->|Failed| E403[403 TURNSTILE_FAILED]
    Verify -->|Passed| Token[Session Token<br/>900 s]
    Token --> Key[POST /api/v1/conversation]
    Key --> ConvKey[Conversation Key]
    ConvKey --> Chat[POST /api/v1/chat]

    Chat --> Gate{Session Token}
    Gate -->|Invalid| E401[401 SESSION_INVALID]
    Gate -->|Valid| Counter{Session Counter<br/>8 / 60 s}
    Counter -->|Over| E429[429 RATE_LIMITED]
    Counter -->|Within| Body{Body Size<br/>+ Validation}
    Body -->|Too Large| Full[409 CONVERSATION_FULL]
    Body -->|Invalid| E400[400 VALIDATION_ERROR]
    Body -->|Valid| Chain{Conversation Key<br/>+ History in D1}
    Chain -->|No Anchor| Forged[409 INTEGRITY_VIOLATION]
    Chain -->|Anchors| Config{Gateway<br/>Configured}
    Config -->|No| E503[503 AGENT_UNAVAILABLE]
    Config -->|Yes| Context[llms-full<br/>www.artek.tc]
    Context -->|Unreadable| Unread[503 API_ERROR]
    Context -->|Read| Gateway[AI Gateway<br/>artektc-site]

    Gateway --> Claude[Claude Sonnet 5.6]
    Gateway -->|429 / 401 / 403| Refused[error event]
    Claude -.->|delta| Visitor[SSE to Visitor]
    Claude --> Stop{Stop Reason}
    Stop -->|end_turn| Record[D1 Insert] --> Done[done]
    Stop -->|Other| Incomplete[incomplete]

    Cron([Daily 03:00 UTC]) --> Expire[Delete Turns<br/>Older Than 90 Days]
    Expire -.-> D1[(D1 artek-ai-logs)]
    Record -.-> D1
```

---

## API

### Uç Noktalar

```
POST /api/v1/session         Turnstile doğrulaması → oturum belirteci
POST /api/v1/conversation    oturum → konuşma anahtarı
POST /api/v1/chat            oturum ve konuşma anahtarı → akışlı cevap (SSE)
```

Başka bir yol 404, `POST` dışındaki bir yöntem 405 alır. `OPTIONS` isteği köken listesine göre CORS başlıklarıyla yanıtlanır.

### Oturum

```json
{
  "turnstileToken": "0.abc123...",
  "locale": "tr"
}
```

**Başarılı yanıt** (`200 OK`):

```json
{
  "token": "eyJpYXQiOjE3NjY2...",
  "expiresAt": 1766621700000
}
```

Belirteç 900 saniye geçerlidir. `expiresAt` milisaniyedir. Worker Turnstile'a `siteverify` ile sorar ve ziyaretçinin IP adresini de iletir. Doğrulamanın geçmesi için `success` ve listedeki bir alan adı (hostname) gerekir. Turnstile 5 saniye içinde cevap vermezse oturum açılmaz. `locale` yalnız ret mesajlarının dilini belirler. Dil adreste de taşınır (`?locale=tr`), çünkü gövde okunmadan verilen retler ve iç hatalar dili oradan alır.

### Konuşma Anahtarı

```
POST /api/v1/conversation?locale=tr
Authorization: Bearer <oturum belirteci>
```

**Başarılı yanıt** (`200 OK`):

```json
{
  "key": "eyJjaWQiOiI0YzJm..."
}
```

Anahtar bir konuşmanın zincirinin başıdır. İstemci onu konuşmanın ilk mesajından önce ister, konuşmanın yanında saklar ve konuşmanın her mesajıyla gönderir. Anahtarın süresi yoktur: konuşma boyunca açılan bütün oturumlarda geçerlidir. Worker anahtarı saklamaz, imzası anahtarı worker'ın verdiğini gösterir.

### Sohbet

```
POST /api/v1/chat?locale=tr
Authorization: Bearer <oturum belirteci>
Content-Type: application/json
```

```json
{
  "conversation": "eyJjaWQiOiI0YzJm...",
  "messages": [
    { "role": "user", "content": "Proje danışmanlığı hizmetiniz neleri kapsıyor?" },
    { "role": "assistant", "content": "..." },
    { "role": "user", "content": "Başvuru süreci nasıl ilerliyor?" }
  ],
  "locale": "tr"
}
```

#### Kurallar

- `conversation` bu worker'ın verdiği konuşma anahtarıdır.
- `messages` boş olmayan bir listedir. İlk ve son mesaj `user` olmalıdır. Roller yalnız `user` ve `assistant` olabilir, içerik boş olmayan bir metindir.
- Ziyaretçinin bir mesajı en çok 4.096 bayttır (UTF-8). Asistanın mesajları bu sınıra girmez.
- İstemci her turda bütün konuşmayı gönderir. Gövde en çok 262.144 bayt (256 KiB) olabilir. Sınıra ulaşan konuşma `CONVERSATION_FULL` ile biter ve ziyaretçi yeni bir konuşma açar.
- `locale` `tr` ya da `en` olabilir, başka bir değer ya da yokluğu `tr` sayılır. Dil query string'de de gönderilir, çünkü gövde okunmadan verilen retler dili oradan alır.
- Bilinmeyen alanlar yok sayılır.

#### Cevap

Cevap `text/event-stream` olarak gelir:

```
event: delta
data: {"text":"Proje danışmanlığı "}

event: delta
data: {"text":"hizmetimiz..."}

event: done
data: {"id":"msg_01...","model":"claude-sonnet-5-6","usage":{"input_tokens":321640,"output_tokens":412},"duration_ms":6120}
```

| Olay | Ne zaman | Gövde |
|---|---|---|
| `delta` | Cevabın her parçası | `{ text }` |
| `done` | Tur D1'e yazıldıktan sonra | `{ id, model, usage, duration_ms }` |
| `incomplete` | Model cevabı bitirmeden durdu: uzunluk sınırı (`length`), ret (`refusal`) ya da başka bir neden (`other`) | `{ reason, message }` |
| `error` | Akış açıldıktan sonra gelen ret ya da hata | `{ error: { type, message }, status }` |

`done` gelmeden biten bir akış tamamlanmış sayılmaz. `incomplete` ile biten tur zincire ve D1'e yazılmaz. İstemci akan metni ekranda gösterebilir ama sonraki mesajda geri göndermez, gönderirse geçmiş doğrulanmaz.

`usage.input_tokens` önbellekten okunan ve önbelleğe yazılan token'ları da içerir.

### Hata Yanıtları

Akış açılmadan verilen ret bir JSON zarfıyla gelir:

```json
{
  "error": {
    "type": "VALIDATION_ERROR",
    "message": "İstek doğrulanamadı. Ayrıntılar için details alanına bakın.",
    "details": [{ "field": "messages[0].content", "message": "Mesaj içeriği boş olamaz." }]
  },
  "status": 400
}
```

Akış açıldıktan sonraki ret aynı `error` ve `status` alanlarıyla bir `error` olayında gelir.

| Tür | Durum | Anlamı |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Gövde JSON değil ya da kurallara uymuyor. `details` alan alan nedenini verir, en çok 20 tanesini |
| `SESSION_INVALID` | 401 | Oturum belirteci yok, imzası tutmuyor ya da süresi doldu |
| `TURNSTILE_FAILED` | 403 | Turnstile doğrulaması geçmedi |
| `NOT_FOUND` | 404 | Bilinmeyen yol |
| `METHOD_NOT_ALLOWED` | 405 | `POST` değil |
| `CONVERSATION_FULL` | 409 | Konuşma 256 KiB'a ulaştı |
| `INTEGRITY_VIOLATION` | 409 | Anahtarı bu worker vermedi ya da geçmiş D1'deki bir tura bağlanmıyor |
| `PAYLOAD_TOO_LARGE` | 413 | Oturum isteğinin gövdesi 256 KiB'tan büyük |
| `RATE_LIMITED` | 429 | Oturum 60 saniyede 8 isteği aştı (yanıt) ya da gateway'in veya Anthropic'in istek sınırı doldu (`error` olayı) |
| `AGENT_UNAVAILABLE` | 503 | Gateway yapılandırılmamış (yanıt), gateway'in ya da Anthropic'in harcama tavanı doldu, Anthropic hesabının ödemesinde sorun var ya da kimlik reddedildi (`error` olayı) |
| `API_ERROR` | 500, 502, 503 | Site metni okunamadı (503), model boş cevap verdi (502) ya da başka bir hata (500) |

Sitenin sohbet bileşeni `INTEGRITY_VIOLATION`, `CONVERSATION_FULL` ve `AGENT_UNAVAILABLE`'da yazma alanını kapatır. `SESSION_INVALID`'de ziyaretçiyi Turnstile doğrulamasına geri götürür. Öteki türlerde mesajı gösterir ve yazma alanı açık kalır. `RATE_LIMITED` yeniden deneme süresi taşımaz.

### CORS

Yanıtlar yalnız listedeki kökenlere açılır: `https://www.artek.tc`, `https://artek.tc`, `https://artek.pages.dev`, `https://preview.artek.pages.dev`. `ENVIRONMENT=development` iken üç yerel köken eklenir: `https://localhost:5173`, `http://localhost:5173`, `http://localhost:8789`. İzinli yöntemler `POST` ve `OPTIONS`, izinli başlıklar `Content-Type` ve `Authorization`dır. Preflight (ön kontrol isteği) cevabı 86.400 saniye saklanabilir. Her yanıt, hata yanıtları dahil, `Vary: Origin` taşır.

---

## Model ve Bağlam

### Model

- *Claude Sonnet 5.6* (`claude-sonnet-5-6`), effort (düşünme derinliği) `medium`, en çok 8.192 token.
- Düşünme ayarı gönderilmez. Model her zaman düşünür, düşünme gösterilmez ve 8.192 token'a sayılır.
- Sistem istemi `src/claude/prompts/system-prompt.md` dosyasıdır.
- Sitenin metni ikinci sistem bloğudur: konuşmanın dilinde `https://www.artek.tc/tr/llms-full.txt` ya da `/en/llms-full.txt`. Her mesajda yeniden okunur (`no-store`, deneme başına 5 saniye, bir kez yeniden deneme). Site deploy edildiğinde sonraki cevap yeni metni görür.
- Bugünün tarihi Türkiye saatiyle, konuşmadan sonra bir sistem mesajıyla verilir ("Today's date is 25 December 2026 (2026-12-25).").

### Prompt Cache

- Site bloğu bir saat önbellekte kalır ve her okuma süreyi yeniler. Bir saatlik sessizlikten sonra gelen ilk tur bloğu önbelleğe yazar, o saat içinde gelen turlar okur. Önceden ısıtma yapılmaz.
- İsteğin üst düzey breakpoint'i (önbellek kesme noktası) konuşmanın o ana kadarki bölümünü 5 dakika tutar.
- Her istek gateway'e fiyatını `cf-aig-custom-cost` başlığıyla bildirir. Bir saatlik yazmanın fiyatı milyon token başına 4 USD'dir, gateway'in harcama tavanları bu fiyatla sayar.

### AI Gateway

- Uç nokta `https://gateway.ai.cloudflare.com/v1/<hesap>/artektc-site/anthropic` (`ANTHROPIC_BASE_URL`).
- Worker Anthropic anahtarı taşımaz. Anahtar gateway'de `default` adıyla saklanır (BYOK, kendi anahtarını getirme) ve istek dışarı çıkarken eklenir.
- Worker her istekte şu başlıkları gönderir:
  - `cf-aig-authorization`: gateway token'ı (`CF_AIG_TOKEN`)
  - `cf-aig-byok-alias`: saklı anahtarın adı (`CF_AIG_KEY_ALIAS`)
  - `cf-aig-no-wholesale: true`: saklı anahtar bulunamazsa istek Cloudflare kredisinden ödenmez, reddedilir
  - `cf-aig-collect-log-payload: false`: gateway'in günlüğü isteğin ve cevabın gövdesini tutmaz
  - `cf-aig-custom-cost`: isteğin fiyatı
- SDK yeniden denemez (`maxRetries: 0`).
- Modele giden isteğin reddi günlükte nedeniyle (`reason`) yazılır:

  | Ret                                                                                                                                            | `reason`          | Ziyaretçiye                                 |
  |------------------------------------------------------------------------------------------------------------------------------------------------|-------------------|---------------------------------------------|
  | 401, 403 ya da kodu 2044 olan 400: gateway token'ı, saklı Anthropic anahtarı ya da gateway'in bir politikası                                   | `credential`      | `AGENT_UNAVAILABLE`, konuşma kapanır        |
  | Gövdesinde "Spending limit exceeded" geçen 429: gateway'in harcama tavanı                                                                      | `gateway_budget`  | `AGENT_UNAVAILABLE`                         |
  | `error_code`'u `enforced_spend_limit_reached` olan 429 ya da "You have reached your specified" ile başlayan 400: Anthropic'teki harcama tavanı | `provider_budget` | `AGENT_UNAVAILABLE`                         |
  | 402 ya da "Your credit balance is too low" ile başlayan 400: Anthropic hesabının ödemesi                                                       | `billing`         | `AGENT_UNAVAILABLE`                         |
  | Öteki 429'lar                                                                                                                                  | `rate`            | `RATE_LIMITED`, biraz sonra yeniden denenir |

  Anthropic'in para yüzünden verdiği retler belgesine göre tanınır. Kredinin bittiğini söyleyen cümle belgede yoktur, Anthropic kullanıcılarının aktardığı haliyle tanınır. Hiçbiri canlıda görülmedi.
- Gateway'in kendi ayarları (kimlik doğrulama, saklı anahtar, istek sınırı, harcama tavanları, günlükler) Cloudflare panelindedir.

### Sınırlar

- **Oturum sayacı:** Rate Limiting binding'i `SESSION_RATE_LIMITER`. Her oturum belirteci 60 saniyede 8 sohbet isteği gönderebilir. Sayacın anahtarı belirtecin SHA-256 özetidir, belirtecin kendisi sayaca verilmez. Belirteç yalnız worker'ın yazdığı haliyle geçer, aynı belirtecin başka bir yazılışı 401 alır. Aynı saniyede açılan iki oturum aynı belirteci taşır ve sayacı paylaşır. Sayaç oturum denetiminin hemen arkasında sorulur: dokuzuncu istek gövdesi okunmadan 429 alır. Cloudflare sayacı her konumunda ayrı tutar.
- **Gateway:** bütün site için istek sınırı ve günlük ve aylık harcama tavanları. Değerleri gateway'in panelindedir (Policies ve Settings). Günlük tavan her gün, aylık tavan ayın birinde 00:00 UTC'de (Türkiye'de 03:00) sıfırlanır. Gateway harcamayı istek bitince sayar, bu yüzden aynı anda gelen istekler tavanı biraz aşabilir.
- **Boyut:** ziyaretçinin bir mesajı 4.096 bayt, bir konuşma 256 KiB.

### Kayıt ve Bütünlük Zinciri

- Tamamlanan her tur `conversation_logs` tablosuna bir satır olarak yazılır: soru, cevap, dil, model, token sayıları, süre, zaman, zincir değerleri ve turun geldiği yer (IP adresi, Cloudflare'in istek kimliği, veri merkezi, ağ ve konum bilgileri). Satır `done` olayından önce yazılır.
- Konuşmanın ilk mesajı yeni bir zincir açar. Sonraki her mesajda worker, son ziyaretçi mesajından önceki geçmişin özetini konuşma anahtarının kimliğinden başlayarak hesaplar ve D1'de bu özeti taşıyan turu arar. Bulamazsa istek `INTEGRITY_VIOLATION` alır. Konuşma anahtarı saklanmaz.
- Her gün 03:00 UTC'de 90 günden eski turlar silinir, her tur kendi yaşına göre. İlk turları silinen bir konuşma son kayıtlı turundan sürer. Son turu da silinen konuşma sürdürülemez, ziyaretçi yeni bir konuşma açar. Silme `CONFIG.records.isEnabled` ile kapatılabilir: kapalıyken görev hiçbir şey silmez ve bunu günlüğe yazar.
- Şema `migrations/0001_initial_schema.sql` dosyasıdır.

### Kayıt Silme İsteği

Sitenin KVKK metni, istek üzerine konuşma kaydının en geç 30 gün içinde silineceğini söyler. İsteyenin kimliği sorulmaz. Silme elle yapılır ve isteyenin yazdığı hiçbir şey komuta yapıştırılmaz: yapıştırılan metin komut olarak çalışabilir.

1. **O saatlerin kayıtlarını listeleyin.** Komutta yalnız tarih ve saatler değişir, Türkiye saatiyle yazılır. İstekte başka bir yerin saati varsa önce Türkiye saatine çevrilir, hangi yerin saati olduğu belli değilse sorulur.

   ```bash
   npx wrangler d1 execute artek-ai-logs --remote --json --command "SELECT chain_id, datetime(created_at / 1000, 'unixepoch', '+3 hours') AS time_tr, ip, user_message FROM conversation_logs WHERE created_at >= unixepoch('2026-12-28 14:00', '-3 hours') * 1000 AND created_at < unixepoch('2026-12-28 16:00', '-3 hours') * 1000 ORDER BY id"
   ```

2. **Gözle karşılaştırın.** Soru ya da IP adresi listedekiyle aynı olmalıdır. Bir IP adresini birden çok kişi kullanabilir: aynı adresten o saatlerde birden çok konuşma varsa hangisi olduğu sorulur. Eşleşen yoksa hiçbir şey silinmez.
3. **Konuşmanın bütününü silin.** `chain_id` listeden kopyalanır. Komut sildiği satırların numaralarını yazar.

   ```bash
   npx wrangler d1 execute artek-ai-logs --remote --command "DELETE FROM conversation_logs WHERE chain_id = '<chain_id>' RETURNING id"
   ```

4. **Sonucu yazın.** İsteğin geldiği adrese kaydın silindiği ya da eşleşen kayıt bulunmadığı yazılır.

Silinen konuşma sürdürülemez. Cloudflare'in yedekleri (Time Travel) silinen satırları en çok 30 gün daha tutar. Veritabanı bu yedeklerden geri yüklenirse o noktadan sonra istek üzerine silinenler de geri gelir ve yeniden silinmeleri gerekir. Bunun için silinen `chain_id` ile silme günü not edilir. Günlük görev onları ancak 90 günleri dolunca siler.

### Günlükler

Günlükler yapılandırılmış JSON'dur ve Workers Logs'a gider. Worker'ın kendi günlük satırlarında mesajların içeriği ve IP adresi bulunmaz. Cloudflare'in istek günlüğü istek başlıklarını, IP adresi dahil, 7 gün tutar. Başlıca olaylar:

- `session_issued`, `conversation_issued`
- `chat_completed`: zincirin ilk 12 karakteri, tur, token sayısı, `first_token_ms`
- `chat_incomplete`: durma nedeni, `first_token_ms`
- `chat_aborted`: ziyaretçi cevap bitmeden ayrıldı
- `upstream_refused`: modele giden isteğin reddi, nedeni (`reason`), durumu, türü, gateway'in kodu, istek kimliği ve gateway'in kendi cümlesi. Anthropic'in cümlesi konuşmayı alıntılayabileceği için yazılmaz. `rate` ve `gateway_budget` uyarı, ötekiler hata düzeyindedir
- `chat_failed`: başka bir hata, durumu, türü ve istek kimliği. Hatanın metni konuşmayı alıntılayabilecekse yazılmaz
- `gateway_not_configured`, `llms_context_unavailable`, `unhandled_error`
- `session_rate_limited`
- `turnstile_rejected`, `turnstile_hostname_mismatch`, `turnstile_siteverify_unreachable`, `session_turnstile_rejected`
- `turnstile_secret_refused`: Turnstile worker'ın secret'ını kabul etmiyor. Düzelene kadar hiçbir ziyaretçi oturum açamaz
- `records_expired`, `records_expiry_failed`, `records_retention_disabled`

`first_token_ms`, modele yapılan çağrıdan cevabın ilk metin parçasına kadar geçen süredir (milisaniye).

---

## Yapılandırma

### Değişkenler ve Secret'lar

| Ad | Tür | Ne |
|---|---|---|
| `ANTHROPIC_BASE_URL` | var (`wrangler.jsonc`) | Gateway'in Anthropic uç noktası |
| `CF_AIG_KEY_ALIAS` | var (`wrangler.jsonc`) | Gateway'deki saklı anahtarın adı, boşsa `default` |
| `CF_AIG_TOKEN` | secret | Gateway token'ı ("AI Gateway Run" izni) |
| `TURNSTILE_SECRET_KEY` | secret | Turnstile widget'ının gizli anahtarı |
| `SESSION_SIGNING_KEY` | secret | Oturum belirteçlerinin imza anahtarı |
| `CONVERSATION_SIGNING_KEY` | secret | Konuşma anahtarlarının imza anahtarı |
| `LLMS_FULL_BASE_URL` | var, isteğe bağlı | Site metnini başka bir adresten okur (`<değer>/tr/llms-full.txt`, `<değer>/en/llms-full.txt`), örneğin bir preview deploy'undan. `wrangler.jsonc`'ta yoktur: canlıdaki worker metni sitenin kendisinden okur. Preview'daki sohbet de canlı sitenin metnini okur: yalnız preview'da olan bir sayfayı bilmez |
| `ENVIRONMENT` | var, isteğe bağlı | `development` yerel kökenleri açar ve Turnstile'ın alan adı denetimini atlar |

`ANTHROPIC_BASE_URL` ya da `CF_AIG_TOKEN` boşsa worker turu `AGENT_UNAVAILABLE` ile reddeder, Anthropic'e doğrudan gitmez.

### Binding'ler ve Zamanlama

| Binding | Kaynak |
|---|---|
| `AI_LOGS_DB` | D1 `artek-ai-logs` |
| `SESSION_RATE_LIMITER` | Rate Limiting, namespace `1001`, 60 saniyede 8 |

Zamanlanmış görevin cron ifadesi (zamanlama ifadesi) `0 3 * * *`'tır. İfade hem `wrangler.jsonc`'ta hem `CONFIG.records.retentionCron`'da yazılıdır, testler ikisini karşılaştırır.

### Production Secret'ları

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put CF_AIG_TOKEN
openssl rand -base64 48 | npx wrangler secret put SESSION_SIGNING_KEY
openssl rand -base64 48 | npx wrangler secret put CONVERSATION_SIGNING_KEY
```

### Anahtar Yenileme

Önce yenisi yerine konur ve sohbette bir soruyla denenir, eskisi ondan sonra sonlandırılır.

- **`TURNSTILE_SECRET_KEY`:** Turnstile panelinde widget'ın ayarlarından yenilenir (Rotate Secret Key). Eskisi iki saat daha geçerlidir, yenisi bu sürede `wrangler secret put` ile konur. Kaçırılırsa hiçbir ziyaretçi oturum açamaz ve günlükte `turnstile_secret_refused` görünür
- **`CF_AIG_TOKEN`:** "AI Gateway Run" izniyle yeni bir token açılır, `wrangler secret put` ile konur, denenir, eskisi silinir
- **Anthropic anahtarı:** Anthropic'te yenisi açılır, gateway'in panelinde saklı anahtarın kaydı düzenlenip yerine yazılır, denenir, eskisi Anthropic'te silinir. Yeni anahtar hemen geçerlidir. Worker değişmez
- **`SESSION_SIGNING_KEY`:** değişince açık oturumlar biter, ziyaretçiler Turnstile'ı yeniden çözer
- **`CONVERSATION_SIGNING_KEY`:** değişince bütün konuşmalar biter, ziyaretçiler yeni konuşma açar

### D1

```bash
npx wrangler d1 create artek-ai-logs
npx wrangler d1 migrations apply artek-ai-logs --remote
```

`d1 create`'in verdiği kimlik `wrangler.jsonc`'taki `database_id`'nin yerine yazılır.

### Statik Yapılandırma

**Dosya:** `src/config.ts`

```typescript
export const CONFIG = {
  claude: { model, effort, maxTokens, timeZone },          // model ve tarih
  cache: { siteTtl, customCost },                         // prompt cache ve fiyat
  records: { isEnabled, keepDays, retentionCron },        // açık, 90 gün, 03:00 UTC
  endpoints: { session, chat, conversation },
  cors: { allowedOrigins, devOrigins, maxAgeSeconds },    // köken listesi
  validation: { maxMessageLength, maxRequestBodySize, maxDetails }, // 4.096 bayt, 256 KiB, en çok 20 alan
  session: { ttlSeconds, expectedHostnames },             // 900 saniye, Turnstile alan adları
  llms: { site },                                         // metnin okunduğu site
  localization: { defaultLocale, supportedLocales },
} as const;
```

Oturum sayacının sınırı ve cron ifadesi `wrangler.jsonc`'tadır.

---

## Geliştirme

```bash
npm install
cp .dev.vars.example .dev.vars
npx wrangler d1 migrations apply artek-ai-logs --local
npm run dev        # wrangler dev, http://localhost:8789
npm run typecheck  # tsc, kaynak ve testler
npm test           # vitest
```

`.dev.vars.example` Turnstile'ın her zaman geçen test anahtarını taşır. Yerelde de model gateway üzerinden çağrılır, bu yüzden `.dev.vars`'a gateway'in adresi (`ANTHROPIC_BASE_URL`) ve token'ı (`CF_AIG_TOKEN`) yazılır. Her tur harcama yapar.

---

## Testler

Testler Cloudflare'in Vitest eklentisiyle (`@cloudflare/vitest-plugin`) worker'ın kendi çalışma zamanında koşar. Sunucu açılmaz, ağa çıkılmaz: gateway, site metni ve Turnstile `test/harness.mts` içinde sahte olarak yanıtlanır, başka bir adrese giden çağrı testi düşürür. Her alanın kendi dosyası vardır (`test/*.mts`). `contract.mts` istek hattının sözleşmesini tutar.

`Test ai-worker` iş akışı (`.github/workflows/test-ai-worker.yml`) her push'ta tip denetimini, paketlemeyi (`wrangler deploy --dry-run`), D1 göçünü ve testleri koşar.

---

## Deploy

Deploy yalnız elle istenir ve yalnız bu daldan yapılır:

```bash
.github/scripts/deploy.sh
```

Betik `Deploy ai-worker` iş akışını (`.github/workflows/deploy-ai-worker.yml`) `workers/ai-worker` dalında tetikler. İş akışı başka bir daldan gelen isteği reddeder, `Test ai-worker`'ı koşar ve geçerse `deploy-ec2` runner'ında `wrangler deploy` ile yayınlar.

- **Depo sırları:** `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (yalnız Wrangler'ın kimliği, iş sonunda silinir)
- **Sıra:** site, worker'dan önce deploy edilir. Geri dönüşte sıra terstir, önce worker, sonra site. İş akışı deploy'dan önce sitenin metnini iki dilde ister. 404 ya da metin yerine bir sayfa alırsa durur. Başka bir cevabı uyarı olarak yazar ve sürer, bu yüzden uyarılar okunur
- **Geri alma:** `npx wrangler versions list` sürümleri gösterir, `npx wrangler rollback <sürüm>` seçileni yeniden yayımlar. Ardından daldaki değişiklik geri alınır, yoksa sonraki deploy onu yeniden getirir
- **Çalışma anı secret'ları:** Cloudflare'de durur, `wrangler secret put` ile konur, CI'a girmez
- **Alan adı:** `ai.artek.tc` Cloudflare panelinde worker'a bağlıdır, `wrangler.jsonc` rota taşımaz ve deploy bu bağa dokunmaz
- **İlk deploy'dan önce:** gateway (`artektc-site`) kurulur, D1 oluşturulup göç uzakta uygulanır, Turnstile widget'ı açılır ve dört secret konur

---

## Proje Yapısı

```
workers/ai-worker (dal kökü)
├── .github/
│   ├── scripts/
│   │   └── deploy.sh
│   └── workflows/
│       ├── deploy-ai-worker.yml
│       └── test-ai-worker.yml
├── migrations/
│   └── 0001_initial_schema.sql
├── src/
│   ├── index.ts
│   ├── config.ts
│   ├── cors.ts
│   ├── types.ts
│   ├── translations.ts
│   ├── markdown.d.ts
│   ├── claude/
│   │   ├── date.ts
│   │   ├── manager.ts
│   │   └── prompts/
│   │       └── system-prompt.md
│   ├── integrity/
│   │   ├── chain.ts
│   │   └── normalize.ts
│   ├── llms/
│   │   └── context.ts
│   ├── records/
│   │   └── retention.ts
│   ├── session/
│   │   ├── conversation.ts
│   │   ├── rate.ts
│   │   ├── token.ts
│   │   └── turnstile.ts
│   ├── utils/
│   │   ├── body.ts
│   │   ├── errors.ts
│   │   ├── logging.ts
│   │   └── sse.ts
│   ├── validation/
│   │   └── request.ts
│   └── visitor/
│       └── origin.ts
├── test/
│   ├── harness.mts
│   ├── contract.mts
│   ├── ...           (alan başına bir dosya)
│   ├── env.d.ts
│   └── tsconfig.json
├── .dev.vars.example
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

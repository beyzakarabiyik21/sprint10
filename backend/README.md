# Kampüs Etkinlikleri — Backend

Node + Express + Mongoose ile yazılmış REST API. Veriler MongoDB Atlas'ta tutulur; sunucu kapanıp açılınca POST ile eklenen kayıtlar durur.

Beyza Karabiyik · 2416501003

## Çalıştırma

```bash
cd backend
npm install
cp .env.example .env   # MONGODB_URI'yi kendi adresinle değiştir
npm run seed           # 6 örnek etkinliği veritabanına yazar
npm run dev
```

Sunucu `http://localhost:3000` adresinde açılır. Kontrol için tarayıcıda `http://localhost:3000/health` adresini açın.

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | `node --watch` ile başlatır, dosya değişince sunucu yeniden başlar |
| `npm start` | Sunucuyu normal başlatır |
| `npm run seed` | Koleksiyonu boşaltır, 6 örnek etkinlik ekler (kaç kez çalışırsa çalışsın 6 kayıt) |

## Ortam değişkenleri

| Değişken | Açıklama | Varsayılan |
| --- | --- | --- |
| `PORT` | Sunucunun dinlediği port | `3000` |
| `MONGODB_URI` | MongoDB bağlantı adresi (`/kampus` veritabanı) | — (zorunlu) |

`.env` dosyası GitHub'a gönderilmez. `.env.example` içinde yalnızca yer tutucu (`mongodb://127.0.0.1:27017/kampus`) bulunur; gerçek Atlas adresi ve şifre sadece kendi `.env` dosyanıza yazılır.

## REST sözleşmesi

| Method | Endpoint | Amaç | Başarılı | Hata | Durum |
| --- | --- | --- | --- | --- | --- |
| GET | `/health` | Sunucu ayakta mı? | 200 | — | Çalışıyor |
| GET | `/events` | Listeyi getir, tarihe göre sıralı (`?search=atölye` başlıkta arar, `?category=Atölye` filtreler; ikisi birlikte de kullanılabilir) | 200 | — | Çalışıyor |
| GET | `/events/upcoming` | Bugün ve sonrası, en yakın önce | 200 | — | Çalışıyor |
| GET | `/events/:id` | Tek etkinlik (`:id` = MongoDB `_id`) | 200 | 404 | Çalışıyor |
| POST | `/events` | Yeni etkinlik | 201 | 400 | Çalışıyor |
| PATCH | `/events/:id` | Sadece gönderilen alanları güncelle, güncel kaydı döndür | 200 | 400, 404 | Çalışıyor |
| DELETE | `/events/:id` | Sil (yanıt gövdesi yok) | 204 | 404 | Çalışıyor |

**Status code'lar:** 200 tamam · 201 oluşturuldu · 204 içerik yok · 400 eksik/yanlış veri · 404 bulunamadı (geçersiz biçimli id dahil) · 500 beklenmeyen sunucu hatası

Bütün hatalar aynı biçimde döner:

```json
{ "error": { "message": "Event not found" } }
```

### POST /events gövdesi

Kurallar `src/models/event-model.js` içindeki schema'dadır; uymayan istek `400` döner:

- `title` zorunlu, 3–100 karakter, baş/son boşluk silinir
- `category` zorunlu, yalnızca `Seminer`, `Atölye`, `Söyleşi`, `Yarışma`
- `date` zorunlu, `"GG-AA-YYYY"` biçiminde (`"20-12-2026"`); `"2026-12-20"` ya da `"31-02-2026"` → 400. Veritabanında `Date` olarak tutulur, yanıtta yine `"GG-AA-YYYY"` döner
- `capacity` en az `0` (varsayılan `0`), `description` en fazla 500 karakter
- `time`, `location`, `description` gönderilmezse boş metin
- `createdAt` ve `updatedAt` otomatik eklenir (`timestamps`)

### PATCH /events/:id

Sadece gönderilen alanlar değişir; aynı schema kuralları (`runValidators`) burada da geçerlidir.

| Body | Sonuç |
| --- | --- |
| `{ "capacity": 55 }` | 200 · sadece capacity değişir |
| `{ }` | 400 · Body is empty |
| `{ "category": "Parti" }` | 400 · enum dışı |
| `{ "_id": "abc" }` | 400 · `_id`, `createdAt`, `updatedAt`, `__v` değiştirilemez |
| olmayan ya da geçersiz id | 404 · Event not found |

```json
{
  "title": "Git Atölyesi",
  "category": "Atölye",
  "date": "01-12-2026",
  "time": "14:00",
  "location": "SDÜ Mühendislik Fakültesi Bilgisayar Laboratuvarı 1",
  "description": "Git ve GitHub ile ilk adımlar.",
  "capacity": 30
}
```

## Postman

`requests/kampus-api.json` (Kampüs API · Sprint 9) Postman'e içe aktarılabilir (Import → dosyayı seç). Çalıştırmadan önce `npm run seed`, sonra `npm run dev`. Collection'a sağ tık → Run collection → Run: **18 istek, 45 test**, hepsi yeşil.

id'ler elle girilmez: 02 listedeki ilk `_id`'yi, 05 yeni oluşan kaydın `_id`'sini kaydeder. PATCH ve DELETE o yeni kayıtla çalışır, seed verisi bozulmaz.

| İstekler | Ne test eder |
| --- | --- |
| 01–04 | health, liste, tek kayıt, 404 |
| 05–07 | POST ve tarih biçimi GG-AA-YYYY |
| 08–13 | PATCH (200, 400, 404) |
| 14–15 | `?search` ve `?category` |
| 16 | `/events/upcoming` (geçmiş tarihliler elenir, en yakın önce) |
| 17–18 | DELETE (204, tekrar silince 404) |

Terminalden aynı test: `newman run https://webdersi.vercel.app/test.json`. Son çalıştırmanın sonucu `requests/run-results.json` dosyasındadır.

## Sprint 10: Kayıt, giriş ve JWT

`.env` dosyasına iki satır daha gerekir (`.env.example`'a bakın). Secret üretmek için:

```
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

`JWT_SECRET` ya da `JWT_EXPIRES_IN` yoksa sunucu açılmaz. Kodda yedek secret yoktur.

| Endpoint | Token | Yanıt |
| --- | --- | --- |
| `POST /auth/register` | – | 201 kullanıcı; eksik alan / 6 karakterden kısa parola 400; aynı e-posta 409 |
| `POST /auth/login` | – | 200 `{ token, user }`; yanlış parola ve olmayan e-posta aynı mesajla 401 |
| `GET /auth/me` | ✓ | 200 token sahibi; token yok, bozuk, Bearer'sız, süresi dolmuş 401 |
| `POST /events` | ✓ | 201; `owner` token'dan gelir, body'deki yok sayılır |
| `PATCH /events/:id` | ✓ | 200 sahibi; başkası 403; `owner` değiştirilemez (400) |
| `DELETE /events/:id` | ✓ | 204 sahibi; başkası 403 |
| `GET /events…` | – | Sprint 9'daki gibi herkese açık |

Parolalar bcrypt hash olarak `passwordHash` alanında durur; bu alan hiçbir yanıtta görünmez. Seed, rastgele parolalı bir seed kullanıcısı oluşturup örnek etkinliklerin sahibi yapar.

`requests/sprint10-auth.json` (Kampüs API · Sprint 10): A ve B kullanıcısını kaydeder, giriş token'larını collection değişkenine (`tokenA`, `tokenB`) kaydeder ve sahiplik senaryosunu dener. Her çalıştırmada yeni e-postalar üretir. `npm run dev` açıkken: `npx newman run requests/sprint10-auth.json` → **22 istek, 41 test**.

## Klasör yapısı

```
backend/
  src/
    app.js                         Express uygulaması, middleware, route'ları bağlar
    server.js                      .env'i okur, önce veritabanına bağlanır, sonra portu dinler
    seed.js                        npm run seed: etkinlik ve kullanıcıları boşaltır, seed kullanıcısı + örnek veriyi ekler
    utils/date.js                  "GG-AA-YYYY" ↔ Date çevirisi, bugünün başı
    config/database.js             MongoDB bağlantısı (URI .env'den)
    middleware/auth.js             Bearer token'ı doğrular (verify), req.user = { id }
    models/user-model.js           User schema'sı (passwordHash yanıtlara girmez)
    models/event-model.js          Event schema'sı ve modeli (owner → User)
    data/seed-events.js            6 örnek etkinlik (2'si geçmiş tarihli; id yok, MongoDB _id verir)
    routes/auth-routes.js          /auth/register, /auth/login, /auth/me
    routes/event-routes.js         Hangi adres hangi fonksiyona gider (yazmalar auth ister)
    controllers/auth-controller.js Kayıt, giriş (JWT), me
    controllers/event-controller.js Event modeliyle okur/yazar, sahiplik kontrolü (403)
  requests/kampus-api.json         Sprint 9 Postman koleksiyonu (18 istek, 45 test)
  requests/sprint10-auth.json      Sprint 10 Postman koleksiyonu (22 istek, 41 test)
  requests/run-results.json        Son Runner/Newman sonucu
  .env.example
  .gitignore
  package.json
```

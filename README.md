# Speedcubing Türkiye canlı sonuç

Yarışma sonuçlarını canlı yayınlayan site ve yönetim paneli. Derleme gerektirmez: statik dosyalar, veri ve giriş için Firebase.

## Kurulum (bir kez)

`rubikkupyarismasi` Firebase projesine erişimi olan biri [Firebase konsolunda](https://console.firebase.google.com/project/rubikkupyarismasi) şunları yapar:

1. **Authentication → Sign-in method**: "Email/Password" yöntemini açın.
2. **Authentication → Users → Add user**: e-posta `yonetici@rubikkupyarismasi.firebaseapp.com`, şifre olarak yönetici şifreniz. Şifreyi bu depoya yazmayın.
3. **Firestore Database → Rules**: içeriği [`firestore.rules`](firestore.rules) ile değiştirip "Publish" deyin. Bu adımdan sonra eski site skor kaydedemez. Projede başka uygulama varsa onun kurallarını da ekleyin.
4. **Authentication → Settings → Authorized domains**: sitenin yayınlanacağı alan adını ekleyin.

Siteyi yayınlamak için depoda **Settings → Pages → Deploy from a branch → main / (root)** seçin. Ücretsiz GitHub hesabında Pages için deponun herkese açık olması gerekir. Depoda gizli bilgi yoktur.

Kendi Firebase projenizi kullanacaksanız bir web uygulaması ve Firestore veritabanı oluşturun, `js/config.js` içindeki ayarları değiştirin, sonra aynı adımları uygulayın. Yönetici e-postası `js/config.js` ve `firestore.rules` içinde aynı olmalıdır. Eski siteden aktarma yalnızca eski projede çalışır.

## Kullanım

- Panel: `#yonetim` (menüde "Yönetici girişi"). Yalnızca şifre sorulur.
- İlk girişte "Eski siteden aktar" yarışmacıları ve skorları alır.
- Sıra: turu başlat, sonuçları gir, turu bitir, sonraki turu başlat. Üst tura çıkanlar kendiliğinden listelenir.
- Şifre değiştirme: Firebase konsolunda kullanıcıyı silip aynı e-posta ve yeni şifreyle yeniden ekleyin.
- Adrese `?demo` eklemek siteyi örnek veriyle, Firebase'siz açar.

## WCA kuralları

1 Nisan 2026 sürümüne göre: Ao5, Mo3, Bo3, Bo5; DNF/DNS; yuvarlama (9f1, 9f2); eşitlikte en iyi çözüm ve ortak derece (9f14, 9f15); baraj (9g); süre sınırı (A1a); en fazla %75 tur atlama (9p1); tur sayısı uyarısı (9m). Üst tur sınırında eşitlik varsa eşitlerin tamamı çıkar, %75 aşılıyorsa tamamı kalır.

Desteklenmeyenler: FMC, Multi-Blind, Head to Head, Dual Rounds. DNF'te geçen süre kaydedilmediği için toplam süre sınırında elle kontrol gerekir.

## Geliştirme

`python3 -m http.server` ile açın, `node --test tests/*.mjs` ile hesaplama testlerini çalıştırın. Yazı tipi Sofia Sans (OFL), ikonlar `@cubing/icons` (MIT).

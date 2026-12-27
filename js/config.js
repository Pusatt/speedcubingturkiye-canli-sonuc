// Firebase bağlantı ayarları. Bunlar gizli değildir: tarayıcıya zaten gönderilir.
// Güvenliği firestore.rules ve yönetici hesabı sağlar. ŞİFREYİ BU DOSYAYA YAZMAYIN.
export const firebaseConfig = {
  apiKey: "AIzaSyAjAfs2Eab4UIEb5fMJDObqbonxVhgaV5U",
  authDomain: "rubikkupyarismasi.firebaseapp.com",
  projectId: "rubikkupyarismasi",
  storageBucket: "rubikkupyarismasi.firebasestorage.app",
  messagingSenderId: "674707293469",
  appId: "1:674707293469:web:63d70a1736149af53c8df4",
};

// Firebase Authentication'da açılan tek yönetici hesabı. firestore.rules ile aynı olmalı.
export const ADMIN_EMAIL = "yonetici@rubikkupyarismasi.firebaseapp.com";

// Veritabanındaki klasör adı. Yeni bir yarışma için değiştirin (ör. "2027-bahar").
export const COMPETITION_ID = "2026";

// true: Firebase'e bağlanmaz, örnek veriyle çalışır. Adrese ?demo eklemek de aynı işi yapar.
export const DEMO = false;

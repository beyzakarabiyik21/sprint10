import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";

const PORT = process.env.PORT || 3000;

// Secret yoksa token imzalanamaz: hemen dur (yedek değer YOK)
for (const key of ["JWT_SECRET", "JWT_EXPIRES_IN"]) {
  if (!process.env[key]) {
    console.error(`${key} tanımlı değil (.env dosyasını kontrol edin)`);
    process.exit(1);
  }
}

// Önce veritabanı, sonra sunucu
try {
  await connectDatabase();
  app.listen(PORT, () => console.log(`API: http://localhost:${PORT}`));
} catch (err) {
  console.error(`Bağlanılamadı: ${err.message}`);
  process.exit(1);
}

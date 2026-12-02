import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "./config/database.js";
import { Event } from "./models/event-model.js";
import { User } from "./models/user-model.js";
import { seedEvents } from "./data/seed-events.js";

try {
  await connectDatabase();

  // 1. Etkinlikleri VE kullanıcıları temizle (yoksa 2. çalıştırmada unique hatası)
  await Event.deleteMany({});
  await User.deleteMany({});

  // 2. Seed kullanıcısı: parolası rastgele, veritabanında yalnızca hash'i durur
  const randomPassword = crypto.randomBytes(24).toString("hex");
  const seedUser = await User.create({
    name: "Seed Kullanıcısı",
    email: "seed@kampus.local",
    passwordHash: await bcrypt.hash(randomPassword, 10),
  });

  // 3-4. Bütün örnek etkinliklerin sahibi seed kullanıcısı
  const created = await Event.insertMany(
    seedEvents.map((event) => ({ ...event, owner: seedUser._id }))
  );
  console.log(`1 kullanıcı ve ${created.length} etkinlik eklendi`);
} catch (err) {
  console.error(`Seed başarısız: ${err.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}

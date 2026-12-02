import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/user-model.js";

const LOGIN_HATASI = "Invalid email or password";

function hata(res, status, message) {
  return res.status(status).json({ error: { message } });
}

// findOne'da da modeldeki gibi küçük harf + boşluksuz arayalım
function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

// POST /auth/register
export async function register(req, res, next) {
  try {
    // 1. Body'den alanlar
    const { name, email, password } = req.body ?? {};

    // 2. Eksik alan → 400
    if (!name || !email || !password) {
      return hata(res, 400, "name, email and password are required");
    }
    if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
      return hata(res, 400, "name, email and password must be strings");
    }

    // 3. Kısa parola → 400
    if (password.length < 6) {
      return hata(res, 400, "Password must be at least 6 characters");
    }

    // 4. Aynı e-posta → 409
    const mevcut = await User.findOne({ email: normalizeEmail(email) });
    if (mevcut) {
      return hata(res, 409, "Email is already registered");
    }

    // 5. Hash (await unutulursa veritabanına Promise yazılır)
    const passwordHash = await bcrypt.hash(password, 10);

    // 6. Kaydet
    const user = await User.create({ name, email, passwordHash });

    // 7. 201 — passwordHash toJSON ayarı sayesinde yanıtta yok
    res.status(201).json(user);
  } catch (err) {
    // Aynı anda iki kayıt isteği gelirse unique index yakalar
    if (err.code === 11000) return hata(res, 409, "Email is already registered");
    if (err.name === "ValidationError") return hata(res, 400, err.message);
    next(err);
  }
}

// POST /auth/login
export async function login(req, res, next) {
  try {
    // 1. Body'den alanlar
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return hata(res, 401, LOGIN_HATASI);
    }

    // 2-3. Kullanıcı yoksa → 401 (parola yanlışla AYNI mesaj)
    const user = await User.findOne({ email: normalizeEmail(email) });
    if (!user) return hata(res, 401, LOGIN_HATASI);

    // 4. Parola hash'le uyuşuyor mu? (=== ile olmaz, salt var)
    const dogru = await bcrypt.compare(password, user.passwordHash);
    if (!dogru) return hata(res, 401, LOGIN_HATASI);

    // 5. Token: payload'da yalnızca sub = kullanıcının _id'si
    const token = jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN,
    });

    // 6. 200 { token, user }
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
}

// GET /auth/me (önce auth middleware çalışır, req.user.id dolu gelir)
export async function me(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) return hata(res, 401, "Invalid token");
    const user = await User.findById(req.user.id);
    // Token geçerli ama kullanıcı silinmiş olabilir
    if (!user) return hata(res, 401, "User no longer exists");
    res.json(user);
  } catch (err) {
    next(err);
  }
}

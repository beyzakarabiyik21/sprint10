import jwt from "jsonwebtoken";

function unauthorized(res, message) {
  return res.status(401).json({ error: { message } });
}

// Korumalı rotalardan önce: "Bu isteği gönderen kim?"
export function auth(req, res, next) {
  // 1. Authorization başlığı
  const header = req.headers.authorization;

  // 2. Yoksa ya da "Bearer " ile başlamıyorsa → 401
  if (!header || !header.startsWith("Bearer ")) {
    return unauthorized(res, "Authorization token is missing");
  }

  // 3. "Bearer " kısmını at
  const token = header.slice("Bearer ".length).trim();
  if (!token) return unauthorized(res, "Authorization token is missing");

  try {
    // 4. decode DEĞİL verify: imza ve süre kontrol edilir
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.sub) return unauthorized(res, "Invalid token");

    // 6. Kimlik bilgisi controller'a
    req.user = { id: payload.sub };

    // 7. Devam
    next();
  } catch {
    // 5. Bozuk, sahte (başka secret) ya da süresi dolmuş → 401
    return unauthorized(res, "Invalid or expired token");
  }
}

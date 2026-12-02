import mongoose from "mongoose";
import { Event } from "../models/event-model.js";
import { todayStart } from "../utils/date.js";

// PATCH ile değiştirilemeyen alanlar
const KORUNAN_ALANLAR = ["_id", "owner", "createdAt", "updatedAt", "__v"];

// "Seni tanıyorum ama bu senin değil"
function forbidden(res) {
  return res.status(403).json({ error: { message: "You are not the owner of this event" } });
}

// owner ObjectId, req.user.id metin: === her zaman false olur → equals ile karşılaştır
function isOwner(event, userId) {
  return event.owner.equals(userId);
}

// Aynı 404 tek yerde
function notFound(res) {
  return res.status(404).json({ error: { message: "Event not found" } });
}

// Schema kuralına uymayan veri (ValidationError) ya da çevrilemeyen değer (CastError) → 400
function isBadInput(err) {
  return err.name === "ValidationError" || err.name === "CastError";
}

// GET /events (?search=atölye, ?category=Atölye isteğe bağlı)
export async function getEvents(req, res, next) {
  try {
    const { category, search } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (search) {
      // ( * ? gibi işaretler aramayı bozmasın
      const guvenli = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.title = { $regex: guvenli, $options: "i" };
    }
    const events = await Event.find(filter).sort({ date: 1 });
    res.json(events);
  } catch (err) {
    next(err);
  }
}

// GET /events/upcoming: bugün ve sonrası, en yakın önce
export async function getUpcomingEvents(req, res, next) {
  try {
    const events = await Event.find({ date: { $gte: todayStart() } }).sort({ date: 1, time: 1 });
    res.json(events);
  } catch (err) {
    next(err);
  }
}

// GET /events/:id
export async function getEventById(req, res, next) {
  try {
    // Geçersiz biçimli id ("yok") CastError → 500 olmasın, 404 dönsün
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const event = await Event.findById(req.params.id);
    if (!event) return notFound(res);
    res.json(event);
  } catch (err) {
    next(err);
  }
}

// POST /events: doğrulamayı schema yapar, controller 400'e çevirir
export async function createEvent(req, res, next) {
  try {
    // Önce body, SONRA owner: body'deki sahte owner ezilir, token'daki kazanır
    const event = await Event.create({ ...(req.body ?? {}), owner: req.user.id });
    res.status(201).json(event);
  } catch (err) {
    if (isBadInput(err)) {
      return res.status(400).json({ error: { message: err.message } });
    }
    next(err);
  }
}

// PATCH /events/:id: önce bul → 404 → sahip mi (403) → sonra güncelle
export async function updateEvent(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const event = await Event.findById(req.params.id);
    if (!event) return notFound(res);
    if (!isOwner(event, req.user.id)) return forbidden(res);

    const body = req.body ?? {};
    if (Object.keys(body).length === 0) {
      return res.status(400).json({ error: { message: "Body is empty" } });
    }
    const korunan = Object.keys(body).filter((k) => KORUNAN_ALANLAR.includes(k));
    if (korunan.length > 0) {
      return res
        .status(400)
        .json({ error: { message: `${korunan.join(", ")} cannot be changed` } });
    }

    // Filtrede owner da var: bulma ile güncelleme arasında sahiplik değişemez
    const updated = await Event.findOneAndUpdate({ _id: event._id, owner: event.owner }, body, {
      returnDocument: "after", // güncellenmiş kaydı döndür
      runValidators: true, // schema kuralları burada da çalışsın
    });
    if (!updated) return notFound(res);
    res.json(updated);
  } catch (err) {
    if (isBadInput(err)) {
      return res.status(400).json({ error: { message: err.message } });
    }
    next(err);
  }
}

// DELETE /events/:id: önce bul → 404 → 403 → sil, 204 gövde yok
export async function deleteEvent(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const event = await Event.findById(req.params.id);
    if (!event) return notFound(res); // ikinci silme de buraya
    if (!isOwner(event, req.user.id)) return forbidden(res);
    await event.deleteOne();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

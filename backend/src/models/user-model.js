import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // lowercase + trim: "Ayse@X.com " ile "ayse@x.com" aynı hesap sayılır
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Düz parola asla yazılmaz; alan adı da içinde hash olduğunu söyler
    passwordHash: { type: String, required: true },
  },
  {
    timestamps: true,
    toJSON: {
      // res.json sırasında hash ve __v hiçbir yanıta sızmasın
      transform(doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model("User", userSchema);

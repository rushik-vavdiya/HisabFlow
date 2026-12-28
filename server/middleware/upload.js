import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { apiError } from "../utils/api.js";

export const UPLOAD_DIR = path.resolve(import.meta.dirname, "../uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXTENSIONS = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "application/pdf": ".pdf" };

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${EXTENSIONS[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (EXTENSIONS[file.mimetype]) return cb(null, true);
    cb(apiError(400, "Upload a JPG, PNG, WEBP or PDF file"));
  },
});

export const uploadFile = upload.single("file");

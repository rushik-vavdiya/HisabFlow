// Usage: npm run create-admin -- "Name" email password
import "./database.js";
import mongoose from "mongoose";
import { connectDatabase } from "./database.js";
import { PLATFORM_ROLES } from "./roles.js";
import { User } from "../models/User.js";
import { registerSchema } from "../validators/authValidator.js";

const [name, email, password] = process.argv.slice(2);
const parsed = registerSchema.safeParse({ name, email, password });
if (!parsed.success) {
  console.error('Usage: npm run create-admin -- "Name" email password');
  console.error(parsed.error.issues.map((issue) => `- ${issue.path.join(".")}: ${issue.message}`).join("\n"));
  process.exit(1);
}

try {
  await connectDatabase();
  const existing = await User.findOne({ email: parsed.data.email });
  if (existing) {
    Object.assign(existing, { role: PLATFORM_ROLES.SUPER_ADMIN, isEmailVerified: true, isActive: true });
    await existing.save();
  } else {
    await User.create({ ...parsed.data, role: PLATFORM_ROLES.SUPER_ADMIN, isEmailVerified: true });
  }
  console.log(`Super admin ready: ${parsed.data.email}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.connection.close();
}

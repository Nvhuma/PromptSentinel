import { db } from "./db";
import { users } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function fixPasswordFormats() {
  console.log("🔧 Fixing password formats...");

  try {
    // Get all users with bcrypt format passwords
    const usersWithBcryptPasswords = await db.select()
      .from(users)
      .where(sql`password LIKE '$2b$%'`);

    console.log(`Found ${usersWithBcryptPasswords.length} users with bcrypt passwords`);

    // Define default passwords
    const userPasswords: Record<string, string> = {
      'admin': 'admin123',
      'security.admin': 'password123',
      'policy.manager': 'password123',
      'team.manager': 'password123',
      'employee': 'password123'
    };

    for (const user of usersWithBcryptPasswords) {
      const password = userPasswords[user.username] || 'password123';
      const hashedPassword = await hashPassword(password);
      
      await db.update(users)
        .set({ password: hashedPassword })
        .where(eq(users.id, user.id));
      
      console.log(`✅ Updated password for user: ${user.username}`);
    }

    console.log("🎉 Password format fixing completed!");

  } catch (error) {
    console.error("❌ Error fixing passwords:", error);
    throw error;
  }
}

// Run fixing if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  fixPasswordFormats()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("Password fixing failed:", error);
      process.exit(1);
    });
}

export { fixPasswordFormats };
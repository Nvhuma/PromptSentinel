import { db } from "./db";
import { organizations, users, policies, trainingModules } from "@shared/schema";
import { eq } from "drizzle-orm";
import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function seedDatabase() {
  console.log("🌱 Starting database seeding...");

  try {
    // Check if organization already exists
    const existingOrg = await db.select().from(organizations).where(eq(organizations.domain, "example.com")).limit(1);
    
    let orgId: string;
    if (existingOrg.length === 0) {
      // Create demo organization
      const [org] = await db.insert(organizations).values({
        name: "Demo Corporation",
        domain: "example.com",
        industry: "Technology",
        size: "50-200",
        settings: {
          allowedDomains: ["example.com"],
          requireMFA: false,
          sessionTimeout: 3600
        }
      }).returning();
      
      orgId = org.id;
      console.log("✅ Created demo organization");
    } else {
      orgId = existingOrg[0].id;
      console.log("ℹ️  Demo organization already exists");
    }

    // Check if admin user already exists
    const existingAdmin = await db.select().from(users).where(eq(users.username, "admin")).limit(1);
    
    if (existingAdmin.length === 0) {
      // Create admin user
      const hashedPassword = await hashPassword("admin123");
      
      await db.insert(users).values({
        username: "admin",
        email: "admin@example.com",
        password: hashedPassword,
        firstName: "System",
        lastName: "Administrator",
        role: "super_admin",
        organizationId: orgId,
        department: "IT",
        isActive: true
      });
      
      console.log("✅ Created admin user (username: admin, password: admin123)");
    } else {
      console.log("ℹ️  Admin user already exists");
      
      // Update password format if needed
      const admin = existingAdmin[0];
      if (!admin.password || !admin.password.includes(".")) {
        const hashedPassword = await hashPassword("admin123");
        await db.update(users)
          .set({ password: hashedPassword })
          .where(eq(users.id, admin.id));
        console.log("✅ Updated admin password format");
      }
    }

    // Create demo users with different roles if they don't exist
    const demoUsers = [
      {
        username: "security_admin",
        email: "security@example.com",
        firstName: "Security",
        lastName: "Admin",
        role: "security_admin" as const,
        department: "Security"
      },
      {
        username: "policy_manager",
        email: "policy@example.com",
        firstName: "Policy",
        lastName: "Manager",
        role: "policy_manager" as const,
        department: "Compliance"
      },
      {
        username: "employee",
        email: "employee@example.com",
        firstName: "John",
        lastName: "Employee",
        role: "standard_employee" as const,
        department: "Marketing"
      }
    ];

    for (const user of demoUsers) {
      const existing = await db.select().from(users).where(eq(users.username, user.username)).limit(1);
      
      if (existing.length === 0) {
        const hashedPassword = await hashPassword("password123");
        
        await db.insert(users).values({
          ...user,
          password: hashedPassword,
          organizationId: orgId,
          isActive: true
        });
        
        console.log(`✅ Created ${user.role} user (username: ${user.username})`);
      } else {
        console.log(`ℹ️  User ${user.username} already exists`);
        
        // Update password format if needed
        const existingUser = existing[0];
        if (!existingUser.password || !existingUser.password.includes(".")) {
          const hashedPassword = await hashPassword("password123");
          await db.update(users)
            .set({ password: hashedPassword })
            .where(eq(users.id, existingUser.id));
          console.log(`✅ Updated ${user.username} password format`);
        }
      }
    }

    // Create sample policy if it doesn't exist
    const existingPolicy = await db.select().from(policies).where(eq(policies.name, "Default AI Usage Policy")).limit(1);
    
    if (existingPolicy.length === 0) {
      // Get admin user for createdBy
      const adminUser = await db.select().from(users).where(eq(users.username, "admin")).limit(1);
      
      if (adminUser.length > 0) {
        await db.insert(policies).values({
          organizationId: orgId,
          name: "Default AI Usage Policy",
          description: "Basic policy for AI tool usage monitoring and compliance",
          rules: {
            allowedTools: ["chatgpt", "gemini"],
            blockedTools: [],
            requireApproval: ["claude", "midjourney"],
            maxSessionDuration: 3600,
            piiDetection: true,
            dataRetention: 90
          },
          isActive: true,
          createdBy: adminUser[0].id
        });
        
        console.log("✅ Created default AI usage policy");
      }
    } else {
      console.log("ℹ️  Default policy already exists");
    }

    // Create sample training modules if they don't exist
    const existingModule = await db.select().from(trainingModules).where(eq(trainingModules.title, "AI Security Fundamentals")).limit(1);
    
    if (existingModule.length === 0) {
      const adminUser = await db.select().from(users).where(eq(users.username, "admin")).limit(1);
      
      if (adminUser.length > 0) {
        await db.insert(trainingModules).values({
          organizationId: orgId,
          title: "AI Security Fundamentals",
          description: "Learn the basics of secure AI tool usage and data protection",
          content: {
            sections: [
              {
                title: "Introduction to AI Security",
                content: "Understanding the risks and benefits of AI tools in the workplace"
              },
              {
                title: "Data Protection Best Practices",
                content: "How to protect sensitive information when using AI tools"
              }
            ]
          },
          quizQuestions: [
            {
              question: "What should you do before sharing sensitive data with an AI tool?",
              options: ["Share it immediately", "Check company policy first", "Ignore the warnings"],
              correctAnswer: 1
            }
          ],
          isActive: true,
          createdBy: adminUser[0].id
        });
        
        console.log("✅ Created sample training module");
      }
    } else {
      console.log("ℹ️  Sample training module already exists");
    }

    console.log("🎉 Database seeding completed successfully!");
    console.log("\nDemo credentials:");
    console.log("Admin: username=admin, password=admin123");
    console.log("Security Admin: username=security_admin, password=password123");
    console.log("Policy Manager: username=policy_manager, password=password123");
    console.log("Employee: username=employee, password=password123");

  } catch (error) {
    console.error("❌ Error seeding database:", error);
    throw error;
  }
}

// Run seeding if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("Seeding failed:", error);
      process.exit(1);
    });
}

export { seedDatabase };
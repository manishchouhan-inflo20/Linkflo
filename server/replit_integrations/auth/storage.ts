import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq } from "drizzle-orm";
import { glyphRecords, symbolSets, secretGlyphs, auditLog, userConsents, userKeys } from "@shared/schema";

export interface IAuthStorage {
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    if (userData.email) {
      const [existingByEmail] = await db
        .select()
        .from(users)
        .where(eq(users.email, userData.email));

      if (existingByEmail && existingByEmail.id !== userData.id) {
        const oldId = existingByEmail.id;
        const newId = userData.id;

        await db.transaction(async (tx) => {
          await tx.update(glyphRecords).set({ createdBy: newId }).where(eq(glyphRecords.createdBy, oldId));
          await tx.update(secretGlyphs).set({ userId: newId }).where(eq(secretGlyphs.userId, oldId));
          await tx.update(symbolSets).set({ createdBy: newId }).where(eq(symbolSets.createdBy, oldId));
          await tx.update(auditLog).set({ userId: newId }).where(eq(auditLog.userId, oldId));
          await tx.update(userConsents).set({ userId: newId }).where(eq(userConsents.userId, oldId));
          await tx.update(userKeys).set({ userId: newId }).where(eq(userKeys.userId, oldId));
          await tx.delete(users).where(eq(users.id, oldId));
        });
      }
    }

    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();

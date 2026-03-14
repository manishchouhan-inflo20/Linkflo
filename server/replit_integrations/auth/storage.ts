import { users, type User, type UpsertUser } from "@shared/models/auth";
import { db } from "../../db";
import { eq } from "drizzle-orm";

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
    const profileFields = {
      email: userData.email,
      firstName: userData.firstName,
      lastName: userData.lastName,
      profileImageUrl: userData.profileImageUrl,
      updatedAt: new Date(),
    };

    if (userData.infloUserKey) {
      const [existingByKey] = await db
        .select()
        .from(users)
        .where(eq(users.infloUserKey, userData.infloUserKey));

      if (existingByKey) {
        const [updated] = await db
          .update(users)
          .set(profileFields)
          .where(eq(users.id, existingByKey.id))
          .returning();
        return updated;
      }
    }

    if (userData.email) {
      const [existingByEmail] = await db
        .select()
        .from(users)
        .where(eq(users.email, userData.email));

      if (existingByEmail) {
        const [updated] = await db
          .update(users)
          .set({ ...profileFields, infloUserKey: userData.infloUserKey })
          .where(eq(users.id, existingByEmail.id))
          .returning();
        return updated;
      }
    }

    const [user] = await db
      .insert(users)
      .values({
        infloUserKey: userData.infloUserKey,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        profileImageUrl: userData.profileImageUrl,
      })
      .returning();
    return user;
  }
}

export const authStorage = new AuthStorage();

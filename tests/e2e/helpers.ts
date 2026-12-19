import { config } from "dotenv";
import { createConfirmedUser as insertUser } from "../../src/server/accounts";

config({ path: ".env.local" });
config();

export async function createConfirmedUser(email: string, password = "password12") {
  await insertUser(email, password, email.split("@")[0] ?? "Member");
  return { email, password };
}

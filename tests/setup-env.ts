import { config } from "dotenv";

config({ path: ".env.local" });
config();

process.env.DATABASE_URL ??=
  "postgres://ourturntable:ourturntable@127.0.0.1:54329/ourturntable";
process.env.APP_ENV ??= "test";
process.env.STORAGE_DRIVER ??= "local";
process.env.SMTP_HOST ??= "127.0.0.1";
process.env.SMTP_PORT ??= "1025";

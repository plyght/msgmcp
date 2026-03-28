import Database from "better-sqlite3";
import { homedir } from "os";
import { join } from "path";

const DB_PATH = join(homedir(), "Library", "Messages", "chat.db");

export function getDb(): Database.Database {
  return new Database(DB_PATH, { readonly: true });
}

import Database from "better-sqlite3";
import { homedir } from "os";
import { join } from "path";
import { existsSync, readdirSync } from "fs";

let cachedDbPath: string | null | undefined;
let contactCache: Map<string, string> = new Map();

function findContactsDb(): string | null {
  if (cachedDbPath !== undefined) return cachedDbPath;
  const sourcesDir = join(
    homedir(),
    "Library",
    "Application Support",
    "AddressBook",
    "Sources"
  );
  if (!existsSync(sourcesDir)) {
    cachedDbPath = null;
    return null;
  }
  const sources = readdirSync(sourcesDir);
  for (const src of sources) {
    const dbPath = join(sourcesDir, src, "AddressBook-v22.abcddb");
    if (existsSync(dbPath)) {
      cachedDbPath = dbPath;
      return dbPath;
    }
  }
  cachedDbPath = null;
  return null;
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^0-9+]/g, "");
}

function formatName(row: any): string {
  const parts = [row.first_name, row.last_name].filter(Boolean);
  if (parts.length > 0) return parts.join(" ");
  if (row.nickname) return row.nickname;
  if (row.organization) return row.organization;
  return "";
}

export function resolveContact(identifier: string): string | null {
  if (!identifier) return null;

  if (contactCache.has(identifier)) {
    return contactCache.get(identifier) || null;
  }

  const dbPath = findContactsDb();
  if (!dbPath) return null;

  const db = new Database(dbPath, { readonly: true });
  try {
    const isEmail = identifier.includes("@");
    let row: any;

    if (isEmail) {
      row = db
        .prepare(
          `
          SELECT r.ZFIRSTNAME AS first_name, r.ZLASTNAME AS last_name,
                 r.ZORGANIZATION AS organization, r.ZNICKNAME AS nickname
          FROM ZABCDEMAILADDRESS e
          JOIN ZABCDRECORD r ON e.ZOWNER = r.Z_PK
          WHERE LOWER(e.ZADDRESS) = ?
          LIMIT 1
          `
        )
        .get(identifier.toLowerCase());
    } else {
      const normalized = normalizePhone(identifier);
      const variants = [normalized];
      if (normalized.startsWith("+1") && normalized.length === 12) {
        variants.push(normalized.slice(2));
      } else if (!normalized.startsWith("+") && normalized.length === 10) {
        variants.push("+1" + normalized);
      }

      for (const variant of variants) {
        row = db
          .prepare(
            `
            SELECT r.ZFIRSTNAME AS first_name, r.ZLASTNAME AS last_name,
                   r.ZORGANIZATION AS organization, r.ZNICKNAME AS nickname
            FROM ZABCDPHONENUMBER p
            JOIN ZABCDRECORD r ON p.ZOWNER = r.Z_PK
            WHERE REPLACE(REPLACE(REPLACE(REPLACE(p.ZFULLNUMBER, ' ', ''), '-', ''), '(', ''), ')', '') LIKE ?
            LIMIT 1
            `
          )
          .get(`%${variant}`);
        if (row) break;
      }
    }

    const name = row ? formatName(row) : null;
    contactCache.set(identifier, name || "");
    return name || null;
  } finally {
    db.close();
  }
}

export function enrichRows(rows: any[], handleField = "sender"): any[] {
  return rows.map((row) => {
    const handle = row[handleField];
    if (!handle) return row;
    const name = resolveContact(handle);
    return name ? { ...row, contact_name: name } : row;
  });
}

export function enrichChatIdentifier(row: any): any {
  const id = row.chat_identifier;
  if (!id) return row;
  const name = resolveContact(id);
  return name ? { ...row, contact_name: name } : row;
}

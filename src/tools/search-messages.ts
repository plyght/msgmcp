import { z } from "zod";
import { type InferSchema } from "xmcp";
import { getDb } from "../lib/db";
import { enrichRows } from "../lib/contacts";

export const schema = {
  query: z.string().describe("Text to search for in messages"),
  chat_identifier: z
    .string()
    .optional()
    .describe("Limit search to a specific conversation"),
  limit: z.number().optional().describe("Max results (default 25)"),
};

export const metadata = {
  name: "search-messages",
  description: "Search iMessages by text content across all or specific conversations",
  annotations: {
    title: "Search iMessages",
    readOnlyHint: true,
    destructiveHint: false,
  },
};

export default function handler({
  query,
  chat_identifier,
  limit = 25,
}: InferSchema<typeof schema>) {
  const db = getDb();
  try {
    let chatFilter = "";
    const params: (string | number)[] = [`%${query}%`];

    if (chat_identifier) {
      chatFilter = "AND c.chat_identifier = ?";
      params.push(chat_identifier);
    }

    params.push(limit);

    const rows = db
      .prepare(
        `
        SELECT
          c.chat_identifier,
          c.display_name,
          m.text,
          m.is_from_me,
          datetime(m.date / 1000000000 + 978307200, 'unixepoch', 'localtime') AS date,
          h.id AS sender
        FROM message m
        JOIN chat_message_join cmj ON m.ROWID = cmj.message_id
        JOIN chat c ON cmj.chat_id = c.ROWID
        LEFT JOIN handle h ON m.handle_id = h.ROWID
        WHERE m.text LIKE ?
        ${chatFilter}
        ORDER BY m.date DESC
        LIMIT ?
        `
      )
      .all(...params) as any[];

    return JSON.stringify(enrichRows(rows), null, 2);
  } finally {
    db.close();
  }
}

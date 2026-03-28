import { z } from "zod";
import { type InferSchema } from "xmcp";
import { getDb } from "../lib/db";
import { enrichRows } from "../lib/contacts";

export const schema = {
  chat_identifier: z
    .string()
    .describe("Chat identifier (phone number like +1234567890 or email)"),
  limit: z.number().optional().describe("Max messages to return (default 50)"),
  before_date: z
    .string()
    .optional()
    .describe("Only return messages before this ISO date"),
};

export const metadata = {
  name: "read-messages",
  description: "Read messages from a specific iMessage conversation",
  annotations: {
    title: "Read iMessages",
    readOnlyHint: true,
    destructiveHint: false,
  },
};

export default function handler({
  chat_identifier,
  limit = 50,
  before_date,
}: InferSchema<typeof schema>) {
  const db = getDb();
  try {
    let dateFilter = "";
    const params: (string | number)[] = [chat_identifier];

    if (before_date) {
      const epoch = Math.floor(
        (new Date(before_date).getTime() / 1000 - 978307200) * 1000000000
      );
      dateFilter = "AND m.date < ?";
      params.push(epoch);
    }

    params.push(limit);

    const rows = db
      .prepare(
        `
        SELECT
          m.ROWID as message_id,
          m.text,
          m.is_from_me,
          m.is_read,
          datetime(m.date / 1000000000 + 978307200, 'unixepoch', 'localtime') AS date,
          h.id AS sender,
          m.associated_message_type,
          m.associated_message_guid,
          m.expire_state,
          m.balloon_bundle_id
        FROM message m
        JOIN chat_message_join cmj ON m.ROWID = cmj.message_id
        JOIN chat c ON cmj.chat_id = c.ROWID
        LEFT JOIN handle h ON m.handle_id = h.ROWID
        WHERE c.chat_identifier = ?
        ${dateFilter}
        ORDER BY m.date DESC
        LIMIT ?
        `
      )
      .all(...params) as any[];

    return JSON.stringify(enrichRows(rows.reverse()), null, 2);
  } finally {
    db.close();
  }
}

import { z } from "zod";
import { type InferSchema } from "xmcp";
import { getDb } from "../lib/db";
import { resolveContact } from "../lib/contacts";

export const schema = {
  chat_identifier: z
    .string()
    .describe("Chat identifier (phone number or email)"),
  limit: z
    .number()
    .optional()
    .describe("Max messages with tapbacks to return (default 20)"),
};

export const metadata = {
  name: "get-tapbacks",
  description:
    "Get tapback reactions (love, like, dislike, laugh, emphasize, question) on messages in a conversation",
  annotations: {
    title: "Get iMessage Tapbacks",
    readOnlyHint: true,
    destructiveHint: false,
  },
};

const TAPBACK_MAP: Record<number, string> = {
  2000: "love",
  2001: "like",
  2002: "dislike",
  2003: "laugh",
  2004: "emphasize",
  2005: "question",
  3000: "remove love",
  3001: "remove like",
  3002: "remove dislike",
  3003: "remove laugh",
  3004: "remove emphasize",
  3005: "remove question",
};

export default function handler({
  chat_identifier,
  limit = 20,
}: InferSchema<typeof schema>) {
  const db = getDb();
  try {
    const reactions = db
      .prepare(
        `
        SELECT
          rm.ROWID AS reaction_id,
          rm.associated_message_guid,
          rm.associated_message_type,
          rm.is_from_me AS reaction_from_me,
          datetime(rm.date / 1000000000 + 978307200, 'unixepoch', 'localtime') AS reaction_date,
          h_react.id AS reactor,
          om.text AS original_text,
          om.is_from_me AS original_from_me,
          h_orig.id AS original_sender
        FROM message rm
        JOIN chat_message_join cmj ON rm.ROWID = cmj.message_id
        JOIN chat c ON cmj.chat_id = c.ROWID
        LEFT JOIN handle h_react ON rm.handle_id = h_react.ROWID
        LEFT JOIN message om ON rm.associated_message_guid = ('p:' || om.ROWID || '/' || om.guid)
          OR rm.associated_message_guid = ('bp:' || om.guid)
          OR rm.associated_message_guid = om.guid
        LEFT JOIN handle h_orig ON om.handle_id = h_orig.ROWID
        WHERE c.chat_identifier = ?
          AND rm.associated_message_type >= 2000
          AND rm.associated_message_type < 4000
        ORDER BY rm.date DESC
        LIMIT ?
        `
      )
      .all(chat_identifier, limit) as any[];

    const enriched = reactions.map((r) => {
      const reactorName = r.reactor ? resolveContact(r.reactor) : null;
      const senderName = r.original_sender ? resolveContact(r.original_sender) : null;
      return {
        ...r,
        reaction: TAPBACK_MAP[r.associated_message_type] || `unknown (${r.associated_message_type})`,
        ...(reactorName && { reactor_name: reactorName }),
        ...(senderName && { original_sender_name: senderName }),
      };
    });

    return JSON.stringify(enriched, null, 2);
  } finally {
    db.close();
  }
}

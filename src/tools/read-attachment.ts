import { z } from "zod";
import { type InferSchema } from "xmcp";
import { getDb } from "../lib/db";
import { readFileSync, existsSync } from "fs";
import { homedir } from "os";

export const schema = {
  chat_identifier: z
    .string()
    .describe("Chat identifier (phone number or email)"),
  index: z
    .number()
    .optional()
    .describe("Index of attachment to read (0 = most recent, default 0)"),
  message_id: z
    .number()
    .optional()
    .describe("Specific message ROWID to get attachment from"),
};

export const metadata = {
  name: "read-attachment",
  description:
    "Read and return an image/file attachment from a conversation as base64",
  annotations: {
    title: "Read iMessage Attachment",
    readOnlyHint: true,
    destructiveHint: false,
  },
};

export default function handler({
  chat_identifier,
  index = 0,
  message_id,
}: InferSchema<typeof schema>) {
  const db = getDb();
  try {
    let row: any;

    if (message_id) {
      row = db
        .prepare(
          `
          SELECT
            a.filename,
            a.mime_type,
            a.transfer_name,
            a.total_bytes
          FROM attachment a
          JOIN message_attachment_join maj ON a.ROWID = maj.attachment_id
          WHERE maj.message_id = ?
          LIMIT 1
          `
        )
        .get(message_id);
    } else {
      row = db
        .prepare(
          `
          SELECT
            a.filename,
            a.mime_type,
            a.transfer_name,
            a.total_bytes
          FROM attachment a
          JOIN message_attachment_join maj ON a.ROWID = maj.attachment_id
          JOIN message m ON maj.message_id = m.ROWID
          JOIN chat_message_join cmj ON m.ROWID = cmj.message_id
          JOIN chat c ON cmj.chat_id = c.ROWID
          WHERE c.chat_identifier = ?
          ORDER BY m.date DESC
          LIMIT 1 OFFSET ?
          `
        )
        .get(chat_identifier, index);
    }

    if (!row || !row.filename) {
      return "No attachment found.";
    }

    const filePath = row.filename.replace(/^~/, homedir());

    if (!existsSync(filePath)) {
      return JSON.stringify({
        error: "File not found on disk (may have been cleaned up by macOS)",
        metadata: row,
      });
    }

    const data = readFileSync(filePath);
    const base64 = data.toString("base64");
    const mimeType = row.mime_type || "application/octet-stream";

    if (mimeType.startsWith("image/")) {
      return {
        content: [
          {
            type: "text",
            text: `Attachment: ${row.transfer_name} (${row.total_bytes} bytes)`,
          },
          {
            type: "image",
            data: base64,
            mimeType,
          },
        ],
      };
    }

    return {
      content: [
        {
          type: "text",
          text: `Attachment: ${row.transfer_name} (${mimeType}, ${row.total_bytes} bytes)\nBase64 data length: ${base64.length} chars`,
        },
      ],
    };
  } finally {
    db.close();
  }
}

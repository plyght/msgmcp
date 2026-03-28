import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export async function runAppleScript(script: string): Promise<string> {
  const { stdout } = await execFileAsync("osascript", ["-e", script]);
  return stdout.trim();
}

export async function sendMessage(
  handle: string,
  text: string,
  service: "iMessage" | "SMS" = "iMessage"
): Promise<string> {
  const escapedText = text.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const escapedHandle = handle.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  const script = `
    tell application "Messages"
      set targetService to 1st account whose service type = ${service}
      set targetBuddy to participant "${escapedHandle}" of targetService
      send "${escapedText}" to targetBuddy
    end tell
  `;
  return runAppleScript(script);
}

export async function tapback(
  handle: string,
  messageText: string,
  reaction: "love" | "like" | "dislike" | "laugh" | "emphasize" | "question"
): Promise<string> {
  const reactionMap: Record<string, string> = {
    love: "love",
    like: "thumbs up",
    dislike: "thumbs down",
    laugh: "ha ha",
    emphasize: "exclamation",
    question: "question mark",
  };
  const reactionName = reactionMap[reaction];
  const script = `
    tell application "Messages"
      set targetChat to chat 1 whose participants contains participant "${handle}"
      tapback "${reactionName}" to (get last message of targetChat whose text is "${messageText}")
    end tell
  `;
  return runAppleScript(script);
}

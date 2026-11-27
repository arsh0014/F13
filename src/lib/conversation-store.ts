/**
 * Local storage manager for persisting conversations and messages across page reloads.
 */

export interface StoredMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content?: string;
  parts?: Array<{ type: "text"; text: string }>;
  createdAt?: string;
}

export interface StoredThread {
  id: string;
  title: string;
  lastMessageAt: string;
  messages: StoredMessage[];
}

const STORAGE_KEY_ACTIVE = "f13_ai_active_messages";
const STORAGE_KEY_THREADS = "f13_ai_saved_threads";

/**
 * Load persisted active messages for restoring on page refresh.
 */
export function loadSavedActiveMessages(): StoredMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTIVE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch (err) {
    console.warn("Failed to load saved messages:", err);
  }
  return [];
}

/**
 * Save active thread messages to local storage.
 */
export function saveActiveMessages(messages: readonly any[]): void {
  if (typeof window === "undefined" || !Array.isArray(messages)) return;
  try {
    if (messages.length === 0) {
      localStorage.removeItem(STORAGE_KEY_ACTIVE);
      return;
    }

    const cleanMessages: StoredMessage[] = messages.map((m: any, idx: number) => {
      let textContent = "";
      if (typeof m.content === "string") {
        textContent = m.content;
      } else if (Array.isArray(m.content)) {
        textContent = (m.content as any[])
          .filter((p: any) => p.type === "text")
          .map((p: any) => p.text)
          .join("\n\n");
      }

      return {
        id: m.id || `msg_${idx}_${Date.now()}`,
        role: m.role || "user",
        content: textContent,
        parts: [{ type: "text", text: textContent }],
        createdAt: m.createdAt ? new Date(m.createdAt).toISOString() : new Date().toISOString(),
      };
    });

    localStorage.setItem(STORAGE_KEY_ACTIVE, JSON.stringify(cleanMessages));
  } catch (err) {
    console.warn("Failed to persist messages:", err);
  }
}

/**
 * Clear active messages (e.g. when creating a new chat from search).
 */
export function clearActiveMessages(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY_ACTIVE);
  } catch {}
}

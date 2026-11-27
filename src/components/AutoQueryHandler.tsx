"use client";

import { useEffect, useRef } from "react";
import { useAui, useAuiState } from "@assistant-ui/react";
import type { AssistantRuntime } from "@assistant-ui/core";
import { extractTwoToThreeWordTitle, setStoredThreadTitle } from "@/lib/thread-title";

interface AutoQueryHandlerProps {
  runtime?: AssistantRuntime;
  initialQuery?: string | null;
}

export function AutoQueryHandler({ runtime, initialQuery }: AutoQueryHandlerProps) {
  const aui = useAui();
  const threadMessages = useAuiState((s) => s.thread.messages);
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const submittedQueryRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Resolve query parameter
    let targetQuery: string | null = initialQuery || null;
    if (!targetQuery) {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        targetQuery = searchParams.get("query") || searchParams.get("q");
      } catch (e) {
        console.error("Failed to parse URL query:", e);
      }
    }

    if (!targetQuery) return;
    const trimmedQuery = targetQuery.trim();
    if (!trimmedQuery) return;

    // 2. Prevent duplicate submissions for the same query in this instance
    if (submittedQueryRef.current === trimmedQuery) return;

    const sessionKey = `f13_auto_submitted_${encodeURIComponent(trimmedQuery)}`;
    try {
      if (sessionStorage.getItem(sessionKey)) {
        cleanUrlParam();
        return;
      }
    } catch {}

    // Check if message is already in thread messages
    const alreadyInThread = (threadMessages || []).some((m: any) => {
      if (m.role !== "user") return false;
      if (typeof m.content === "string") return m.content.trim() === trimmedQuery;
      if (Array.isArray(m.content)) {
        const txt = (m.content as any[])
          .filter((p: any) => p.type === "text")
          .map((p: any) => p.text)
          .join("")
          .trim();
        return txt === trimmedQuery;
      }
      return false;
    });

    if (alreadyInThread || isRunning) {
      submittedQueryRef.current = trimmedQuery;
      cleanUrlParam();
      try {
        sessionStorage.setItem(sessionKey, "true");
      } catch {}
      return;
    }

    // Set 2 to 3 word title for sidebar immediately
    const conciseTitle = extractTwoToThreeWordTitle(trimmedQuery);
    setStoredThreadTitle("active", conciseTitle);

    let retryCount = 0;
    const maxRetries = 25;
    let timerId: any = null;

    const attemptDirectAppend = () => {
      try {
        const thread = (aui as any)?.thread || runtime?.thread;
        const composer = (aui as any)?.composer;

        // Reset any leftover text in composer input box so it never sits waiting
        if (composer?.setText) {
          composer.setText("");
        }

        // Method 1: Direct thread append (primary & most reliable in @assistant-ui)
        if (thread?.append) {
          thread.append(trimmedQuery);
          submittedQueryRef.current = trimmedQuery;
          try {
            sessionStorage.setItem(sessionKey, "true");
          } catch {}
          cleanUrlParam();
          return true;
        }

        // Method 2: Synchronous composer send if thread append is not directly exposed
        if (composer?.setText && composer?.send) {
          composer.setText(trimmedQuery);
          composer.send();
          submittedQueryRef.current = trimmedQuery;
          try {
            sessionStorage.setItem(sessionKey, "true");
          } catch {}
          cleanUrlParam();
          return true;
        }
      } catch (err) {
        console.error("Auto-query dispatch error, retrying...", err);
      }

      retryCount++;
      if (retryCount < maxRetries) {
        timerId = setTimeout(attemptDirectAppend, 60);
      } else {
        cleanUrlParam();
      }
      return false;
    };

    attemptDirectAppend();

    return () => {
      if (timerId) clearTimeout(timerId);
    };

    function cleanUrlParam() {
      try {
        const cleanUrl = new URL(window.location.href);
        let changed = false;
        if (cleanUrl.searchParams.has("query")) {
          cleanUrl.searchParams.delete("query");
          changed = true;
        }
        if (cleanUrl.searchParams.has("q")) {
          cleanUrl.searchParams.delete("q");
          changed = true;
        }
        if (changed) {
          const newPath =
            cleanUrl.pathname +
            (cleanUrl.search ? cleanUrl.search : "") +
            cleanUrl.hash;
          window.history.replaceState({}, "", newPath);
        }
      } catch (err) {
        console.warn("Could not clean URL search param:", err);
      }
    }
  }, [aui, runtime, initialQuery, threadMessages, isRunning]);

  return null;
}

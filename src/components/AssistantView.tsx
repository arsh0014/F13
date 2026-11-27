import React, { FC, useEffect, useMemo } from "react";
import { AssistantRuntimeProvider, useAuiState } from "@assistant-ui/react";
import { useChatRuntime, AssistantChatTransport } from "@assistant-ui/ai-sdk";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { Thread } from "./assistant-ui/elements/thread.aui";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "./ui/sidebar";
import { ThreadListSidebar } from "./assistant-ui/elements/threadlist-sidebar.aui";
import { Separator } from "./ui/separator";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "./ui/breadcrumb";
import { AutoQueryHandler } from "./AutoQueryHandler";
import { ArrowLeft, Sparkles } from "lucide-react";
import {
  loadSavedActiveMessages,
  saveActiveMessages,
  clearActiveMessages,
} from "@/lib/conversation-store";

interface AssistantViewProps {
  onBackToHome?: () => void;
  initialQuery?: string | null;
}

const ConversationPersistenceSync: FC = () => {
  const messages = useAuiState((s) => s.thread.messages);
  const isRunning = useAuiState((s) => s.thread.isRunning);

  useEffect(() => {
    if (messages && messages.length > 0 && !isRunning) {
      saveActiveMessages(messages);
    }
  }, [messages, isRunning]);

  return null;
};

export const AssistantView: FC<AssistantViewProps> = ({ onBackToHome, initialQuery }) => {
  // If an initial query is provided from the search modal, we start a fresh inquiry
  // Otherwise on direct load/refresh, we load saved messages from localStorage
  const initialMessages = useMemo(() => {
    if (initialQuery && initialQuery.trim()) {
      clearActiveMessages();
      return undefined;
    }
    const saved = loadSavedActiveMessages();
    return saved.length > 0 ? (saved as any) : undefined;
  }, [initialQuery]);

  const runtime = useChatRuntime({
    messages: initialMessages,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    transport: new AssistantChatTransport({
      api: "/api/chat",
    }),
  });

  return (
    <div className="dark bg-black text-[#F1F3F4] fixed inset-0 h-dvh w-screen flex flex-col font-sans select-text overflow-hidden z-50">
      <AssistantRuntimeProvider runtime={runtime}>
        <AutoQueryHandler runtime={runtime} initialQuery={initialQuery} />
        <ConversationPersistenceSync />
        <SidebarProvider className="h-full w-full min-h-0 overflow-hidden flex-1">
          <div className="flex h-full w-full min-h-0 pr-0.5 bg-black overflow-hidden">
            <ThreadListSidebar collapsible="icon" />
            <SidebarInset className="bg-black h-full min-h-0 overflow-hidden flex flex-col flex-1">
              {/* Header */}
              <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#1f1f1f] bg-black px-4 sm:px-6 z-10">
                <div className="flex items-center gap-2.5">
                  <SidebarTrigger className="text-[#A7ADB2] transition-colors hover:bg-neutral-900 hover:text-[#5FB7BB]" />
                  <Separator
                    orientation="vertical"
                    className="mr-2 h-4 bg-[#222222]"
                  />
                  <Breadcrumb>
                    <BreadcrumbList>
                      <BreadcrumbItem>
                        <BreadcrumbPage className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#F1F3F4]">
                          <span className="inline-flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-[#00C2A8]" />
                            F13 Technology-AI
                          </span>
                        </BreadcrumbPage>
                      </BreadcrumbItem>
                    </BreadcrumbList>
                  </Breadcrumb>
                </div>

                {/* Back to main website link */}
                {onBackToHome && (
                  <button
                    type="button"
                    onClick={onBackToHome}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-white px-3 py-1.5 rounded-full hover:bg-neutral-900 border border-transparent hover:border-[#1f1f1f] transition-all cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Website</span>
                  </button>
                )}
              </header>

              {/* Main Thread Content */}
              <div className="flex-1 min-h-0 h-full overflow-hidden bg-black flex flex-col relative">
                <Thread />
              </div>
            </SidebarInset>
          </div>
        </SidebarProvider>
      </AssistantRuntimeProvider>
    </div>
  );
};

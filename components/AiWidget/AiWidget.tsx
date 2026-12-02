"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

type Message = {
  role: "user" | "assistant";
  content: string;
  image?: string; // base64 image data
  thinking?: string; // streamed reasoning/thought content (vision model)
};

const SESSION_KEY = "satoh-ai-messages";
const MAX_IMAGE_MB = 5;
const MAX_IMAGES_PER_CONVO = 3;
const MAX_MESSAGES = 50;
const MAX_CHARS_TOTAL = 50000;

// Time-based "contemplating" messages shown while the vision API responds.
// Stage advances every 5s so the user isn't staring at a single sentence.
const LOADING_MESSAGES = [
  "画像を解析しています…",
  "製品を特定しています…",
  "在庫を照合しています…",
  "もう少しお待ちください…",
  "ただいま処理中です。もうしばらくお待ちください…",
];

function loadMessages(): Message[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Only restore text messages (images are ephemeral)
      return parsed.filter((m: Message) => !m.image);
    }
  } catch {}
  return [];
}

export default function AiWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = loadMessages();
    if (saved.length > 0) return saved;
    return [
      {
        role: "assistant",
        content:
          "こんにちは！サトー産業のAIアシスタントです。油圧機器、空圧機器、切削工具など、産業資材・設備機器についてのお問い合わせをお受けしております。お気軽にご質問ください。また、画像をアップロードしていただければ、製品の識別をお手伝いします。",
      },
    ];
  });
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Advance the "contemplating" message every 5s while loading, so the
  // user isn't staring at a single static sentence. The stage is reset to
  // 0 in handleSend right before loading starts (see setLoadingStage(0)).
  useEffect(() => {
    if (!isLoading) return;
    const t = setInterval(() => {
      setLoadingStage((s) => (s < LOADING_MESSAGES.length - 1 ? s + 1 : s));
    }, 5000);
    return () => clearInterval(t);
  }, [isLoading]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // Detect mobile
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // On mobile, close the banner when the user scrolls
  useEffect(() => {
    if (!isMobile || !isOpen) return;
    const handleScroll = () => setIsOpen(false);
    window.addEventListener("scroll", handleScroll, { once: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isMobile, isOpen]);

  // Auto-dismiss error after 5s
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(t);
    }
  }, [error]);

  // Persist text-only to sessionStorage. On quota error, trim to 20 most recent.
  useEffect(() => {
    scrollToBottom();
    try {
      const textOnly = messages.map(({ role, content }) => ({ role, content }));
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(textOnly));
    } catch (e) {
      if (e instanceof DOMException && e.name === "QuotaExceededError") {
        const trimmed = messages.slice(-20).map(({ role, content }) => ({ role, content }));
        try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(trimmed)); } catch {}
      }
    }
  }, [messages, scrollToBottom]);

  const canAddMessage = useCallback((): boolean => {
    if (messages.length >= MAX_MESSAGES) {
      setError("会話の上限に達しました。ページをリロードして新しい会話を開始してください。");
      return false;
    }
    const totalChars = messages.reduce((sum, m) => sum + m.content.length, 0);
    if (totalChars >= MAX_CHARS_TOTAL) {
      setError("会話が長すぎます。ページをリロードして新しい会話を開始してください。");
      return false;
    }
    return true;
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() && !selectedImage) return;
    if (!canAddMessage()) return;

    const userMessage: Message = {
      role: "user",
      content: input,
      ...(selectedImage ? { image: selectedImage } : {}),
    };
    const hasImage = Boolean(selectedImage);

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setSelectedImage(null);
    setIsLoading(true);
    setLoadingStage(0);
    setError(null);

    // Add an empty assistant message that will be streamed into
    setMessages((prev) => [
      ...prev,
      { role: "assistant", content: "", thinking: "" },
    ]);

    try {
      // Build history two ways depending on whether THIS turn has an image.
      // The text endpoint (/api/ai) is text-only and chokes on image_url, so
      // when we route there we must send text-only history. We keep the
      // image's *context* (the user's caption + the vision model's prior text
      // answer) so the text model still knows what was discussed — just not
      // the image bytes. The vision endpoint (/api/ai/vision) keeps the image.
      const buildHistory = (forVision: boolean) =>
        messages
          .concat(userMessage)
          .slice(-30)
          .map((m) => {
            if (m.image && forVision) {
              return {
                role: m.role,
                content: [
                  { type: "text", text: m.content || "この画像について教えてください" },
                  { type: "image_url", image_url: { url: m.image } },
                ],
              };
            }
            if (m.image && !forVision) {
              // Image user-msg with no caption → tell the text model an image
              // was discussed; assistant image turns keep their text answer.
              return {
                role: m.role,
                content:
                  m.content ||
                  (m.role === "user" ? "（画像をアップロードしました）" : ""),
              };
            }
            return { role: m.role, content: m.content };
          });

      // Route to the vision endpoint when an image is present, else the text model
      const endpoint = hasImage ? "/api/ai/vision" : "/api/ai";
      const apiMessages = buildHistory(hasImage);

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
      });

      // ── Vision endpoint returns an SSE stream ──────────────────
      if (hasImage) {
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("text/event-stream")) {
          // Non-stream fallback (e.g. error before streaming)
          const data = await res.json().catch(() => ({}));
          const text =
            data.error ||
            data.choices?.[0]?.message?.content ||
            "申し訳ございません。画像認識サービスでエラーが発生しました。";
          setMessages((prev) =>
            prev.map((m, i) =>
              i === prev.length - 1 ? { ...m, content: text } : m
            )
          );
        } else {
          await readSseStream(res);
        }
        return;
      }

      // ── Text endpoint returns JSON ────────────────────────────
      const data = await res.json();

      if (data.redirectUrl) {
        // Don't leave an empty bubble when redirecting
        removeLastAssistant();
        setIsPanelOpen(false);
        router.push(data.redirectUrl);
        return;
      }

      const assistantContent =
        data.choices?.[0]?.message?.content ||
        (res.status === 429 && data.error) ||
        "申し訳ございません。応答の生成中にエラーが発生しました。";

      setMessages((prev) =>
        prev.map((m, i) =>
          i === prev.length - 1 ? { ...m, content: assistantContent } : m
        )
      );
    } catch {
      setMessages((prev) =>
        prev.map((m, i) =>
          i === prev.length - 1
            ? {
                ...m,
                content: "申し訳ございません。通信エラーが発生しました。もう一度お試しください。",
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  };


  // Remove the (possibly empty) trailing assistant bubble
  const removeLastAssistant = () => {
    setMessages((prev) =>
      prev[prev.length - 1]?.role === "assistant" ? prev.slice(0, -1) : prev
    );
  };

  // Parse an SSE response from the vision endpoint and stream it into the UI
  const readSseStream = async (res: Response) => {
    if (!res.body) return;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let thinking = "";
    let content = "";

    const patchMessage = (next: { thinking?: string; content?: string }) => {
      setMessages((prev) =>
        prev.map((m, i) =>
          i === prev.length - 1
            ? {
                ...m,
                thinking: next.thinking !== undefined ? next.thinking : m.thinking,
                content: next.content !== undefined ? next.content : m.content,
              }
            : m
        )
      );
      scrollToBottom();
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split("\n\n");
      buffer = parts.pop() || "";

      for (const part of parts) {
        if (!part.trim()) continue;

        const eventLine = part.split("\n").find((l) => l.startsWith("event: "));
        const eventName = eventLine ? eventLine.slice(7).trim() : undefined;

        const dataLines = part
          .split("\n")
          .filter((l) => l.startsWith("data: "))
          .map((l) => l.slice(6).trim());

        if (eventName === "redirect" && dataLines.length > 0) {
          const url = dataLines.join("");
          removeLastAssistant();
          setIsPanelOpen(false);
          router.push(url);
          return;
        }
        if (eventName === "done") continue;

        for (const dataLine of dataLines) {
          if (dataLine === "[DONE]") continue;
          try {
            const parsed = JSON.parse(dataLine);
            const delta = parsed.choices?.[0]?.delta;
            if (!delta) {
              if (parsed.error) {
                setError(
                  typeof parsed.error === "string"
                    ? parsed.error
                    : "応答の生成中にエラーが発生しました。"
                );
              }
              continue;
            }
            if (delta.reasoning_content) {
              thinking += delta.reasoning_content;
              patchMessage({ thinking });
            }
            if (delta.content) {
              content += delta.content;
              patchMessage({ content });
            }
          } catch {
            // Ignore unparseable fragments
          }
        }
      }
    }

    // Final flush of any leftover buffer
    if (buffer.trim()) {
      const dataLine = buffer.split("\n").find((l) => l.startsWith("data: "));
      if (dataLine) {
        const jsonStr = dataLine.slice(6).trim();
        if (jsonStr !== "[DONE]") {
          try {
            const parsed = JSON.parse(jsonStr);
            const delta = parsed.choices?.[0]?.delta;
            if (delta?.reasoning_content) thinking += delta.reasoning_content;
            if (delta?.content) content += delta.content;
            patchMessage({ thinking, content });
          } catch {
            // ignored
          }
        }
      }
    }

    // If the model produced nothing, show a friendly fallback
    if (!content && !thinking) {
      patchMessage({
        content: "申し訳ございません。画像の解析に失敗しました。別の角度で撮った画像をお試しください。",
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(`画像ファイルサイズは${MAX_IMAGE_MB}MB以下にしてください`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const imageCount = messages.filter((m) => m.image).length;
    if (imageCount >= MAX_IMAGES_PER_CONVO) {
      setError("画像は3枚までしか送信できません");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      setSelectedImage(base64);
    };
    reader.onerror = () => {
      setError("画像の読み込みに失敗しました");
    };
    reader.readAsDataURL(file);
  };

  const removeSelectedImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Render message content with clickable links
  const renderMessageContent = (content: string) => {
    // Replace markdown links [text](url) with clickable anchor tags
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = linkRegex.exec(content)) !== null) {
      // Add text before the link
      if (match.index > lastIndex) {
        parts.push(content.slice(lastIndex, match.index));
      }
      const linkText = match[1];
      const linkUrl = match[2];
      const isInternal = linkUrl.startsWith("/");

      parts.push(
        isInternal ? (
          <a
            key={match.index}
            href={linkUrl}
            onClick={(e) => {
              e.preventDefault();
              setIsPanelOpen(false);
              router.push(linkUrl);
            }}
            className="text-blue-400 hover:text-blue-300 underline cursor-pointer"
          >
            {linkText}
          </a>
        ) : (
          <a
            key={match.index}
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 hover:text-blue-300 underline"
          >
            {linkText}
          </a>
        )
      );
      lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < content.length) {
      parts.push(content.slice(lastIndex));
    }

    return parts.length > 0 ? parts : content;
  };

  const handleToggle = () => {
    if (isMobile) setIsOpen((prev) => !prev);
  };

  const handleMouseEnter = () => {
    if (!isMobile) setIsOpen(true);
  };

  const handleMouseLeave = () => {
    if (!isMobile) setIsOpen(false);
  };

  return (
    <>
      {/* Wrapper with hover/click detection for reveal */}
      <div
        className="fixed bottom-20 right-0 z-50 overflow-hidden"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* Always-visible clickable tab tip on the right edge */}
        <div
          className="absolute right-0 top-0 w-3 h-12 cursor-pointer z-10"
          onClick={handleToggle}
          aria-hidden="true"
        >
          <div className="w-[6px] h-full bg-gradient-to-b from-blue-600 to-blue-700 rounded-l-sm ml-auto" />
        </div>

        {/* Sliding button container */}
        <div
          className={`transition-transform duration-300 ease-out ${
            isOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <button
            onClick={() => {
              setIsPanelOpen(!isPanelOpen);
              if (isMobile) setIsOpen(false);
            }}
            className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-l-lg shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200 cursor-pointer"
            aria-label="AIチャットを開く"
            title="AIに質問する"
          >
            {/* AI icon */}
            <svg
              className="w-5 h-5 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
            {/* Ribbon / label */}
            <span className="text-sm font-bold whitespace-nowrap tracking-wide">
              AIに質問
            </span>
          </button>
        </div>
      </div>

      {/* Chat panel */}
      {isPanelOpen && (
        <div className="fixed bottom-36 right-0 z-50 w-80 sm:w-96 h-[500px] max-h-[70vh] bg-white rounded-l-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 10V3L4 14h7v7l9-11h-7z"
                />
              </svg>
              <span className="font-bold text-sm">AI アシスタント</span>
            </div>
            <button
              onClick={() => setIsPanelOpen(false)}
              className="text-white/80 hover:text-white cursor-pointer"
              aria-label="閉じる"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Error banner */}
          {error && (
            <div className="bg-red-50 border-b border-red-200 px-4 py-2 text-sm text-red-700 flex items-center gap-2">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-blue-600 text-white rounded-br-md"
                      : "bg-white text-gray-800 shadow-sm rounded-bl-md border border-gray-100"
                  }`}
                >
                  {msg.image && (
                    <div className="mb-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- data URL from user upload/AI; next/image doesn't optimize data URLs */}
                      <img
                        src={msg.image}
                        alt="Uploaded"
                        className="max-w-full h-auto rounded-lg max-h-32 object-cover"
                      />
                    </div>
                  )}
                  {msg.role === "assistant" && msg.thinking ? (
                    <details className="mb-2 group border border-blue-100 bg-blue-50/60 rounded-lg px-3 py-2">
                      <summary className="text-xs font-semibold text-blue-700 cursor-pointer select-none flex items-center gap-1.5">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                        </svg>
                        分析中...
                      </summary>
                      <div className="mt-2 text-xs text-blue-800/90 whitespace-pre-wrap leading-relaxed">
                        {msg.thinking}
                      </div>
                    </details>
                  ) : null}
                  <div className="whitespace-pre-wrap">
                    {typeof renderMessageContent(msg.content) === "string"
                      ? msg.content
                      : renderMessageContent(msg.content)}
                    {(isLoading || msg.thinking) && !msg.content ? (
                      <span className="inline-block animate-pulse">▋</span>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white rounded-2xl rounded-bl-md px-4 py-3 shadow-sm border border-gray-100">
                  <div className="flex items-center gap-2">
                    <div className="relative w-5 h-5">
                      {/* Spinning spark / "contemplating" indicator */}
                      <div className="absolute inset-0 rounded-full border-2 border-blue-200" />
                      <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-blue-500 animate-spin" />
                    </div>
                    <span className="text-sm text-gray-600 animate-pulse">
                      {LOADING_MESSAGES[loadingStage]}
                    </span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Image preview */}
          {selectedImage && (
            <div className="px-4 py-2 bg-gray-100 border-t border-gray-200 flex items-center gap-2">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- local data-URL thumbnail preview; next/image offers no benefit */}
                <img
                  src={selectedImage}
                  alt="Preview"
                  className="h-10 w-10 object-cover rounded"
                />
                <button
                  onClick={removeSelectedImage}
                  className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-red-500 text-white rounded-full text-xs flex items-center justify-center cursor-pointer"
                >
                  ×
                </button>
              </div>
              <span className="text-xs text-gray-500">画像が選択されました</span>
            </div>
          )}

          {/* Input area */}
          <div className="border-t border-gray-200 p-3 bg-white">
            <div className="flex items-end gap-2">
              <div className="flex-1 relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="メッセージを入力..."
                  rows={1}
                  className="w-full resize-none rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-10"
                  style={{ minHeight: "36px", maxHeight: "120px" }}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute right-2 bottom-2 text-gray-400 hover:text-blue-600 transition-colors cursor-pointer"
                  aria-label="画像を添付"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageSelect}
                  className="hidden"
                />
              </div>
              <button
                onClick={handleSend}
                disabled={isLoading || (!input.trim() && !selectedImage)}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white rounded-xl px-3 py-2 transition-colors cursor-pointer disabled:cursor-not-allowed flex-shrink-0"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
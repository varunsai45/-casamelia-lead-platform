"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Bot, Send, User, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  sender: "ai" | "customer" | "agent";
  content: string;
  timestamp: string;
}

interface AIChatProps {
  leadId: string;
  leadData: Record<string, unknown>;
  projectData: Record<string, unknown>;
  existingMessages: Message[];
  onScoreUpdate?: () => void;
}

export function AIChat({ leadId, leadData, projectData, existingMessages, onScoreUpdate }: AIChatProps) {
  const [messages, setMessages] = useState<Message[]>(existingMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiStarted, setAiStarted] = useState(existingMessages.length > 0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const startAIConversation = async () => {
    setLoading(true);
    setAiStarted(true);

    try {
      const greeting = "Hello! I'm Casamelia's AI assistant. I'd love to learn more about your interior design needs. Could you tell me about your project?";
      setMessages([
        {
          id: "ai-greeting",
          sender: "ai",
          content: greeting,
          timestamp: new Date().toISOString(),
        },
      ]);

      // Save greeting
      await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          message: "Hello, I'm interested in interior design services",
          messages: [],
          leadData,
          projectData,
        }),
      });
    } catch (err) {
      console.error("Failed to start AI:", err);
    }
    setLoading(false);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage: Message = {
      id: `msg-${Date.now()}`,
      sender: "customer",
      content: input.trim(),
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          message: input.trim(),
          messages: messages.map((m) => ({ sender: m.sender, content: m.content })),
          leadData,
          projectData,
        }),
      });

      const data = await response.json();

      const aiMessage: Message = {
        id: `ai-${Date.now()}`,
        sender: "ai",
        content: data.reply || "I'm sorry, could you repeat that?",
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, aiMessage]);
      onScoreUpdate?.();
    } catch (err) {
      console.error("Chat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: "ai",
          content: "I'm having trouble connecting. Please try again.",
          timestamp: new Date().toISOString(),
        },
      ]);
    }
    setLoading(false);
  };

  if (!aiStarted) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4">
        <div className="w-16 h-16 rounded-full bg-[#C5A572]/10 flex items-center justify-center mb-4">
          <Bot className="h-8 w-8 text-[#C5A572]" />
        </div>
        <h3 className="text-lg font-semibold mb-2">AI Qualification</h3>
        <p className="text-sm text-muted-foreground text-center mb-4 max-w-sm">
          Let our AI assistant qualify this lead by having a natural conversation.
          All information will be collected automatically.
        </p>
        <Button
          onClick={startAIConversation}
          className="bg-[#C5A572] hover:bg-[#A88B5A] text-white"
          disabled={loading}
        >
          <Sparkles className="mr-2 h-4 w-4" />
          {loading ? "Starting..." : "Start AI Conversation"}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[500px]">
      {/* Chat header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-muted/30 rounded-t-lg">
        <div className="w-8 h-8 rounded-full bg-[#C5A572] flex items-center justify-center">
          <Bot className="h-4 w-4 text-white" />
        </div>
        <div>
          <p className="text-sm font-medium">AI Assistant</p>
          <p className="text-xs text-muted-foreground">
            {loading ? "Typing..." : "Online"}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "flex gap-3",
              msg.sender === "customer" ? "justify-end" : "justify-start"
            )}
          >
            {msg.sender !== "customer" && (
              <Avatar className="h-8 w-8 mt-1">
                <AvatarFallback className="bg-[#C5A572] text-white text-xs">
                  <Bot className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
            )}
            <div
              className={cn(
                "max-w-[75%] rounded-lg px-4 py-2 text-sm",
                msg.sender === "customer"
                  ? "bg-[#C5A572] text-white rounded-br-sm"
                  : "bg-muted rounded-bl-sm"
              )}
            >
              <p>{msg.content}</p>
              <p
                className={cn(
                  "text-[10px] mt-1",
                  msg.sender === "customer"
                    ? "text-white/70"
                    : "text-muted-foreground"
                )}
              >
                {new Date(msg.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            {msg.sender === "customer" && (
              <Avatar className="h-8 w-8 mt-1">
                <AvatarFallback className="bg-gray-200 text-gray-600 text-xs">
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex gap-3">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-[#C5A572] text-white text-xs">
                <Bot className="h-4 w-4" />
              </AvatarFallback>
            </Avatar>
            <div className="bg-muted rounded-lg rounded-bl-sm px-4 py-2">
              <div className="flex gap-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }} />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={sendMessage} className="p-4 border-t">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
            disabled={loading}
            className="flex-1"
          />
          <Button
            type="submit"
            size="icon"
            disabled={loading || !input.trim()}
            className="bg-[#C5A572] hover:bg-[#A88B5A] text-white"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}

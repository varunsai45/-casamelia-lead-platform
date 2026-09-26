import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Casamelia Chat</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
  body { background: transparent; height: 100vh; display: flex; flex-direction: column; }
  .header { background: #0d1b2a; color: #d4af37; padding: 14px 18px; display: flex; align-items: center; gap: 12px; border-radius: 16px 16px 0 0; }
  .header h3 { font-size: 15px; font-weight: 600; color: #fff; }
  .header p { font-size: 11px; color: #d4af37; }
  .title { flex: 1; }
  .new-chat { background: transparent; border: 1px solid rgba(212,175,55,0.55); color: #d4af37; border-radius: 999px; padding: 5px 9px; font-size: 11px; cursor: pointer; white-space: nowrap; }
  .new-chat:hover { background: rgba(212,175,55,0.12); }
  .avatar { width: 36px; height: 36px; background: #d4af37; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; color: #0d1b2a; font-weight: 700; }
  .messages { flex: 1; overflow-y: auto; padding: 16px; background: #f5f5f0; display: flex; flex-direction: column; gap: 10px; }
  .msg { max-width: 85%; padding: 10px 14px; border-radius: 12px; font-size: 13px; line-height: 1.5; }
  .bot { background: #fff; color: #1a1a1a; align-self: flex-start; border-bottom-left-radius: 4px; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
  .user { background: #0d1b2a; color: #fff; align-self: flex-end; border-bottom-right-radius: 4px; }
  .input-area { display: flex; gap: 8px; padding: 12px 16px; background: #fff; border-top: 1px solid #e0e0e0; border-radius: 0 0 16px 16px; }
  .input-area input { flex: 1; padding: 10px 14px; border: 1px solid #ddd; border-radius: 24px; font-size: 13px; outline: none; }
  .input-area input:focus { border-color: #d4af37; }
  .input-area button { background: #0d1b2a; color: #fff; border: none; border-radius: 50%; width: 38px; height: 38px; cursor: pointer; font-size: 16px; display: flex; align-items: center; justify-content: center; }
  .input-area button:hover { background: #1a2d42; }
  .typing { color: #888; font-size: 12px; padding: 8px 14px; }
  .powered { text-align: center; font-size: 10px; color: #aaa; padding: 6px; background: #fff; border-radius: 0 0 16px 16px; }
</style>
</head>
<body>
  <div class="header">
    <div class="avatar">C</div>
    <div class="title">
      <h3>Casamelia Interiors</h3>
      <p>Online</p>
    </div>
    <button type="button" class="new-chat" id="newChatBtn">New Chat</button>
  </div>
  <div class="messages" id="messages">
    <div class="msg bot">Hi! Welcome to Casamelia International. I'm your AI design assistant. Tell me about your project and I'll help find the perfect interior solution for you!</div>
  </div>
  <div class="input-area">
    <input type="text" id="input" placeholder="Type your message..." autofocus>
    <button id="sendBtn">→</button>
  </div>

<script>
(function() {
  const SESSION_KEY = 'casamelia_session';
  const CONVERSATION_KEY = 'casamelia_active_conversation';
  let sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
    localStorage.setItem(SESSION_KEY, sessionId);
  }
  let activeConversationId = localStorage.getItem(CONVERSATION_KEY) || '';

  const API_URL = '${origin}/api/chat/public';
  const messagesEl = document.getElementById('messages');
  const inputEl = document.getElementById('input');
  const sendBtn = document.getElementById('sendBtn');
  const newChatBtn = document.getElementById('newChatBtn');
  const greeting = "Hi! Welcome to Casamelia International. I'm your AI design assistant. Tell me about your project and I'll help find the perfect interior solution for you!";

  let leadInfo = {};

  function clearMessages() {
    messagesEl.innerHTML = '';
  }

  function addMessage(text, isUser) {
    const div = document.createElement('div');
    div.className = 'msg ' + (isUser ? 'user' : 'bot');
    div.textContent = text;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function setInputState(enabled) {
    inputEl.disabled = !enabled;
    sendBtn.disabled = !enabled;
    newChatBtn.disabled = !enabled;
  }

  function mergeLeadInfo(nextLeadInfo) {
    if (!nextLeadInfo) return;
    leadInfo = Object.assign({}, leadInfo, nextLeadInfo);
  }

  async function restoreConversation() {
    setInputState(false);
    try {
      const params = new URLSearchParams({ sessionId: sessionId });
      if (activeConversationId) params.set('conversationId', activeConversationId);
      const res = await fetch(API_URL + '?' + params.toString(), {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Unable to load chat');
      }

      mergeLeadInfo(data.conversation);
      if (data.conversation && data.conversation.conversation_id) {
        activeConversationId = data.conversation.conversation_id;
        localStorage.setItem(CONVERSATION_KEY, activeConversationId);
      }
      clearMessages();

      if (data.messages && data.messages.length) {
        data.messages.forEach(function(msg) {
          addMessage(msg.message, msg.sender === 'visitor');
        });
      } else {
        addMessage(greeting, false);
      }
    } catch {
      clearMessages();
      addMessage("Sorry, chat history is temporarily unavailable. You can still send a message and we'll try again.", false);
    }
    setInputState(true);
    inputEl.focus();
  }

  async function sendMessage(text) {
    addMessage(text, true);
    setInputState(false);

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, sessionId, conversationId: activeConversationId, leadInfo }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to send message');
      }
      if (data.reply) {
        if (data.conversationId) {
          activeConversationId = data.conversationId;
          localStorage.setItem(CONVERSATION_KEY, activeConversationId);
        }
        addMessage(data.reply, false);
        mergeLeadInfo(data.leadInfo);
      }
    } catch {
      addMessage("Sorry, I couldn't save or send that message right now. Please try again.", false);
    }

    setInputState(true);
    inputEl.focus();
  }

  async function startNewConversation() {
    setInputState(false);
    try {
      const identity = {
        name: leadInfo.name,
        phone: leadInfo.phone,
        email: leadInfo.email
      };
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'new_conversation', sessionId, leadInfo: identity }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to start new chat');
      }
      activeConversationId = data.conversationId || '';
      if (activeConversationId) {
        localStorage.setItem(CONVERSATION_KEY, activeConversationId);
      }
      leadInfo = identity;
      clearMessages();
      addMessage(greeting, false);
    } catch {
      addMessage("Sorry, I couldn't start a new chat right now. Please try again.", false);
    }
    setInputState(true);
    inputEl.focus();
  }

  inputEl.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && inputEl.value.trim()) {
      sendMessage(inputEl.value.trim());
      inputEl.value = '';
    }
  });

  sendBtn.addEventListener('click', function() {
    if (inputEl.value.trim()) {
      sendMessage(inputEl.value.trim());
      inputEl.value = '';
    }
  });

  newChatBtn.addEventListener('click', startNewConversation);

  restoreConversation();
})();
</script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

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
  .quick-replies { display: flex; flex-wrap: wrap; gap: 8px; align-self: flex-start; max-width: 100%; }
  .quick-replies button { background: #fff; color: #0d1b2a; border: 1px solid rgba(13,27,42,0.16); border-radius: 999px; padding: 8px 12px; font-size: 12px; cursor: pointer; box-shadow: 0 1px 3px rgba(0,0,0,0.06); }
  .quick-replies button:hover { border-color: #d4af37; color: #0d1b2a; }
  .input-area { display: flex; gap: 8px; padding: 12px 16px; background: #fff; border-top: 1px solid #e0e0e0; border-radius: 0 0 16px 16px; }
  .input-area input { flex: 1; min-width: 0; padding: 10px 14px; border: 1px solid #ddd; border-radius: 24px; font-size: 13px; outline: none; }
  .input-area input:focus { border-color: #d4af37; }
  .input-area button { background: #0d1b2a; color: #fff; border: none; border-radius: 50%; width: 38px; height: 38px; cursor: pointer; font-size: 16px; display: flex; align-items: center; justify-content: center; flex: 0 0 38px; }
  .input-area button:hover { background: #1a2d42; }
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
  <div class="messages" id="messages"></div>
  <div class="input-area">
    <input type="text" id="input" placeholder="Type your message..." autofocus>
    <button id="sendBtn">→</button>
  </div>

<script>
(function() {
  const SESSION_KEY = 'casamelia_session';
  const CONVERSATION_KEY = 'casamelia_active_conversation';
  const API_URL = '${origin}/api/chat/public';

  const messagesEl = document.getElementById('messages');
  const inputEl = document.getElementById('input');
  const sendBtn = document.getElementById('sendBtn');
  const newChatBtn = document.getElementById('newChatBtn');

  const projectOptions = [
    ['Villa Interiors', 'villa'],
    ['Apartment Interiors', 'apartment'],
    ['Independent House', 'independent_house'],
    ['Commercial Space', 'commercial_space'],
    ['Hotel / Restaurant', 'hotel_restaurant'],
    ['Office Interiors', 'office'],
    ['Modular Kitchen', 'modular_kitchen']
  ];
  const budgetOptions = ['₹10L - ₹25L', '₹25L - ₹50L', '₹50L - ₹1Cr', '₹1Cr+'];
  const timelineOptions = ['Within 3 months', '3 - 6 months', '6 - 12 months', 'After 12 months', 'Not decided'];
  const serviceDescriptions = {
    villa: 'Our villa interiors combine luxury planning, custom manufacturing and detailed execution for larger homes.',
    apartment: 'Our apartment interiors focus on smart space planning, premium finishes and efficient execution.',
    independent_house: 'For independent homes, we help plan cohesive interiors across rooms with custom storage and finishes.',
    commercial_space: 'For commercial spaces, we design functional, brand-aligned interiors for offices, retail and hospitality needs.',
    hotel_restaurant: 'For hotel and restaurant interiors, we focus on guest experience, durability, ambience and operational flow.',
    office: 'Our office interiors support productive layouts, meeting spaces, storage and brand-led design.',
    modular_kitchen: 'Our modular kitchens are planned around workflow, storage, finishes and long-term durability.'
  };

  let sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
    localStorage.setItem(SESSION_KEY, sessionId);
  }

  let activeConversationId = localStorage.getItem(CONVERSATION_KEY) || '';
  let leadInfo = {};
  let flow = 'welcome';
  let step = 'welcome';
  let selectedService = '';
  let restoring = false;

  function clearMessages() {
    messagesEl.innerHTML = '';
  }

  function scrollBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function addMessage(text, isUser) {
    const div = document.createElement('div');
    div.className = 'msg ' + (isUser ? 'user' : 'bot');
    div.textContent = text;
    messagesEl.appendChild(div);
    scrollBottom();
  }

  function clearQuickReplies() {
    messagesEl.querySelectorAll('.quick-replies').forEach(function(element) { element.remove(); });
  }

  function addQuickReplies(options) {
    clearQuickReplies();
    const wrap = document.createElement('div');
    wrap.className = 'quick-replies';
    options.forEach(function(option) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option.label;
      button.addEventListener('click', function() { handleQuickReply(option); });
      wrap.appendChild(button);
    });
    messagesEl.appendChild(wrap);
    scrollBottom();
  }

  function addBot(text, options, persist) {
    addMessage(text, false);
    if (persist !== false && !restoring) saveMessages([{ sender: 'ai', message: text }]);
    if (options && options.length) addQuickReplies(options);
  }

  function addUser(text, nextLeadInfo) {
    addMessage(text, true);
    if (nextLeadInfo) leadInfo = Object.assign({}, leadInfo, nextLeadInfo);
    saveMessages([{ sender: 'customer', message: text }]);
  }

  function setInputState(enabled) {
    inputEl.disabled = !enabled;
    sendBtn.disabled = !enabled;
    newChatBtn.disabled = !enabled;
  }

  function setInputMode(mode) {
    inputEl.type = mode || 'text';
    inputEl.placeholder =
      mode === 'tel' ? 'Enter phone number...' :
      mode === 'email' ? 'Enter email address...' :
      'Type your message...';
  }

  function mergeLeadInfo(nextLeadInfo) {
    if (!nextLeadInfo) return;
    leadInfo = Object.assign({}, leadInfo, nextLeadInfo);
  }

  async function saveMessages(messages, status) {
    if (!activeConversationId || !messages.length) return;
    try {
      await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_guided_messages',
          sessionId: sessionId,
          conversationId: activeConversationId,
          leadInfo: leadInfo,
          status: status,
          messages: messages
        })
      });
    } catch {}
  }

  function projectLabel(value) {
    const match = projectOptions.find(function(option) { return option[1] === value; });
    return match ? match[0] : '-';
  }

  function projectQuickReplies() {
    return projectOptions.map(function(option) {
      return { label: option[0], type: 'project', value: option[1] };
    });
  }

  function mainMenuOptions() {
    return [
      { label: 'Get Free Quote', type: 'main_quote' },
      { label: 'Talk to Designer', type: 'main_designer' },
      { label: 'Explore Services', type: 'main_services' },
      { label: 'Ongoing Project', type: 'main_ongoing' }
    ];
  }

  function detectProject(text) {
    const lower = text.toLowerCase();
    if (lower.includes('modular') || lower.includes('kitchen')) return 'modular_kitchen';
    if (lower.includes('commercial')) return 'commercial_space';
    if (lower.includes('hotel') || lower.includes('restaurant')) return 'hotel_restaurant';
    if (lower.includes('villa')) return 'villa';
    if (lower.includes('apartment') || lower.includes('flat')) return 'apartment';
    if (lower.includes('office')) return 'office';
    if (lower.includes('independent')) return 'independent_house';
    return '';
  }

  function looksLikeBudget(text) {
    return /(?:₹|rs|inr|lakh|lakhs|lac|cr|crore|\\d+\\s*-\\s*\\d+)/i.test(text);
  }

  function isAmbiguousBudget(text) {
    return /^\\d+(?:\\.\\d+)?$/.test(text.trim());
  }

  function validPhone(text) {
    const digits = text.replace(/\\D/g, '').replace(/^91(?=\\d{10}$)/, '');
    return /^[6-9]\\d{9}$/.test(digits) ? digits : '';
  }

  function validEmail(text) {
    return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(text.trim());
  }

  function showWelcome(persist) {
    flow = 'welcome';
    step = 'welcome';
    setInputMode('text');
    addBot('Hi! Welcome to Casamelia International.', null, persist);
    addBot('How can we help you today?', mainMenuOptions(), persist);
  }

  function askProject() {
    step = 'project_type';
    setInputMode('text');
    addBot('What type of project are you looking for?', projectQuickReplies());
  }

  function askLocation() {
    step = 'location';
    setInputMode('text');
    addBot('Where is your project located?');
  }

  function askBudget() {
    step = 'budget';
    setInputMode('text');
    addBot('What is your approximate project budget?', budgetOptions.map(function(label) {
      return { label: label, type: 'budget', value: label };
    }).concat([{ label: 'Enter custom budget', type: 'custom_budget' }]));
  }

  function askRequirements() {
    step = 'requirements';
    setInputMode('text');
    addBot('Tell us a little about what you need.');
  }

  function askTimeline() {
    step = 'timeline';
    setInputMode('text');
    addBot('When are you planning to start the project?', timelineOptions.map(function(label) {
      return { label: label, type: 'timeline', value: label };
    }));
  }

  function askName() {
    step = 'name';
    setInputMode('text');
    addBot('May I have your name?');
  }

  function askPhone() {
    step = 'phone';
    setInputMode('tel');
    addBot('To connect you with our design team, could you please share your phone number?');
  }

  function askEmail() {
    step = 'email';
    setInputMode('email');
    addBot('Would you like to share your email address?', [{ label: 'Skip', type: 'skip_email' }]);
  }

  function showFinal() {
    step = 'complete';
    setInputMode('text');
    const summary =
      'Thanks' + (leadInfo.name ? ', ' + leadInfo.name : '') + "! Here's what we have:\\n\\n" +
      'Project:\\n' + projectLabel(leadInfo.property_type) + '\\n\\n' +
      'Location:\\n' + (leadInfo.location || '-') + '\\n\\n' +
      'Budget:\\n' + (leadInfo.budget || '-') + '\\n\\n' +
      'Requirements:\\n' + (leadInfo.requirements || '-') + '\\n\\n' +
      'Timeline:\\n' + (leadInfo.timeline || '-') + '\\n\\n' +
      'Phone:\\n' + (leadInfo.phone || '-') + '\\n\\n' +
      'Our team can now review your requirements and get in touch with you.';
    addBot(summary, [{ label: 'Start New Conversation', type: 'new_chat' }]);
    saveMessages([], 'qualified');
  }

  function nextQuestion() {
    if (!leadInfo.property_type) return askProject();
    if (!leadInfo.location) return askLocation();
    if (!leadInfo.budget && flow !== 'designer') return askBudget();
    if (!leadInfo.requirements) return askRequirements();
    if (!leadInfo.timeline && flow === 'quote') return askTimeline();
    if (!leadInfo.name) return askName();
    if (!leadInfo.phone) return askPhone();
    if (flow === 'quote' && !('email' in leadInfo)) return askEmail();
    return showFinal();
  }

  function answerBrieflyAndRepeat(question) {
    let answer = 'That is a good question. Our team recommends materials and solutions based on the design, performance needs and budget.';
    if (/whatsapp|send|price|brochure|call/i.test(question)) {
      answer = "Thanks. I've recorded your details. Our team can review your requirement and contact you.";
    }
    addBot(answer);
    if (step === 'project_type') askProject();
    else if (step === 'location') askLocation();
    else if (step === 'budget') askBudget();
    else if (step === 'requirements') askRequirements();
    else if (step === 'timeline') askTimeline();
    else if (step === 'name') askName();
    else if (step === 'phone') askPhone();
    else if (step === 'email') askEmail();
  }

  function handleQuickReply(option) {
    clearQuickReplies();

    if (option.type === 'new_chat') return startNewConversation();
    if (option.type === 'main_quote') {
      flow = 'quote';
      addUser(option.label);
      addBot("Great! Let's understand your project.");
      return askProject();
    }
    if (option.type === 'main_designer') {
      flow = 'designer';
      addUser(option.label);
      addBot("Absolutely. I'll collect a few details so our design team can understand your requirement.");
      return askProject();
    }
    if (option.type === 'main_services') {
      flow = 'services';
      addUser(option.label);
      return addBot('Please choose a service to explore.', projectQuickReplies().map(function(item) {
        return Object.assign({}, item, { type: 'service' });
      }));
    }
    if (option.type === 'main_ongoing') {
      flow = 'ongoing';
      step = 'ongoing_customer';
      addUser(option.label);
      return addBot('Are you an existing Casamelia customer?', [
        { label: 'Yes', type: 'ongoing_yes' },
        { label: 'No', type: 'ongoing_no' }
      ]);
    }
    if (option.type === 'service') {
      selectedService = option.value;
      addUser(option.label, { property_type: option.value });
      return addBot(serviceDescriptions[option.value] || 'We can help with this service.', [
        { label: 'Get a Quote', type: 'service_quote' },
        { label: 'Talk to Designer', type: 'service_designer' },
        { label: 'Main Menu', type: 'main_menu' }
      ]);
    }
    if (option.type === 'service_quote' || option.type === 'service_designer') {
      flow = option.type === 'service_quote' ? 'quote' : 'designer';
      addUser(option.label);
      if (selectedService) leadInfo.property_type = selectedService;
      addBot(option.type === 'service_quote' ? "Great! Let's understand your project." : "Absolutely. I'll collect a few details so our design team can understand your requirement.");
      return nextQuestion();
    }
    if (option.type === 'main_menu') {
      addUser(option.label);
      return showWelcome();
    }
    if (option.type === 'ongoing_yes' || option.type === 'ongoing_no') {
      addUser(option.label);
      flow = 'ongoing';
      step = 'name';
      addBot(option.type === 'ongoing_yes' ? 'Sure. I can record your request so the team can review it.' : 'No problem. I can collect your details and requirement.');
      return askName();
    }
    if (option.type === 'project') {
      addUser(option.label, { property_type: option.value, requirements: option.label });
      return nextQuestion();
    }
    if (option.type === 'budget') {
      addUser(option.label, { budget: option.value });
      return nextQuestion();
    }
    if (option.type === 'custom_budget') {
      addUser(option.label);
      step = 'budget';
      return addBot('Please enter your approximate budget. For example, ₹10 lakh or ₹10–20 lakh.');
    }
    if (option.type === 'timeline') {
      addUser(option.label, { timeline: option.value });
      return nextQuestion();
    }
    if (option.type === 'skip_email') {
      leadInfo.email = '';
      addUser(option.label, { email: '' });
      return showFinal();
    }
  }

  function handleTyped(text) {
    clearQuickReplies();
    const projectType = detectProject(text);
    if (projectType) {
      flow = flow === 'welcome' ? 'quote' : flow;
      addUser(text, { property_type: projectType, requirements: text });
      return nextQuestion();
    }

    if ((step === 'welcome' || step === 'project_type') && !projectType) {
      addUser(text);
      return answerBrieflyAndRepeat(text);
    }

    if (step === 'location') {
      if (looksLikeBudget(text)) {
        if (isAmbiguousBudget(text)) {
          addUser(text);
          return addBot('Could you clarify your budget? For example, ₹10 lakh, ₹10–20 lakh, etc.');
        }
        addUser(text, { budget: text });
        return nextQuestion();
      }
      addUser(text, { location: text });
      return nextQuestion();
    }

    if (step === 'budget') {
      if (isAmbiguousBudget(text)) {
        addUser(text);
        return addBot('Could you clarify your budget? For example, ₹10 lakh, ₹10–20 lakh, etc.');
      }
      addUser(text, { budget: text });
      return nextQuestion();
    }

    if (step === 'requirements') {
      if (text.endsWith('?')) {
        addUser(text);
        return answerBrieflyAndRepeat(text);
      }
      addUser(text, { requirements: text });
      return nextQuestion();
    }

    if (step === 'timeline') {
      addUser(text, { timeline: text });
      return nextQuestion();
    }

    if (step === 'name') {
      addUser(text, { name: text });
      return nextQuestion();
    }

    if (step === 'phone') {
      const phone = validPhone(text);
      if (!phone) {
        addUser(text);
        return addBot('Please enter a valid 10-digit mobile number so our team can contact you.');
      }
      addUser(phone, { phone: phone });
      return nextQuestion();
    }

    if (step === 'email') {
      if (!validEmail(text)) {
        addUser(text);
        return addBot('Please enter a valid email address, or choose Skip.', [{ label: 'Skip', type: 'skip_email' }]);
      }
      addUser(text, { email: text });
      return showFinal();
    }

    addUser(text);
    answerBrieflyAndRepeat(text);
  }

  function inferStepFromLeadInfo() {
    if (!leadInfo.property_type && !leadInfo.location && !leadInfo.budget && !leadInfo.requirements) return showWelcome(false);
    flow = leadInfo.timeline ? 'quote' : flow;
    nextQuestion();
  }

  async function restoreConversation() {
    setInputState(false);
    try {
      const params = new URLSearchParams({ sessionId: sessionId });
      if (activeConversationId) params.set('conversationId', activeConversationId);
      const res = await fetch(API_URL + '?' + params.toString(), {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load chat');

      mergeLeadInfo(data.conversation);
      if (data.conversation && data.conversation.conversation_id) {
        activeConversationId = data.conversation.conversation_id;
        localStorage.setItem(CONVERSATION_KEY, activeConversationId);
      }

      clearMessages();
      if (data.messages && data.messages.length) {
        data.messages.forEach(function(msg) {
          if (msg.metadata && msg.metadata.leadInfo) mergeLeadInfo(msg.metadata.leadInfo);
          addMessage(msg.message, msg.sender === 'visitor');
        });
        restoring = true;
        inferStepFromLeadInfo();
        restoring = false;
      } else {
        showWelcome();
      }
    } catch {
      clearMessages();
      addMessage("Sorry, chat history is temporarily unavailable. You can still send a message and we'll try again.", false);
    }
    setInputState(true);
    inputEl.focus();
  }

  async function startNewConversation() {
    setInputState(false);
    try {
      const identity = { name: leadInfo.name, phone: leadInfo.phone, email: leadInfo.email };
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'new_conversation', sessionId: sessionId, leadInfo: identity })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to start new chat');
      activeConversationId = data.conversationId || '';
      if (activeConversationId) localStorage.setItem(CONVERSATION_KEY, activeConversationId);
      leadInfo = identity;
      flow = 'welcome';
      step = 'welcome';
      clearMessages();
      showWelcome();
    } catch {
      addMessage("Sorry, I couldn't start a new chat right now. Please try again.", false);
    }
    setInputState(true);
    inputEl.focus();
  }

  inputEl.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && inputEl.value.trim()) {
      const text = inputEl.value.trim();
      inputEl.value = '';
      handleTyped(text);
    }
  });

  sendBtn.addEventListener('click', function() {
    if (inputEl.value.trim()) {
      const text = inputEl.value.trim();
      inputEl.value = '';
      handleTyped(text);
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

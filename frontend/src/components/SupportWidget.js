import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { playNotificationSound } from '@/utils/notificationSound';
import {
  MessageCircle, X, Send, Loader2, Phone, Check, CheckCheck, Headphones
} from 'lucide-react';

const SupportWidget = () => {
  const { token, API, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState('menu');
  const [config, setConfig] = useState({ whatsapp_number: '', live_chat_enabled: true });
  const [messages, setMessages] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const messagesEndRef = useRef(null);
  const prevMsgCountRef = useRef(0);

  useEffect(() => {
    fetch(`${API}/support/config`).then(r => r.ok ? r.json() : null).then(d => { if (d) setConfig(d); }).catch(() => {});
  }, [API]);

  useEffect(() => {
    if (!token || !open || view !== 'chat') return;
    const fetchChat = async () => {
      try {
        const res = await fetch(`${API}/chat/my-conversation`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          const data = await res.json();
          if (data.conversation_id) setConversationId(data.conversation_id);
          const newMsgs = data.messages || [];
          if (newMsgs.length > prevMsgCountRef.current && prevMsgCountRef.current > 0) {
            const lastMsg = newMsgs[newMsgs.length - 1];
            if (lastMsg?.sender === 'admin') playNotificationSound();
          }
          prevMsgCountRef.current = newMsgs.length;
          setMessages(newMsgs);
          setUnread(0);
          setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        }
      } catch {}
    };
    fetchChat();
    const interval = setInterval(fetchChat, 5000);
    return () => clearInterval(interval);
  }, [token, open, view]);

  // Poll unread when widget closed
  useEffect(() => {
    if (!token || open) return;
    const checkUnread = async () => {
      try {
        const res = await fetch(`${API}/chat/my-conversation`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) {
          const data = await res.json();
          const adminMsgs = (data.messages || []).filter(m => m.sender === 'admin' && !m.read_by_user);
          if (adminMsgs.length > unread && unread >= 0) playNotificationSound();
          setUnread(adminMsgs.length);
        }
      } catch {}
    };
    checkUnread();
    const interval = setInterval(checkUnread, 15000);
    return () => clearInterval(interval);
  }, [token, open]);

  const handleSend = async () => {
    if (!input.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`${API}/chat/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: input })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.conversation_id) setConversationId(data.conversation_id);
        setInput('');
        // Refresh messages
        const msgRes = await fetch(`${API}/chat/my-conversation`, { headers: { Authorization: `Bearer ${token}` } });
        if (msgRes.ok) {
          const msgData = await msgRes.json();
          setMessages(msgData.messages || []);
          prevMsgCountRef.current = (msgData.messages || []).length;
          setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
        }
      }
    } catch {}
    finally { setSending(false); }
  };

  const openWhatsApp = () => {
    const num = config.whatsapp_number?.replace(/[^0-9+]/g, '') || '';
    window.open(`https://wa.me/${num.replace('+', '')}`, '_blank');
  };

  if (!user || user.role === 'admin') return null;

  const showChat = config.live_chat_enabled;
  const showWhatsApp = !!config.whatsapp_number;
  if (!showChat && !showWhatsApp) return null;

  return (
    <>
      {/* Floating Button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-[#6C63FF] hover:bg-[#5952D4] text-white rounded-full shadow-xl flex items-center justify-center transition-transform hover:scale-110"
          data-testid="support-fab"
        >
          <Headphones className="w-6 h-6" />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] font-bold flex items-center justify-center">{unread}</span>
          )}
        </button>
      )}

      {/* Widget Panel */}
      {open && (
        <div className="fixed bottom-6 right-6 z-50 w-[360px] max-h-[520px] bg-white rounded-2xl shadow-2xl border border-zinc-200 flex flex-col overflow-hidden" data-testid="support-widget">
          {/* Header */}
          <div className="bg-[#6C63FF] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              {view !== 'menu' && (
                <button onClick={() => setView('menu')} className="hover:bg-white/10 rounded p-1">
                  <X className="w-4 h-4" />
                </button>
              )}
              <Headphones className="w-5 h-5" />
              <span className="font-semibold">Support</span>
            </div>
            <button onClick={() => { setOpen(false); setView('menu'); }} className="hover:bg-white/10 rounded p-1" data-testid="close-support">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Menu View */}
          {view === 'menu' && (
            <div className="p-5 space-y-3">
              <p className="text-sm text-zinc-600">How can we help you today?</p>
              {showChat && (
                <button
                  onClick={() => setView('chat')}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-zinc-200 hover:border-[#6C63FF] hover:bg-[#6C63FF]/5 transition-all text-left"
                  data-testid="open-live-chat"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#6C63FF]/10 flex items-center justify-center">
                    <MessageCircle className="w-6 h-6 text-[#6C63FF]" />
                  </div>
                  <div>
                    <p className="font-semibold text-zinc-900">Live Chat</p>
                    <p className="text-xs text-zinc-500">Chat with our support team</p>
                  </div>
                  {unread > 0 && <Badge className="ml-auto bg-red-500 text-white">{unread}</Badge>}
                </button>
              )}
              {showWhatsApp && (
                <button
                  onClick={openWhatsApp}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-zinc-200 hover:border-green-500 hover:bg-green-50 transition-all text-left"
                  data-testid="open-whatsapp"
                >
                  <div className="w-11 h-11 rounded-xl bg-green-100 flex items-center justify-center">
                    <Phone className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-zinc-900">WhatsApp</p>
                    <p className="text-xs text-zinc-500">Connect on WhatsApp</p>
                  </div>
                </button>
              )}
            </div>
          )}

          {/* Chat View */}
          {view === 'chat' && (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50/50 max-h-[340px]">
                {messages.length === 0 && (
                  <div className="text-center py-8 text-zinc-400">
                    <MessageCircle className="w-10 h-10 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">Send a message to start the conversation</p>
                  </div>
                )}
                {messages.map((msg) => (
                  <div key={msg.message_id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${
                      msg.sender === 'user'
                        ? 'bg-[#6C63FF] text-white rounded-br-md'
                        : 'bg-white border border-zinc-200 text-zinc-900 rounded-bl-md'
                    }`}>
                      {msg.sender === 'admin' && <p className="text-[10px] font-semibold text-[#6C63FF] mb-0.5">Support Team</p>}
                      <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                      <div className={`flex items-center gap-1 mt-0.5 ${msg.sender === 'user' ? 'justify-end' : ''}`}>
                        <span className={`text-[10px] ${msg.sender === 'user' ? 'text-white/60' : 'text-zinc-400'}`}>
                          {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {msg.sender === 'user' && (
                          msg.read_by_admin
                            ? <CheckCheck className="w-3 h-3 text-cyan-300" />
                            : <Check className="w-3 h-3 text-white/50" />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
              <div className="p-3 border-t border-zinc-100 bg-white">
                <div className="flex gap-2">
                  <Input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Type a message..."
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    className="text-sm"
                    data-testid="user-chat-input"
                  />
                  <Button onClick={handleSend} disabled={!input.trim() || sending} size="sm" className="bg-[#6C63FF] hover:bg-[#5952D4]" data-testid="user-send-btn">
                    {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};

export default SupportWidget;

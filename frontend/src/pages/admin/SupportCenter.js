import React, { useState, useEffect, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { getUploadUrl } from '@/utils/uploadUrl';
import { playNotificationSound } from '@/utils/notificationSound';
import {
  MessageSquare, Phone, Save, Loader2, Send, User,
  Clock, ChevronLeft, Check, CheckCheck, Settings2
} from 'lucide-react';

const AdminSupportCenter = () => {
  const { token, API } = useAuth();
  const [tab, setTab] = useState('inbox');
  const [config, setConfig] = useState({ whatsapp_number: '', live_chat_enabled: true });
  const [conversations, setConversations] = useState([]);
  const [selectedConvo, setSelectedConvo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef(null);
  const prevUnreadRef = useRef(-1);

  const fetchConfig = async () => {
    try {
      const res = await fetch(`${API}/admin/support-config`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setConfig(await res.json());
    } catch {}
  };

  const fetchConversations = async () => {
    try {
      const res = await fetch(`${API}/chat/conversations`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        const totalUnread = data.reduce((sum, c) => sum + (c.unread_count || 0), 0);
        if (prevUnreadRef.current >= 0 && totalUnread > prevUnreadRef.current) {
          playNotificationSound();
        }
        prevUnreadRef.current = totalUnread;
        setConversations(data);
      }
    } catch {}
  };

  const fetchMessages = async (convoId) => {
    try {
      const res = await fetch(`${API}/chat/messages/${convoId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        setMessages(await res.json());
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      }
    } catch {}
  };

  useEffect(() => {
    Promise.all([fetchConfig(), fetchConversations()]).finally(() => setLoading(false));
    const interval = setInterval(fetchConversations, 8000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedConvo) {
      fetchMessages(selectedConvo.conversation_id);
      const interval = setInterval(() => fetchMessages(selectedConvo.conversation_id), 6000);
      return () => clearInterval(interval);
    }
  }, [selectedConvo?.conversation_id]);

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/admin/support-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(config)
      });
      if (res.ok) toast.success('Support settings updated');
    } catch { toast.error('Failed to save'); }
    finally { setSaving(false); }
  };

  const handleReply = async () => {
    if (!reply.trim() || !selectedConvo) return;
    setSending(true);
    try {
      const res = await fetch(`${API}/chat/admin/reply/${selectedConvo.conversation_id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: reply })
      });
      if (res.ok) {
        setReply('');
        fetchMessages(selectedConvo.conversation_id);
        fetchConversations();
      }
    } catch { toast.error('Failed to send'); }
    finally { setSending(false); }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-[#6C63FF] border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="admin-support-center">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Support Center
            </h1>
            <p className="text-zinc-500 mt-1">Manage live chat and WhatsApp support settings.</p>
          </div>
          <div className="flex gap-2">
            <Button variant={tab === 'inbox' ? 'default' : 'outline'} onClick={() => setTab('inbox')}
              className={tab === 'inbox' ? 'bg-[#6C63FF] hover:bg-[#5952D4]' : ''} data-testid="tab-inbox">
              <MessageSquare className="w-4 h-4 mr-2" /> Inbox
              {conversations.reduce((s, c) => s + (c.unread_count || 0), 0) > 0 && (
                <Badge className="ml-2 bg-red-500 text-white text-xs px-1.5 py-0">{conversations.reduce((s, c) => s + (c.unread_count || 0), 0)}</Badge>
              )}
            </Button>
            <Button variant={tab === 'settings' ? 'default' : 'outline'} onClick={() => setTab('settings')}
              className={tab === 'settings' ? 'bg-[#6C63FF] hover:bg-[#5952D4]' : ''} data-testid="tab-settings">
              <Settings2 className="w-4 h-4 mr-2" /> Settings
            </Button>
          </div>
        </div>

        {tab === 'settings' && (
          <Card className="border-zinc-200 max-w-xl">
            <CardHeader><CardTitle>Support Configuration</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div>
                <Label>WhatsApp Number</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Phone className="w-5 h-5 text-green-600" />
                  <Input
                    value={config.whatsapp_number || ''}
                    onChange={(e) => setConfig({ ...config, whatsapp_number: e.target.value })}
                    placeholder="+8801XXXXXXXXX"
                    className="font-mono text-lg"
                    data-testid="whatsapp-number-input"
                  />
                </div>
                <p className="text-xs text-zinc-400 mt-1">Include country code (e.g., +880 for Bangladesh)</p>
              </div>
              <div className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                <div>
                  <p className="font-medium text-zinc-900">Live Chat Widget</p>
                  <p className="text-sm text-zinc-500">Show/hide the chat bubble for users</p>
                </div>
                <Switch
                  checked={config.live_chat_enabled ?? true}
                  onCheckedChange={(v) => setConfig({ ...config, live_chat_enabled: v })}
                  data-testid="live-chat-toggle"
                />
              </div>
              <Button className="w-full bg-[#6C63FF] hover:bg-[#5952D4]" onClick={handleSaveConfig} disabled={saving} data-testid="save-support-config">
                {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Save Settings
              </Button>
            </CardContent>
          </Card>
        )}

        {tab === 'inbox' && (
          <div className="grid lg:grid-cols-[340px_1fr] gap-4 h-[calc(100vh-220px)] min-h-[500px]">
            {/* Conversation List */}
            <Card className="border-zinc-200 overflow-hidden flex flex-col">
              <div className="p-3 border-b border-zinc-100 bg-zinc-50">
                <p className="text-sm font-semibold text-zinc-600">{conversations.length} Conversations</p>
              </div>
              <div className="flex-1 overflow-y-auto">
                {conversations.length === 0 ? (
                  <div className="p-8 text-center text-zinc-400">
                    <MessageSquare className="w-10 h-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No conversations yet</p>
                  </div>
                ) : conversations.map((c) => (
                  <button
                    key={c.conversation_id}
                    onClick={() => setSelectedConvo(c)}
                    className={`w-full text-left p-3 border-b border-zinc-50 hover:bg-zinc-50 transition-colors ${
                      selectedConvo?.conversation_id === c.conversation_id ? 'bg-[#6C63FF]/5 border-l-2 border-l-[#6C63FF]' : ''
                    }`}
                    data-testid={`convo-${c.conversation_id}`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-zinc-900 text-sm truncate">{c.user_name}</p>
                      {c.unread_count > 0 && (
                        <Badge className="bg-red-500 text-white text-xs px-1.5 min-w-[20px] text-center">{c.unread_count}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 capitalize">{c.user_role}</p>
                    <p className="text-xs text-zinc-400 truncate mt-1">{c.last_message}</p>
                  </button>
                ))}
              </div>
            </Card>

            {/* Chat Area */}
            <Card className="border-zinc-200 overflow-hidden flex flex-col">
              {!selectedConvo ? (
                <div className="flex-1 flex items-center justify-center text-zinc-400">
                  <div className="text-center">
                    <MessageSquare className="w-16 h-16 mx-auto mb-3 opacity-30" />
                    <p>Select a conversation to view messages</p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Chat Header */}
                  <div className="p-4 border-b border-zinc-100 bg-zinc-50 flex items-center gap-3">
                    <button onClick={() => setSelectedConvo(null)} className="lg:hidden">
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <div className="w-9 h-9 rounded-full bg-[#6C63FF]/10 flex items-center justify-center">
                      <User className="w-5 h-5 text-[#6C63FF]" />
                    </div>
                    <div>
                      <p className="font-semibold text-zinc-900">{selectedConvo.user_name}</p>
                      <p className="text-xs text-zinc-500">{selectedConvo.user_email} ({selectedConvo.user_role})</p>
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50/50">
                    {messages.map((msg) => (
                      <div key={msg.message_id} className={`flex ${msg.sender === 'admin' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                          msg.sender === 'admin'
                            ? 'bg-[#6C63FF] text-white rounded-br-md'
                            : 'bg-white border border-zinc-200 text-zinc-900 rounded-bl-md'
                        }`}>
                          <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                          <div className={`flex items-center gap-1 mt-1 ${msg.sender === 'admin' ? 'justify-end' : ''}`}>
                            <span className={`text-[10px] ${msg.sender === 'admin' ? 'text-white/60' : 'text-zinc-400'}`}>
                              {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {msg.sender === 'admin' && (
                              msg.read_by_user
                                ? <CheckCheck className="w-3.5 h-3.5 text-cyan-300" />
                                : <Check className="w-3.5 h-3.5 text-white/50" />
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Reply Box */}
                  <div className="p-3 border-t border-zinc-100 bg-white">
                    <div className="flex gap-2">
                      <Input
                        value={reply}
                        onChange={(e) => setReply(e.target.value)}
                        placeholder="Type your reply..."
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleReply(); } }}
                        data-testid="admin-reply-input"
                      />
                      <Button onClick={handleReply} disabled={!reply.trim() || sending} className="bg-[#6C63FF] hover:bg-[#5952D4]" data-testid="admin-send-reply">
                        {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </Card>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminSupportCenter;

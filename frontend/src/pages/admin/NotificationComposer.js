import React, { useState, useEffect, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import {
  Send, Globe, Users, User, Search, CheckCircle2,
  Megaphone, Loader2, X
} from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';

const targetOptions = [
  { value: 'all', label: 'All Users', desc: 'Brands + Influencers', icon: Globe, color: 'bg-[#6C63FF]/10 text-[#6C63FF] border-[#6C63FF]/20' },
  { value: 'influencers', label: 'Influencers Only', desc: 'All influencers', icon: Users, color: 'bg-pink-100 text-pink-700 border-pink-200' },
  { value: 'brands', label: 'Brands Only', desc: 'All brands', icon: Megaphone, color: 'bg-[#00D2FF]/10 text-[#00D2FF] border-[#00D2FF]/20' },
  { value: 'individual', label: 'Individual User', desc: 'Private message', icon: User, color: 'bg-amber-100 text-amber-700 border-amber-200' },
];

const AdminNotificationComposer = () => {
  const { token, API } = useAuth();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [target, setTarget] = useState('all');
  const [targetUser, setTargetUser] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [sending, setSending] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [sentHistory, setSentHistory] = useState([]);
  const searchRef = useRef(null);

  useEffect(() => {
    if (target !== 'individual') {
      setTargetUser(null);
      setUserSearch('');
      setSearchResults([]);
    }
  }, [target]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (userSearch.length < 2) { setSearchResults([]); return; }
      setSearching(true);
      try {
        const res = await fetch(`${API}/admin/user-search?q=${encodeURIComponent(userSearch)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) setSearchResults(await res.json());
      } catch { }
      setSearching(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [userSearch]);

  const handleSend = async () => {
    setSending(true);
    try {
      const payload = { title, body, target };
      if (target === 'individual' && targetUser) {
        payload.target_user_id = targetUser.user_id;
      }
      const res = await fetch(`${API}/admin/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Sent to ${data.count} user(s)`);
        setSentHistory(prev => [{
          title, body, target,
          targetName: targetUser?.name,
          count: data.count,
          time: new Date().toLocaleTimeString()
        }, ...prev].slice(0, 5));
        setTitle('');
        setBody('');
        setTargetUser(null);
        setUserSearch('');
      } else {
        const err = await res.json();
        toast.error(err.detail || 'Failed to send');
      }
    } catch {
      toast.error('Failed to send notification');
    } finally {
      setSending(false);
      setShowConfirm(false);
    }
  };

  const canSend = title.trim() && body.trim() && (target !== 'individual' || targetUser);

  const getTargetLabel = () => {
    const opt = targetOptions.find(o => o.value === target);
    if (target === 'individual' && targetUser) return `${targetUser.name} (${targetUser.email})`;
    return opt?.label || target;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-3xl" data-testid="admin-notification-composer">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Notification Composer
          </h1>
          <p className="text-zinc-500 mt-1">Broadcast messages to your platform users.</p>
        </div>

        <Card className="border-zinc-200">
          <CardContent className="p-6 space-y-5">
            {/* Target Selector */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2 block">Target Audience</label>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {targetOptions.map((opt) => {
                  const Icon = opt.icon;
                  const isActive = target === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => setTarget(opt.value)}
                      className={`p-3 rounded-xl border-2 text-left transition-all ${
                        isActive ? 'border-[#6C63FF] bg-[#6C63FF]/5' : 'border-zinc-200 hover:border-zinc-300'
                      }`}
                      data-testid={`target-${opt.value}`}
                    >
                      <Icon className={`w-5 h-5 mb-1 ${isActive ? 'text-[#6C63FF]' : 'text-zinc-400'}`} />
                      <p className={`text-sm font-semibold ${isActive ? 'text-[#6C63FF]' : 'text-zinc-700'}`}>{opt.label}</p>
                      <p className="text-xs text-zinc-400">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Individual User Search */}
            {target === 'individual' && (
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2 block">Select User</label>
                {targetUser ? (
                  <div className="flex items-center gap-3 p-3 bg-[#6C63FF]/5 border border-[#6C63FF]/20 rounded-lg">
                    <User className="w-5 h-5 text-[#6C63FF]" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-zinc-900">{targetUser.name}</p>
                      <p className="text-xs text-zinc-500">{targetUser.email} ({targetUser.role})</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => { setTargetUser(null); setUserSearch(''); }} data-testid="clear-target-user">
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="relative" ref={searchRef}>
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                    <Input
                      placeholder="Search by name or email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="pl-10"
                      data-testid="individual-user-search"
                    />
                    {searching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-zinc-400" />}
                    {searchResults.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-zinc-200 rounded-lg shadow-lg z-10 max-h-48 overflow-y-auto">
                        {searchResults.map((u) => (
                          <button
                            key={u.user_id}
                            className="w-full text-left px-4 py-2.5 hover:bg-zinc-50 flex items-center gap-3 border-b last:border-b-0 border-zinc-100"
                            onClick={() => { setTargetUser(u); setSearchResults([]); setUserSearch(''); }}
                            data-testid={`select-user-${u.user_id}`}
                          >
                            <div className="flex-1">
                              <p className="text-sm font-medium text-zinc-900">{u.name}</p>
                              <p className="text-xs text-zinc-500">{u.email}</p>
                            </div>
                            <Badge variant="outline" className="text-xs">{u.role}</Badge>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Title */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2 block">Title</label>
              <Input
                placeholder="Notification title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                data-testid="notification-title"
              />
            </div>

            {/* Body */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2 block">Message Body</label>
              <Textarea
                placeholder="Write your message here..."
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={4}
                maxLength={500}
                data-testid="notification-body"
              />
              <p className="text-xs text-zinc-400 mt-1 text-right">{body.length}/500</p>
            </div>

            {/* Send Button */}
            <Button
              className="w-full bg-[#6C63FF] hover:bg-[#5B54E6] text-white"
              disabled={!canSend || sending}
              onClick={() => setShowConfirm(true)}
              data-testid="send-notification-btn"
            >
              {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              Send Notification
            </Button>
          </CardContent>
        </Card>

        {/* Sent History */}
        {sentHistory.length > 0 && (
          <Card className="border-zinc-200">
            <CardContent className="p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-3">Recent Broadcasts</h3>
              <div className="space-y-2">
                {sentHistory.map((item, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-zinc-50 rounded-lg">
                    <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-zinc-900 truncate">{item.title}</p>
                      <p className="text-xs text-zinc-500">
                        {item.target === 'individual' ? `To: ${item.targetName}` : `To: ${item.target}`} &middot; {item.count} sent &middot; {item.time}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Confirmation Dialog */}
        <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirm Broadcast</AlertDialogTitle>
              <AlertDialogDescription>
                Send "<strong>{title}</strong>" to <strong>{getTargetLabel()}</strong>?
                {target !== 'individual' && ' This will notify all matching users.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-[#6C63FF] hover:bg-[#5B54E6]"
                onClick={handleSend}
                data-testid="confirm-send-btn"
              >
                <Send className="w-4 h-4 mr-2" />
                Confirm & Send
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
};

export default AdminNotificationComposer;

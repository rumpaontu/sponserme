import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { 
  Bell, 
  CheckCheck, 
  Megaphone, 
  Wallet, 
  CheckCircle2, 
  AlertCircle, 
  Gift, 
  Heart,
  MessageCircle,
  Loader2 
} from 'lucide-react';

const iconMap = {
  task_match: Megaphone,
  submission_status: CheckCircle2,
  payout: Wallet,
  deposit: Wallet,
  general: AlertCircle,
  system: Bell
};

const colorMap = {
  task_match: 'bg-[#6C63FF]/10 text-[#6C63FF]',
  submission_status: 'bg-[#10B981]/10 text-[#10B981]',
  payout: 'bg-[#F59E0B]/10 text-[#F59E0B]',
  deposit: 'bg-[#00D2FF]/10 text-[#00D2FF]',
  general: 'bg-zinc-100 text-zinc-600',
  system: 'bg-[#6C63FF]/10 text-[#6C63FF]'
};

const Notifications = () => {
  const { token, user, API } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = async () => {
    try {
      const res = await fetch(`${API}/notifications`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setNotifications(await res.json());
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchNotifications(); }, []);

  const markAsRead = async (id) => {
    await fetch(`${API}/notifications/${id}/read`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    setNotifications(prev => prev.map(n => n.notification_id === id ? { ...n, is_read: true } : n));
  };

  const markAllRead = async () => {
    await fetch(`${API}/notifications/read-all`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    toast.success('All notifications marked as read');
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-[#6C63FF]" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-6" data-testid="notifications-page">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Notifications</h1>
            {unreadCount > 0 && (
              <p className="text-sm text-zinc-500 mt-1">{unreadCount} unread</p>
            )}
          </div>
          {unreadCount > 0 && (
            <Button 
              variant="outline" 
              size="sm" 
              onClick={markAllRead}
              data-testid="mark-all-read-btn"
            >
              <CheckCheck className="w-4 h-4 mr-1" />
              Mark all read
            </Button>
          )}
        </div>

        {notifications.length === 0 ? (
          <Card className="border-zinc-200">
            <CardContent className="p-12 text-center">
              <Bell className="w-12 h-12 text-zinc-300 mx-auto mb-3" />
              <h3 className="text-lg font-semibold text-zinc-700">No notifications</h3>
              <p className="text-sm text-zinc-500 mt-1">You're all caught up!</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {notifications.map(n => {
              const Icon = iconMap[n.type] || Bell;
              const colors = colorMap[n.type] || colorMap.general;
              return (
                <Card
                  key={n.notification_id}
                  className={`border-zinc-200 transition-all cursor-pointer hover:shadow-sm ${!n.is_read ? 'bg-[#6C63FF]/[0.02] border-l-4 border-l-[#6C63FF]' : ''}`}
                  onClick={() => {
                    if (!n.is_read) markAsRead(n.notification_id);
                    if (n.title === 'Campaign Invitation!' && user?.role === 'influencer') {
                      navigate('/influencer/tasks');
                    }
                  }}
                  data-testid={`notification-${n.notification_id}`}
                >
                  <CardContent className="p-4 flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${colors}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className={`text-sm font-semibold ${!n.is_read ? 'text-zinc-900' : 'text-zinc-600'}`}>
                          {n.title}
                        </p>
                        {!n.is_read && (
                          <span className="w-2 h-2 rounded-full bg-[#6C63FF] shrink-0" />
                        )}
                      </div>
                      <p className="text-sm text-zinc-500 mt-0.5">{n.message}</p>
                      <p className="text-xs text-zinc-400 mt-1">{timeAgo(n.created_at)}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Notifications;

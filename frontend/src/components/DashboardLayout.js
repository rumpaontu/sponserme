import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/App';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sparkles, 
  LayoutDashboard, 
  User, 
  ListTodo, 
  Wallet, 
  Megaphone,
  PlusCircle,
  Users,
  Banknote,
  CreditCard,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Newspaper,
  Search,
  ShieldCheck,
  Building2,
  Send,
  UserCog,
  ClipboardCheck,
  Headphones,
  Star,
  Award,
  Flag
} from 'lucide-react';
import { playNotificationSound } from '@/utils/notificationSound';

const DashboardLayout = ({ children }) => {
  const { user, logout, token, API } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const prevUnreadRef = React.useRef(-1);

  React.useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await fetch(`${API}/notifications/unread-count`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          const newCount = data.unread_count || 0;
          // Play sound only if count increased (not on first load)
          if (prevUnreadRef.current >= 0 && newCount > prevUnreadRef.current) {
            playNotificationSound();
          }
          prevUnreadRef.current = newCount;
          setUnreadCount(newCount);
        }
      } catch (err) {}
    };
    if (token) {
      fetchUnread();
      const interval = setInterval(fetchUnread, 15000);
      return () => clearInterval(interval);
    }
  }, [API, token]);

  const getNavItems = () => {
    switch (user?.role) {
      case 'influencer':
        return [
          { path: '/influencer', label: 'Dashboard', icon: LayoutDashboard },
          { path: '/feed', label: 'Feed', icon: Newspaper },
          { path: '/influencer/profile', label: 'Profile', icon: User },
          { path: '/influencer/tasks', label: 'Tasks', icon: ListTodo },
          { path: '/influencer/wallet', label: 'Wallet', icon: Wallet },
        ];
      case 'brand':
        return [
          { path: '/brand', label: 'Dashboard', icon: LayoutDashboard },
          { path: '/feed', label: 'Feed', icon: Newspaper },
          { path: '/brand/directory', label: 'Find Influencers', icon: Search },
          { path: '/brand/wallet', label: 'Wallet', icon: Wallet },
          { path: '/brand/profile', label: 'Profile', icon: User },
          { path: '/brand/campaigns', label: 'Campaigns', icon: Megaphone },
          { path: '/brand/campaigns/new', label: 'Create Campaign', icon: PlusCircle },
        ];
      case 'admin':
        return [
          { path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
          { path: '/admin/verification', label: 'Influencer Approval', icon: ShieldCheck },
          { path: '/admin/brand-approval', label: 'Brand Approval', icon: Building2 },
          { path: '/admin/task-review', label: 'Task Review', icon: ClipboardCheck },
          { path: '/admin/campaigns', label: 'Campaigns', icon: Star },
          { path: '/admin/tiers', label: 'Influencer Tiers', icon: Award },
          { path: '/admin/reports', label: 'Reports', icon: Flag },
          { path: '/admin/users', label: 'User Management', icon: UserCog },
          { path: '/admin/composer', label: 'Broadcast', icon: Send },
          { path: '/admin/finance', label: 'Finance', icon: Banknote },
          { path: '/admin/payouts', label: 'Payouts', icon: CreditCard },
          { path: '/admin/payment-settings', label: 'Payment Methods', icon: Wallet },
          { path: '/admin/support', label: 'Support Center', icon: Headphones },
        ];
      default:
        return [];
    }
  };

  const navItems = getNavItems();

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      {/* Top Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-xl border-b border-zinc-100 h-16">
        <div className="h-full px-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
              className="lg:hidden p-2 hover:bg-zinc-100 rounded-lg"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              data-testid="mobile-sidebar-toggle"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            
            <Link to="/" className="flex items-center gap-2" data-testid="header-logo">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6C63FF] to-[#00D2FF] flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-zinc-900 hidden sm:block" style={{ fontFamily: 'Outfit, sans-serif' }}>
                SponsorMe
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-4">
            {/* Notifications */}
            <Link to={`/${user?.role}/notifications`}>
              <Button variant="ghost" size="icon" className="relative" data-testid="notifications-btn">
                <Bell className="w-5 h-5 text-zinc-600" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center" data-testid="unread-badge">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>
            </Link>

            {/* User Menu */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2 px-2" data-testid="user-menu-btn">
                  <Avatar className="w-8 h-8">
                    <AvatarImage src={user?.picture} />
                    <AvatarFallback className="bg-[#6C63FF] text-white text-sm">
                      {user?.name?.charAt(0)?.toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:block text-sm font-medium text-zinc-900">{user?.name}</span>
                  <ChevronDown className="w-4 h-4 text-zinc-500" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium text-zinc-900">{user?.name}</p>
                  <p className="text-xs text-zinc-500">{user?.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-600 cursor-pointer" data-testid="logout-btn">
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Sidebar */}
      <aside className={`fixed top-16 left-0 bottom-0 w-64 bg-white border-r border-zinc-100 z-40 transform transition-transform duration-200 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <nav className="p-4 space-y-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all ${
                  isActive 
                    ? 'bg-[#6C63FF] text-white' 
                    : 'text-zinc-600 hover:bg-zinc-100'
                }`}
                data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium text-sm">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Role Badge */}
        <div className="absolute bottom-4 left-4 right-4">
          <div className="px-4 py-3 bg-zinc-50 rounded-lg">
            <p className="text-xs text-zinc-500 uppercase tracking-wider">Account Type</p>
            <p className="font-semibold text-zinc-900 capitalize">{user?.role}</p>
          </div>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="lg:ml-64 pt-16 min-h-screen">
        <div className="p-6 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
};

export default DashboardLayout;

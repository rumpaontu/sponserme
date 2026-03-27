import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { 
  Users, 
  Megaphone, 
  DollarSign, 
  TrendingUp,
  Clock,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';

const AdminDashboard = () => {
  const { user, token, API } = useAuth();
  const [stats, setStats] = useState(null);
  const [finance, setFinance] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [statsRes, financeRes] = await Promise.all([
        fetch(`${API}/admin/stats`, { headers }),
        fetch(`${API}/admin/finance`, { headers })
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (financeRes.ok) setFinance(await financeRes.json());
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    } finally {
      setLoading(false);
    }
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

  const statCards = [
    { label: 'Total Users', value: stats?.total_users || 0, icon: Users, color: 'text-[#6C63FF]', bg: 'bg-[#6C63FF]/10' },
    { label: 'Influencers', value: stats?.total_influencers || 0, icon: Users, color: 'text-[#10B981]', bg: 'bg-[#10B981]/10' },
    { label: 'Brands', value: stats?.total_brands || 0, icon: Users, color: 'text-[#00D2FF]', bg: 'bg-[#00D2FF]/10' },
    { label: 'Active Campaigns', value: stats?.active_campaigns || 0, icon: Megaphone, color: 'text-[#F59E0B]', bg: 'bg-[#F59E0B]/10' }
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8" data-testid="admin-dashboard">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Admin Dashboard
          </h1>
          <p className="text-zinc-500 mt-1">Welcome back, {user?.name}. Here's your platform overview.</p>
        </div>

        {/* Quick Actions */}
        <div className="grid md:grid-cols-3 gap-4">
          <Link to="/admin/verification">
            <Card className="border-zinc-200 hover:border-[#6C63FF] transition-colors cursor-pointer">
              <CardContent className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-yellow-100 flex items-center justify-center">
                    <Clock className="w-6 h-6 text-yellow-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-zinc-900">Pending Verifications</p>
                    <p className="text-2xl font-bold text-[#6C63FF]">{stats?.pending_verifications || 0}</p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-zinc-400" />
              </CardContent>
            </Card>
          </Link>

          <Link to="/admin/finance">
            <Card className="border-zinc-200 hover:border-[#6C63FF] transition-colors cursor-pointer">
              <CardContent className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center">
                    <TrendingUp className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-zinc-900">Platform Revenue</p>
                    <p className="text-2xl font-bold text-[#10B981]">${finance?.total_revenue?.toFixed(2) || '0.00'}</p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-zinc-400" />
              </CardContent>
            </Card>
          </Link>

          <Link to="/admin/payouts">
            <Card className="border-zinc-200 hover:border-[#6C63FF] transition-colors cursor-pointer">
              <CardContent className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center">
                    <DollarSign className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-zinc-900">Pending Payouts</p>
                    <p className="text-2xl font-bold text-[#00D2FF]">${finance?.pending_payouts?.toFixed(2) || '0.00'}</p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-zinc-400" />
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat, i) => (
            <Card key={i} className="border-zinc-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-zinc-500">{stat.label}</p>
                    <p className="text-2xl font-bold text-zinc-900 mt-1">{stat.value}</p>
                  </div>
                  <div className={`w-12 h-12 rounded-xl ${stat.bg} flex items-center justify-center`}>
                    <stat.icon className={`w-6 h-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Finance Overview */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle>Financial Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-4 gap-6">
              <div className="p-4 bg-zinc-50 rounded-xl">
                <p className="text-sm text-zinc-500">Total Revenue</p>
                <p className="text-2xl font-bold text-zinc-900">${finance?.total_revenue?.toFixed(2) || '0.00'}</p>
              </div>
              <div className="p-4 bg-zinc-50 rounded-xl">
                <p className="text-sm text-zinc-500">Platform Profit</p>
                <p className="text-2xl font-bold text-[#10B981]">${finance?.platform_profit?.toFixed(2) || '0.00'}</p>
              </div>
              <div className="p-4 bg-zinc-50 rounded-xl">
                <p className="text-sm text-zinc-500">Paid to Influencers</p>
                <p className="text-2xl font-bold text-zinc-900">${finance?.total_paid_to_influencers?.toFixed(2) || '0.00'}</p>
              </div>
              <div className="p-4 bg-zinc-50 rounded-xl">
                <p className="text-sm text-zinc-500">Service Fee</p>
                <p className="text-2xl font-bold text-[#6C63FF]">{finance?.service_fee_percentage || 15}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminDashboard;

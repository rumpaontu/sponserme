import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { 
  Megaphone, 
  Users, 
  DollarSign, 
  TrendingUp,
  PlusCircle,
  ArrowRight,
  BarChart3
} from 'lucide-react';

const BrandDashboard = () => {
  const { user, token, API } = useAuth();
  const [campaigns, setCampaigns] = useState([]);
  const [stats, setStats] = useState({
    totalCampaigns: 0,
    activeCampaigns: 0,
    totalSubmissions: 0,
    totalSpent: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const res = await fetch(`${API}/brand/campaigns`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCampaigns(data);
        
        const active = data.filter(c => c.status === 'active').length;
        const totalSpent = data.reduce((sum, c) => sum + (c.total_budget - c.remaining_budget), 0);
        const totalSubs = data.reduce((sum, c) => sum + (c.slots_filled || 0), 0);
        
        setStats({
          totalCampaigns: data.length,
          activeCampaigns: active,
          totalSubmissions: totalSubs,
          totalSpent
        });
      }
    } catch (err) {
      console.error('Failed to fetch campaigns:', err);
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
    { 
      label: 'Total Campaigns', 
      value: stats.totalCampaigns, 
      icon: Megaphone,
      color: 'text-[#6C63FF]',
      bg: 'bg-[#6C63FF]/10'
    },
    { 
      label: 'Active Campaigns', 
      value: stats.activeCampaigns, 
      icon: TrendingUp,
      color: 'text-[#10B981]',
      bg: 'bg-[#10B981]/10'
    },
    { 
      label: 'Total Submissions', 
      value: stats.totalSubmissions, 
      icon: Users,
      color: 'text-[#00D2FF]',
      bg: 'bg-[#00D2FF]/10'
    },
    { 
      label: 'Total Spent', 
      value: `$${stats.totalSpent.toFixed(2)}`, 
      icon: DollarSign,
      color: 'text-[#F59E0B]',
      bg: 'bg-[#F59E0B]/10'
    }
  ];

  return (
    <DashboardLayout>
      <div className="space-y-8" data-testid="brand-dashboard">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Welcome, {user?.name?.split(' ')[0]}!
            </h1>
            <p className="text-zinc-500 mt-1">Manage your influencer marketing campaigns.</p>
          </div>
          <Link to="/brand/campaigns/new">
            <Button className="bg-[#6C63FF] hover:bg-[#5952D4]" data-testid="create-campaign-btn">
              <PlusCircle className="w-4 h-4 mr-2" />
              Create Campaign
            </Button>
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

        {/* Recent Campaigns */}
        <Card className="border-zinc-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg font-semibold">Recent Campaigns</CardTitle>
            <Link to="/brand/campaigns">
              <Button variant="ghost" size="sm">View All</Button>
            </Link>
          </CardHeader>
          <CardContent>
            {campaigns.length === 0 ? (
              <div className="text-center py-12">
                <BarChart3 className="w-16 h-16 text-zinc-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-zinc-900">No campaigns yet</h3>
                <p className="text-zinc-500 mt-1 mb-4">Create your first campaign to start reaching influencers</p>
                <Link to="/brand/campaigns/new">
                  <Button className="bg-[#6C63FF] hover:bg-[#5952D4]">
                    <PlusCircle className="w-4 h-4 mr-2" />
                    Create Campaign
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {campaigns.slice(0, 5).map((campaign) => (
                  <div key={campaign.campaign_id} className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                    <div>
                      <h4 className="font-semibold text-zinc-900">{campaign.title}</h4>
                      <p className="text-sm text-zinc-500">
                        {campaign.slots_filled}/{campaign.slots_available} slots filled • 
                        ${campaign.remaining_budget.toFixed(2)} remaining
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={
                        campaign.status === 'active' ? 'bg-green-100 text-green-800' :
                        campaign.status === 'completed' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      }>
                        {campaign.status}
                      </Badge>
                      <Link to={`/brand/campaigns`}>
                        <Button variant="ghost" size="sm">
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default BrandDashboard;

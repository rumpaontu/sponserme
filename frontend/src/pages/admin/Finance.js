import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { 
  DollarSign, 
  TrendingUp, 
  Percent,
  Wallet,
  Save
} from 'lucide-react';

const AdminFinance = () => {
  const { token, API } = useAuth();
  const [finance, setFinance] = useState(null);
  const [serviceFee, setServiceFee] = useState(15);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchFinance();
  }, []);

  const fetchFinance = async () => {
    try {
      const res = await fetch(`${API}/admin/finance`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFinance(data);
        setServiceFee(data.service_fee_percentage || 15);
      }
    } catch (err) {
      console.error('Failed to fetch finance:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFee = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/admin/settings/service-fee`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ service_fee_percentage: serviceFee })
      });

      if (res.ok) {
        toast.success('Service fee updated successfully!');
        fetchFinance();
      }
    } catch (err) {
      toast.error('Failed to update service fee');
    } finally {
      setSaving(false);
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
      label: 'Total Revenue', 
      value: `$${finance?.total_revenue?.toFixed(2) || '0.00'}`, 
      icon: DollarSign,
      color: 'text-[#6C63FF]',
      bg: 'bg-[#6C63FF]/10'
    },
    { 
      label: 'Platform Profit', 
      value: `$${finance?.platform_profit?.toFixed(2) || '0.00'}`, 
      icon: TrendingUp,
      color: 'text-[#10B981]',
      bg: 'bg-[#10B981]/10'
    },
    { 
      label: 'Paid to Influencers', 
      value: `$${finance?.total_paid_to_influencers?.toFixed(2) || '0.00'}`, 
      icon: Wallet,
      color: 'text-[#00D2FF]',
      bg: 'bg-[#00D2FF]/10'
    },
    { 
      label: 'Pending Payouts', 
      value: `$${finance?.pending_payouts?.toFixed(2) || '0.00'}`, 
      icon: DollarSign,
      color: 'text-[#F59E0B]',
      bg: 'bg-[#F59E0B]/10'
    }
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="admin-finance">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Finance Dashboard
          </h1>
          <p className="text-zinc-500 mt-1">Monitor revenue and manage platform fees.</p>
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

        {/* Service Fee Control */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Percent className="w-5 h-5 text-[#6C63FF]" />
              Global Service Fee Control
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <p className="text-zinc-600">Platform service fee on every transaction</p>
                  <span className="text-3xl font-bold text-[#6C63FF]">{serviceFee}%</span>
                </div>
                <Slider
                  value={[serviceFee]}
                  onValueChange={(value) => setServiceFee(value[0])}
                  max={50}
                  min={5}
                  step={1}
                  className="w-full"
                  data-testid="service-fee-slider"
                />
                <div className="flex justify-between text-xs text-zinc-400 mt-2">
                  <span>5%</span>
                  <span>25%</span>
                  <span>50%</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                <div>
                  <p className="font-medium text-zinc-900">Current Fee: {serviceFee}%</p>
                  <p className="text-sm text-zinc-500">
                    For every $100 earned, platform takes ${serviceFee.toFixed(2)}
                  </p>
                </div>
                <Button 
                  onClick={handleSaveFee}
                  disabled={saving || serviceFee === finance?.service_fee_percentage}
                  className="bg-[#6C63FF] hover:bg-[#5952D4]"
                  data-testid="save-fee-btn"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Revenue Breakdown */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle>Revenue Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#6C63FF]/10 flex items-center justify-center">
                    <DollarSign className="w-5 h-5 text-[#6C63FF]" />
                  </div>
                  <div>
                    <p className="font-medium text-zinc-900">Gross Revenue</p>
                    <p className="text-sm text-zinc-500">Total transaction volume</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-zinc-900">
                  ${finance?.total_revenue?.toFixed(2) || '0.00'}
                </span>
              </div>

              <div className="flex items-center justify-between p-4 bg-green-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-zinc-900">Platform Earnings</p>
                    <p className="text-sm text-zinc-500">Your cut ({finance?.service_fee_percentage || 15}%)</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-green-600">
                  ${finance?.platform_profit?.toFixed(2) || '0.00'}
                </span>
              </div>

              <div className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#00D2FF]/10 flex items-center justify-center">
                    <Wallet className="w-5 h-5 text-[#00D2FF]" />
                  </div>
                  <div>
                    <p className="font-medium text-zinc-900">Influencer Payouts</p>
                    <p className="text-sm text-zinc-500">Total paid to creators</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-zinc-900">
                  ${finance?.total_paid_to_influencers?.toFixed(2) || '0.00'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default AdminFinance;

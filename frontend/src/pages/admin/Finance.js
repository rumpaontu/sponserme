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
  Save,
  Users,
  Building2
} from 'lucide-react';

const AdminFinance = () => {
  const { token, API } = useAuth();
  const [finance, setFinance] = useState(null);
  const [influencerFee, setInfluencerFee] = useState(10);
  const [brandFee, setBrandFee] = useState(5);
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
        setInfluencerFee(data.influencer_fee_percentage || 10);
        setBrandFee(data.brand_fee_percentage || 5);
      }
    } catch (err) {
      console.error('Failed to fetch finance:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFees = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/admin/settings/fees`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ 
          influencer_fee_percentage: influencerFee,
          brand_fee_percentage: brandFee
        })
      });

      if (res.ok) {
        toast.success('Platform fees updated successfully!');
        fetchFinance();
      }
    } catch (err) {
      toast.error('Failed to update fees');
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

  const hasChanges = influencerFee !== finance?.influencer_fee_percentage || brandFee !== finance?.brand_fee_percentage;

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

        {/* Dual Fee Control Section */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Influencer Fee */}
          <Card className="border-zinc-200 border-l-4 border-l-[#00D2FF]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#00D2FF]" />
                Influencer Commission
              </CardTitle>
              <p className="text-sm text-zinc-500">Fee deducted from influencer earnings</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-zinc-600">Deduction Rate</p>
                    <span className="text-3xl font-bold text-[#00D2FF]">{influencerFee}%</span>
                  </div>
                  <Slider
                    value={[influencerFee]}
                    onValueChange={(value) => setInfluencerFee(value[0])}
                    max={30}
                    min={0}
                    step={1}
                    className="w-full"
                    data-testid="influencer-fee-slider"
                  />
                  <div className="flex justify-between text-xs text-zinc-400 mt-2">
                    <span>0%</span>
                    <span>15%</span>
                    <span>30%</span>
                  </div>
                </div>

                <div className="p-4 bg-[#00D2FF]/10 rounded-xl">
                  <p className="text-sm text-zinc-700">
                    <strong>Example:</strong> If an influencer earns $100, they receive <strong>${(100 * (1 - influencerFee/100)).toFixed(2)}</strong> and platform keeps <strong>${(100 * influencerFee/100).toFixed(2)}</strong>
                  </p>
                </div>

                <div className="flex items-center justify-between py-3 border-t border-zinc-100">
                  <span className="text-zinc-600">Fees Collected</span>
                  <span className="text-lg font-bold text-[#00D2FF]">
                    ${finance?.influencer_fees_collected?.toFixed(2) || '0.00'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Brand Fee */}
          <Card className="border-zinc-200 border-l-4 border-l-[#6C63FF]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#6C63FF]" />
                Brand Service Fee
              </CardTitle>
              <p className="text-sm text-zinc-500">Fee charged on top of brand budget</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-zinc-600">Service Charge</p>
                    <span className="text-3xl font-bold text-[#6C63FF]">{brandFee}%</span>
                  </div>
                  <Slider
                    value={[brandFee]}
                    onValueChange={(value) => setBrandFee(value[0])}
                    max={25}
                    min={0}
                    step={1}
                    className="w-full"
                    data-testid="brand-fee-slider"
                  />
                  <div className="flex justify-between text-xs text-zinc-400 mt-2">
                    <span>0%</span>
                    <span>12.5%</span>
                    <span>25%</span>
                  </div>
                </div>

                <div className="p-4 bg-[#6C63FF]/10 rounded-xl">
                  <p className="text-sm text-zinc-700">
                    <strong>Example:</strong> For a $1000 campaign budget, brand pays <strong>${(1000 * (1 + brandFee/100)).toFixed(2)}</strong> total (including <strong>${(1000 * brandFee/100).toFixed(2)}</strong> service fee)
                  </p>
                </div>

                <div className="flex items-center justify-between py-3 border-t border-zinc-100">
                  <span className="text-zinc-600">Fees Collected</span>
                  <span className="text-lg font-bold text-[#6C63FF]">
                    ${finance?.brand_fees_collected?.toFixed(2) || '0.00'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Save Button */}
        <Card className="border-zinc-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-zinc-900">Combined Platform Revenue</h3>
                <p className="text-sm text-zinc-500">
                  Influencer Fee ({influencerFee}%) + Brand Fee ({brandFee}%) = <strong>{influencerFee + brandFee}%</strong> total platform margin
                </p>
              </div>
              <Button 
                onClick={handleSaveFees}
                disabled={saving || !hasChanges}
                className="bg-[#6C63FF] hover:bg-[#5952D4]"
                data-testid="save-fees-btn"
              >
                <Save className="w-4 h-4 mr-2" />
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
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
                    <p className="font-medium text-zinc-900">Total Brand Budgets</p>
                    <p className="text-sm text-zinc-500">Campaign investments</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-zinc-900">
                  ${finance?.total_brand_budget?.toFixed(2) || '0.00'}
                </span>
              </div>

              <div className="flex items-center justify-between p-4 bg-[#6C63FF]/5 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#6C63FF]/10 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-[#6C63FF]" />
                  </div>
                  <div>
                    <p className="font-medium text-zinc-900">Brand Fees Collected</p>
                    <p className="text-sm text-zinc-500">Service charge ({finance?.brand_fee_percentage || brandFee}%)</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-[#6C63FF]">
                  ${finance?.brand_fees_collected?.toFixed(2) || '0.00'}
                </span>
              </div>

              <div className="flex items-center justify-between p-4 bg-[#00D2FF]/5 rounded-xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#00D2FF]/10 flex items-center justify-center">
                    <Users className="w-5 h-5 text-[#00D2FF]" />
                  </div>
                  <div>
                    <p className="font-medium text-zinc-900">Influencer Fees Collected</p>
                    <p className="text-sm text-zinc-500">Earnings deduction ({finance?.influencer_fee_percentage || influencerFee}%)</p>
                  </div>
                </div>
                <span className="text-xl font-bold text-[#00D2FF]">
                  ${finance?.influencer_fees_collected?.toFixed(2) || '0.00'}
                </span>
              </div>

              <div className="flex items-center justify-between p-4 bg-green-50 rounded-xl border-2 border-green-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium text-zinc-900">Total Platform Profit</p>
                    <p className="text-sm text-zinc-500">Combined fees earned</p>
                  </div>
                </div>
                <span className="text-2xl font-bold text-green-600">
                  ${finance?.platform_profit?.toFixed(2) || '0.00'}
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

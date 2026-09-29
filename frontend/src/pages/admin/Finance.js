import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { getUploadUrl } from '@/utils/uploadUrl';
import { 
  Banknote, 
  TrendingUp, 
  Wallet,
  Save,
  Users,
  Building2,
  Settings,
  CheckCircle2,
  XCircle,
  Clock,
  Smartphone,
  Gift,
  Eye,
  X,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  Star
} from 'lucide-react';

const AdminFinance = () => {
  const { token, API } = useAuth();
  const [finance, setFinance] = useState(null);
  const [influencerFee, setInfluencerFee] = useState(10);
  const [brandFee, setBrandFee] = useState(10);
  const [brandReferral, setBrandReferral] = useState(2);
  const [influencerReferral, setInfluencerReferral] = useState(1);
  const [featuredFee, setFeaturedFee] = useState(500);
  const [paymentInfo, setPaymentInfo] = useState({
    bkash_number: '',
    nagad_number: '',
    rocket_number: ''
  });
  const [deposits, setDeposits] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);
  const [processing, setProcessing] = useState(null);
  const [enlargedImage, setEnlargedImage] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [financeRes, depositsRes, txnRes] = await Promise.all([
        fetch(`${API}/admin/finance`, { headers }),
        fetch(`${API}/admin/deposits`, { headers }),
        fetch(`${API}/admin/transactions`, { headers })
      ]);

      if (financeRes.ok) {
        const data = await financeRes.json();
        setFinance(data);
        setInfluencerFee(data.influencer_fee_percentage || 10);
        setBrandFee(data.brand_fee_percentage || 10);
        setBrandReferral(data.brand_referral_percentage ?? 2);
        setInfluencerReferral(data.influencer_referral_percentage ?? 1);
        setFeaturedFee(data.featured_campaign_fee ?? 500);
        setPaymentInfo({
          bkash_number: data.bkash_number || '',
          nagad_number: data.nagad_number || '',
          rocket_number: data.rocket_number || ''
        });
      }
      if (depositsRes.ok) setDeposits(await depositsRes.json());
      if (txnRes.ok) setTransactions(await txnRes.json());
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
          brand_fee_percentage: brandFee,
          brand_referral_percentage: brandReferral,
          influencer_referral_percentage: influencerReferral,
          featured_campaign_fee: featuredFee
        })
      });

      if (res.ok) {
        toast.success('Platform fees updated!');
        fetchData();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.detail || 'Failed to update fees');
      }
    } catch (err) {
      toast.error('Failed to update fees: network error');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePaymentInfo = async () => {
    setSavingPayment(true);
    try {
      const res = await fetch(`${API}/admin/settings/payment-info`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(paymentInfo)
      });

      if (res.ok) {
        toast.success('Payment numbers updated!');
        fetchData();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.detail || 'Failed to update payment info');
      }
    } catch (err) {
      toast.error('Failed to update payment info: network error');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleProcessDeposit = async (depositId, action) => {
    setProcessing(depositId);
    try {
      const res = await fetch(`${API}/admin/deposits/${depositId}/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action })
      });

      if (res.ok) {
        toast.success(action === 'approved' ? 'Deposit approved!' : 'Deposit rejected');
        fetchData();
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.detail || 'Failed to process deposit');
      }
    } catch (err) {
      toast.error('Failed to process deposit: network error');
    } finally {
      setProcessing(null);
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

  const pendingDeposits = deposits.filter(d => d.status === 'pending');
  const hasChanges = influencerFee !== finance?.influencer_fee_percentage || brandFee !== finance?.brand_fee_percentage || brandReferral !== finance?.brand_referral_percentage || influencerReferral !== finance?.influencer_referral_percentage || featuredFee !== finance?.featured_campaign_fee;

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="admin-finance">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Finance Dashboard
          </h1>
          <p className="text-zinc-500 mt-1">Manage revenue, fees, and deposits.</p>
        </div>

        {/* Admin Balance */}
        <Card className="border-2 border-[#10B981] bg-gradient-to-r from-[#10B981]/10 to-transparent">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-zinc-600">Admin Profit Balance</p>
                <p className="text-4xl font-bold text-[#10B981]">৳{finance?.admin_balance?.toFixed(2) || '0.00'}</p>
              </div>
              <div className="flex gap-6">
                <div className="text-right">
                  <p className="text-xs text-zinc-500">From Brands</p>
                  <p className="text-lg font-bold text-[#6C63FF]">৳{finance?.total_from_brands?.toFixed(2) || '0.00'}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-500">From Influencers</p>
                  <p className="text-lg font-bold text-[#00D2FF]">৳{finance?.total_from_influencers?.toFixed(2) || '0.00'}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <Card className="border-zinc-200">
            <CardContent className="p-6">
              <p className="text-sm text-zinc-500">Total Fees Collected</p>
              <p className="text-2xl font-bold text-[#10B981]" data-testid="total-fees-collected">৳{finance?.total_fees_collected?.toFixed(2) || '0.00'}</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6">
              <p className="text-sm text-zinc-500">Pending Deposits</p>
              <p className="text-2xl font-bold text-yellow-600">৳{finance?.pending_deposits?.toFixed(2) || '0.00'}</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6">
              <p className="text-sm text-zinc-500">Pending Payouts</p>
              <p className="text-2xl font-bold text-orange-600">৳{finance?.pending_payouts?.toFixed(2) || '0.00'}</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6">
              <p className="text-sm text-zinc-500">Total Brand Budgets</p>
              <p className="text-2xl font-bold text-zinc-900">৳{finance?.total_brand_budget?.toFixed(2) || '0.00'}</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6">
              <p className="text-sm text-zinc-500">Net Paid to Influencers</p>
              <p className="text-2xl font-bold text-zinc-900">৳{finance?.total_paid_to_influencers?.toFixed(2) || '0.00'}</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="fees" className="space-y-6">
          <TabsList>
            <TabsTrigger value="fees">Fee Settings</TabsTrigger>
            <TabsTrigger value="deposits">
              Pending Deposits 
              {pendingDeposits.length > 0 && (
                <Badge className="ml-2 bg-yellow-500">{pendingDeposits.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="transactions" data-testid="transactions-tab">
              Transaction Log
              {transactions.length > 0 && (
                <Badge className="ml-2 bg-[#6C63FF]/80">{transactions.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="payment">Payment Numbers</TabsTrigger>
          </TabsList>

          {/* Fee Settings Tab */}
          <TabsContent value="fees" className="space-y-6">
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
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-zinc-600">Deduction Rate</p>
                      <span className="text-3xl font-bold text-[#00D2FF]">{influencerFee}%</span>
                    </div>
                    <Slider
                      value={[influencerFee]}
                      onValueChange={(value) => setInfluencerFee(value[0])}
                      max={30}
                      min={0}
                      step={1}
                      data-testid="influencer-fee-slider"
                    />
                    <div className="p-3 bg-[#00D2FF]/10 rounded-lg text-sm">
                      <strong>Example:</strong> ৳100 earned → Influencer gets ৳{(100 - influencerFee).toFixed(0)}, Admin gets ৳{influencerFee}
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
                  <p className="text-sm text-zinc-500">Fee charged when creating campaigns</p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-zinc-600">Service Charge</p>
                      <span className="text-3xl font-bold text-[#6C63FF]">{brandFee}%</span>
                    </div>
                    <Slider
                      value={[brandFee]}
                      onValueChange={(value) => setBrandFee(value[0])}
                      max={25}
                      min={0}
                      step={1}
                      data-testid="brand-fee-slider"
                    />
                    <div className="p-3 bg-[#6C63FF]/10 rounded-lg text-sm">
                      <strong>Example:</strong> ৳10,000 campaign → Brand pays ৳{(10000 * (1 + brandFee/100)).toFixed(0)} (৳{(10000 * brandFee/100).toFixed(0)} fee)
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Referral Commission Settings */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Brand Referral */}
              <Card className="border-zinc-200 border-l-4 border-l-[#F59E0B]">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Gift className="w-5 h-5 text-[#F59E0B]" />
                    Brand Referral Bonus
                  </CardTitle>
                  <p className="text-sm text-zinc-500">Bonus given to referrer when referred brand creates campaigns</p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-zinc-600">Bonus Rate</p>
                      <span className="text-3xl font-bold text-[#F59E0B]">{brandReferral}%</span>
                    </div>
                    <Slider
                      value={[brandReferral]}
                      onValueChange={(value) => setBrandReferral(value[0])}
                      max={10}
                      min={0}
                      step={0.5}
                      data-testid="brand-referral-slider"
                    />
                    <div className="p-3 bg-[#F59E0B]/10 rounded-lg text-sm">
                      <strong>Example:</strong> ৳10,000 campaign → Referrer gets ৳{(10000 * brandReferral / 100).toFixed(0)} bonus
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Influencer Referral */}
              <Card className="border-zinc-200 border-l-4 border-l-[#10B981]">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Gift className="w-5 h-5 text-[#10B981]" />
                    Influencer Referral Bonus
                  </CardTitle>
                  <p className="text-sm text-zinc-500">Bonus given to referrer when referred influencer earns</p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-zinc-600">Bonus Rate</p>
                      <span className="text-3xl font-bold text-[#10B981]">{influencerReferral}%</span>
                    </div>
                    <Slider
                      value={[influencerReferral]}
                      onValueChange={(value) => setInfluencerReferral(value[0])}
                      max={10}
                      min={0}
                      step={0.5}
                      data-testid="influencer-referral-slider"
                    />
                    <div className="p-3 bg-[#10B981]/10 rounded-lg text-sm">
                      <strong>Example:</strong> ৳100 earned → Referrer gets ৳{(100 * influencerReferral / 100).toFixed(1)} bonus
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Featured Campaign Fee */}
            <Card className="border-zinc-200 border-l-4 border-l-amber-500">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-amber-500" />
                  Featured Campaign Fee
                </CardTitle>
                <p className="text-sm text-zinc-500">Flat fee brands pay to boost/feature a campaign in the feed</p>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3">
                  <span className="text-lg text-zinc-500">৳</span>
                  <Input
                    type="number"
                    value={featuredFee}
                    onChange={(e) => setFeaturedFee(Number(e.target.value))}
                    className="max-w-[180px] text-lg font-bold"
                    min={0}
                    step={50}
                    data-testid="featured-fee-input"
                  />
                  <span className="text-sm text-zinc-400">per 7-day boost</span>
                </div>
              </CardContent>
            </Card>

            <Button 
              onClick={handleSaveFees}
              disabled={saving || !hasChanges}
              className="bg-[#6C63FF] hover:bg-[#5952D4]"
              data-testid="save-fees-btn"
            >
              <Save className="w-4 h-4 mr-2" />
              {saving ? 'Saving...' : 'Save Fee Settings'}
            </Button>
          </TabsContent>

          {/* Pending Deposits Tab */}
          <TabsContent value="deposits">
            <Card className="border-zinc-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-yellow-500" />
                  Pending Deposits ({pendingDeposits.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {pendingDeposits.length === 0 ? (
                  <div className="text-center py-8 text-zinc-500">
                    <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-500" />
                    <p>No pending deposits</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {pendingDeposits.map((d) => {
                      const screenshotSrc = getUploadUrl(d.screenshot_url, API);
                      return (
                      <div key={d.deposit_id} className="p-4 bg-yellow-50 rounded-xl border border-yellow-200">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-lg bg-yellow-100 flex items-center justify-center shrink-0">
                              <Banknote className="w-6 h-6 text-yellow-600" />
                            </div>
                            <div>
                              <p className="font-semibold text-zinc-900">{d.user_name}</p>
                              <div className="flex items-center gap-2 text-sm text-zinc-500">
                                <span>{d.payment_method.toUpperCase()}</span>
                                <span>&bull;</span>
                                <span>TxID: {d.transaction_id}</span>
                              </div>
                              <p className="text-xs text-zinc-400">
                                {new Date(d.requested_at).toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="text-2xl font-bold text-zinc-900">৳{d.amount.toFixed(2)}</span>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700"
                                onClick={() => handleProcessDeposit(d.deposit_id, 'approved')}
                                disabled={processing === d.deposit_id}
                                data-testid={`approve-deposit-${d.deposit_id}`}
                              >
                                <CheckCircle2 className="w-4 h-4 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-red-500 text-red-600 hover:bg-red-50"
                                onClick={() => handleProcessDeposit(d.deposit_id, 'rejected')}
                                disabled={processing === d.deposit_id}
                              >
                                <XCircle className="w-4 h-4 mr-1" />
                                Reject
                              </Button>
                            </div>
                          </div>
                        </div>
                        {/* Payment Screenshot */}
                        {screenshotSrc && (
                          <div className="mt-3 ml-16">
                            <p className="text-xs font-semibold text-zinc-400 uppercase mb-1">Payment Screenshot</p>
                            <div className="relative group inline-block">
                              <img
                                src={screenshotSrc}
                                alt="Payment proof"
                                className="max-h-32 rounded-lg border border-zinc-200 cursor-pointer hover:border-[#6C63FF] transition-colors"
                                onClick={() => setEnlargedImage(screenshotSrc)}
                                data-testid={`deposit-screenshot-${d.deposit_id}`}
                              />
                              <button
                                onClick={() => setEnlargedImage(screenshotSrc)}
                                className="absolute top-1 right-1 bg-black/50 text-white p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Transaction Log Tab */}
          <TabsContent value="transactions" data-testid="transactions-content">
            <Card className="border-zinc-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#6C63FF]" />
                  Transaction Audit Log ({transactions.length})
                </CardTitle>
                <p className="text-sm text-zinc-500">Complete record of all platform fee collections</p>
              </CardHeader>
              <CardContent>
                {transactions.length === 0 ? (
                  <div className="text-center py-8 text-zinc-500">
                    <FileText className="w-12 h-12 mx-auto mb-3 text-zinc-300" />
                    <p>No transactions recorded yet</p>
                    <p className="text-xs mt-1">Transactions appear when campaigns are created or submissions are approved</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {transactions.map((txn) => {
                      const txnColor = txn.type === 'campaign_creation_fee' 
                        ? '#6C63FF' 
                        : txn.type === 'featured_campaign_fee' 
                          ? '#F59E0B'
                          : '#00D2FF';
                      const txnLabel = txn.type === 'campaign_creation_fee' 
                        ? 'Brand Campaign Fee' 
                        : txn.type === 'featured_campaign_fee'
                          ? 'Featured Campaign Fee'
                          : 'Influencer Task Fee';
                      return (
                      <div key={txn.transaction_id} className={`p-4 rounded-xl border`} style={{
                        backgroundColor: `${txnColor}08`,
                        borderColor: `${txnColor}30`
                      }} data-testid={`txn-${txn.transaction_id}`}>
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{backgroundColor: `${txnColor}15`}}>
                              {txn.type === 'campaign_creation_fee' ? (
                                <Building2 className="w-5 h-5" style={{color: txnColor}} />
                              ) : txn.type === 'featured_campaign_fee' ? (
                                <Star className="w-5 h-5" style={{color: txnColor}} />
                              ) : (
                                <Users className="w-5 h-5" style={{color: txnColor}} />
                              )}
                            </div>
                            <div>
                              <p className="font-semibold text-zinc-900 text-sm">{txnLabel}</p>
                              <p className="text-xs text-zinc-500 mt-0.5">
                                Campaign: {txn.campaign_title || 'N/A'}
                              </p>
                              {txn.type === 'submission_approval' && (
                                <div className="flex gap-3 mt-1 text-xs text-zinc-400">
                                  <span>Gross: ৳{txn.gross_amount?.toFixed(2)}</span>
                                  <span>Fee: {txn.influencer_fee_percentage}%</span>
                                  <span>Influencer got: ৳{txn.influencer_received?.toFixed(2)}</span>
                                  <span>Approved by: {txn.approved_by}</span>
                                </div>
                              )}
                              {txn.type === 'campaign_creation_fee' && (
                                <div className="flex gap-3 mt-1 text-xs text-zinc-400">
                                  <span>Budget: ৳{txn.campaign_budget?.toFixed(2)}</span>
                                  <span>Fee: {txn.brand_fee_percentage}%</span>
                                  <span>Total charged: ৳{txn.total_charged?.toFixed(2)}</span>
                                </div>
                              )}
                              {txn.type === 'featured_campaign_fee' && (
                                <div className="flex gap-3 mt-1 text-xs text-zinc-400">
                                  <span>Boost: {txn.featured_days} days</span>
                                </div>
                              )}
                              <p className="text-xs text-zinc-400 mt-1">
                                {new Date(txn.created_at).toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-[#10B981]">
                              +৳{txn.admin_fee?.toFixed(2)}
                            </p>
                            <p className="text-xs text-zinc-400">platform fee</p>
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Payment Numbers Tab */}
          <TabsContent value="payment">
            <Card className="border-zinc-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-[#6C63FF]" />
                  Payment Receive Numbers
                </CardTitle>
                <p className="text-sm text-zinc-500">Brands will send deposits to these numbers</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <Label className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded bg-pink-600 text-white text-xs flex items-center justify-center font-bold">b</span>
                      bKash Number
                    </Label>
                    <Input
                      value={paymentInfo.bkash_number}
                      onChange={(e) => setPaymentInfo({ ...paymentInfo, bkash_number: e.target.value })}
                      placeholder="01XXXXXXXXX"
                      className="mt-1"
                      data-testid="bkash-number-input"
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded bg-orange-600 text-white text-xs flex items-center justify-center font-bold">N</span>
                      Nagad Number
                    </Label>
                    <Input
                      value={paymentInfo.nagad_number}
                      onChange={(e) => setPaymentInfo({ ...paymentInfo, nagad_number: e.target.value })}
                      placeholder="01XXXXXXXXX"
                      className="mt-1"
                      data-testid="nagad-number-input"
                    />
                  </div>
                  <div>
                    <Label className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded bg-purple-600 text-white text-xs flex items-center justify-center font-bold">R</span>
                      Rocket Number
                    </Label>
                    <Input
                      value={paymentInfo.rocket_number}
                      onChange={(e) => setPaymentInfo({ ...paymentInfo, rocket_number: e.target.value })}
                      placeholder="01XXXXXXXXX"
                      className="mt-1"
                      data-testid="rocket-number-input"
                    />
                  </div>
                </div>

                <Button 
                  onClick={handleSavePaymentInfo}
                  disabled={savingPayment}
                  className="bg-[#6C63FF] hover:bg-[#5952D4]"
                  data-testid="save-payment-btn"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {savingPayment ? 'Saving...' : 'Save Payment Numbers'}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Image Enlarge Overlay */}
        {enlargedImage && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setEnlargedImage(null)} data-testid="image-overlay">
            <button onClick={() => setEnlargedImage(null)} className="absolute top-4 right-4 text-white bg-white/20 rounded-full p-2 hover:bg-white/30">
              <X className="w-6 h-6" />
            </button>
            <img src={enlargedImage} alt="Enlarged" className="max-w-full max-h-[90vh] object-contain rounded-lg" onClick={(e) => e.stopPropagation()} />
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminFinance;

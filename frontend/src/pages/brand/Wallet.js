import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { 
  Wallet, 
  ArrowUpCircle, 
  Clock, 
  CheckCircle2,
  XCircle,
  Smartphone,
  Copy,
  Loader2,
  Lock,
  TrendingUp,
  Gift,
  Share2,
  Users
} from 'lucide-react';

const BrandWallet = () => {
  const { token, API, user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [deposits, setDeposits] = useState([]);
  const [referralStats, setReferralStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [depositing, setDepositing] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [depositData, setDepositData] = useState({
    amount: '',
    payment_method: 'bkash',
    transaction_id: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [walletRes, depositsRes, referralRes] = await Promise.all([
        fetch(`${API}/brand/wallet`, { headers }),
        fetch(`${API}/brand/deposits`, { headers }),
        fetch(`${API}/referral/stats`, { headers })
      ]);

      if (walletRes.ok) setWallet(await walletRes.json());
      if (depositsRes.ok) setDeposits(await depositsRes.json());
      if (referralRes.ok) setReferralStats(await referralRes.json());
    } catch (err) {
      console.error('Failed to fetch wallet:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeposit = async () => {
    if (!depositData.amount || !depositData.transaction_id) {
      toast.error('Please fill all fields');
      return;
    }

    setDepositing(true);
    try {
      const res = await fetch(`${API}/brand/deposit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          amount: parseFloat(depositData.amount),
          payment_method: depositData.payment_method,
          transaction_id: depositData.transaction_id
        })
      });

      if (res.ok) {
        toast.success('Deposit request submitted! Admin will verify and approve.');
        setDialogOpen(false);
        setDepositData({ amount: '', payment_method: 'bkash', transaction_id: '' });
        fetchData();
      } else {
        const error = await res.json();
        throw new Error(error.detail || 'Deposit failed');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDepositing(false);
    }
  };

  const copyNumber = (number) => {
    navigator.clipboard.writeText(number);
    toast.success('Number copied!');
  };

  const getPaymentNumber = () => {
    if (!wallet?.payment_info) return '';
    switch (depositData.payment_method) {
      case 'bkash': return wallet.payment_info.bkash_number;
      case 'nagad': return wallet.payment_info.nagad_number;
      case 'rocket': return wallet.payment_info.rocket_number;
      default: return '';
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

  const stats = [
    { 
      label: 'Available Balance', 
      value: `৳${wallet?.balance?.toFixed(2) || '0.00'}`, 
      icon: Wallet,
      color: 'text-[#10B981]',
      bg: 'bg-[#10B981]/10'
    },
    { 
      label: 'Total Deposited', 
      value: `৳${wallet?.total_deposited?.toFixed(2) || '0.00'}`, 
      icon: ArrowUpCircle,
      color: 'text-[#6C63FF]',
      bg: 'bg-[#6C63FF]/10'
    },
    { 
      label: 'Locked in Campaigns', 
      value: `৳${wallet?.locked_in_campaigns?.toFixed(2) || '0.00'}`, 
      icon: Lock,
      color: 'text-[#F59E0B]',
      bg: 'bg-[#F59E0B]/10'
    },
    { 
      label: 'Total Spent', 
      value: `৳${wallet?.total_spent?.toFixed(2) || '0.00'}`, 
      icon: TrendingUp,
      color: 'text-[#00D2FF]',
      bg: 'bg-[#00D2FF]/10'
    }
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6" data-testid="brand-wallet">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Brand Wallet
            </h1>
            <p className="text-zinc-500 mt-1">Manage your campaign budget and deposits.</p>
          </div>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button 
                className="bg-[#6C63FF] hover:bg-[#5952D4]"
                data-testid="deposit-btn"
              >
                <ArrowUpCircle className="w-4 h-4 mr-2" />
                Deposit Funds
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Deposit Funds</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                {/* Payment Method Selection */}
                <div>
                  <Label>Payment Method</Label>
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {['bkash', 'nagad', 'rocket'].map(method => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setDepositData({ ...depositData, payment_method: method })}
                        className={`p-3 rounded-xl border-2 text-center font-medium capitalize transition-all ${
                          depositData.payment_method === method
                            ? 'border-[#6C63FF] bg-[#6C63FF]/5 text-[#6C63FF]'
                            : 'border-zinc-200 hover:border-zinc-300'
                        }`}
                        data-testid={`method-${method}`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Payment Number */}
                <div className="p-4 bg-[#6C63FF]/5 rounded-xl">
                  <p className="text-sm text-zinc-600 mb-2">Send money to this {depositData.payment_method.toUpperCase()} number:</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-bold text-[#6C63FF]">{getPaymentNumber()}</span>
                    <Button 
                      variant="ghost" 
                      size="sm"
                      onClick={() => copyNumber(getPaymentNumber())}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div>
                  <Label>Amount (৳)</Label>
                  <Input
                    type="number"
                    placeholder="10000"
                    value={depositData.amount}
                    onChange={(e) => setDepositData({ ...depositData, amount: e.target.value })}
                    className="mt-1"
                    data-testid="deposit-amount-input"
                  />
                  {depositData.amount && wallet?.payment_info?.brand_fee_percentage && (
                    <p className="text-xs text-zinc-500 mt-1">
                      Campaign value: ৳{(parseFloat(depositData.amount) / (1 + wallet.payment_info.brand_fee_percentage/100)).toFixed(2)} 
                      (after {wallet.payment_info.brand_fee_percentage}% platform fee)
                    </p>
                  )}
                </div>

                <div>
                  <Label>Transaction ID / Reference</Label>
                  <Input
                    placeholder="Enter your payment transaction ID"
                    value={depositData.transaction_id}
                    onChange={(e) => setDepositData({ ...depositData, transaction_id: e.target.value })}
                    className="mt-1"
                    data-testid="transaction-id-input"
                  />
                  <p className="text-xs text-zinc-400 mt-1">
                    This helps admin verify your payment
                  </p>
                </div>

                <Button 
                  onClick={handleDeposit}
                  disabled={depositing}
                  className="w-full bg-[#6C63FF] hover:bg-[#5952D4]"
                  data-testid="confirm-deposit-btn"
                >
                  {depositing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    'Submit Deposit Request'
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Campaign Fee Notice */}
        {wallet?.payment_info?.brand_fee_percentage > 0 && (
          <Card className="border-[#6C63FF]/30 bg-[#6C63FF]/5">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#6C63FF]/20 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-[#6C63FF]" />
              </div>
              <div>
                <p className="font-medium text-zinc-900">Platform Fee: {wallet.payment_info.brand_fee_percentage}%</p>
                <p className="text-sm text-zinc-600">
                  For a ৳10,000 campaign, you need ৳{(10000 * (1 + wallet.payment_info.brand_fee_percentage/100)).toFixed(0)} balance ({wallet.payment_info.brand_fee_percentage}% fee = ৳{(10000 * wallet.payment_info.brand_fee_percentage/100).toFixed(0)})
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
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

        {/* Referral Section */}
        {referralStats && (
          <Card className="border-zinc-200" data-testid="brand-referral-section">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#6C63FF]" />
                Referral Program
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-[#6C63FF]/5 rounded-xl">
                <p className="text-sm text-zinc-600 mb-2">Your Referral Code</p>
                <div className="flex items-center gap-3">
                  <code className="text-xl font-bold text-[#6C63FF] tracking-wider" data-testid="brand-referral-code">
                    {referralStats.referral_code}
                  </code>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(referralStats.referral_code);
                      toast.success('Referral code copied!');
                    }}
                    data-testid="brand-copy-referral"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const url = `${window.location.origin}/register?ref=${referralStats.referral_code}`;
                      navigator.clipboard.writeText(url);
                      toast.success('Referral link copied!');
                    }}
                    data-testid="brand-share-referral"
                  >
                    <Share2 className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-zinc-400 mt-2">
                  Refer brands (2% bonus) or influencers (1% bonus) from their earnings!
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 bg-zinc-50 rounded-lg">
                  <p className="text-2xl font-bold text-zinc-900">{referralStats.total_referrals}</p>
                  <p className="text-xs text-zinc-500">Total Referrals</p>
                </div>
                <div className="text-center p-3 bg-zinc-50 rounded-lg">
                  <p className="text-2xl font-bold text-[#10B981]">৳{referralStats.total_bonus_earned.toFixed(2)}</p>
                  <p className="text-xs text-zinc-500">Total Bonus</p>
                </div>
                <div className="text-center p-3 bg-zinc-50 rounded-lg">
                  <p className="text-2xl font-bold text-[#6C63FF]">৳{referralStats.referral_earnings_balance.toFixed(2)}</p>
                  <p className="text-xs text-zinc-500">Balance</p>
                </div>
              </div>

              {referralStats.referred_users?.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-zinc-700 mb-2 flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    People you referred
                  </p>
                  <div className="space-y-2">
                    {referralStats.referred_users.map((u) => (
                      <div key={u.user_id} className="flex items-center justify-between p-2 bg-zinc-50 rounded-lg text-sm">
                        <span className="text-zinc-700">{u.name}</span>
                        <Badge variant="outline" className="capitalize text-xs">{u.role}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Deposit History */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle>Deposit History</CardTitle>
          </CardHeader>
          <CardContent>
            {deposits.length === 0 ? (
              <div className="text-center py-8 text-zinc-500">
                <Clock className="w-12 h-12 mx-auto mb-3 text-zinc-300" />
                <p>No deposits yet</p>
                <p className="text-sm mt-1">Make your first deposit to start creating campaigns</p>
              </div>
            ) : (
              <div className="space-y-3">
                {deposits.map((d) => (
                  <div key={d.deposit_id} className="flex items-center justify-between p-4 bg-zinc-50 rounded-xl">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        d.status === 'approved' ? 'bg-green-100' :
                        d.status === 'rejected' ? 'bg-red-100' :
                        'bg-yellow-100'
                      }`}>
                        {d.status === 'approved' ? <CheckCircle2 className="w-5 h-5 text-green-600" /> :
                         d.status === 'rejected' ? <XCircle className="w-5 h-5 text-red-600" /> :
                         <Clock className="w-5 h-5 text-yellow-600" />}
                      </div>
                      <div>
                        <p className="font-medium text-zinc-900">৳{d.amount.toFixed(2)}</p>
                        <p className="text-sm text-zinc-500">
                          {d.payment_method.toUpperCase()} • TxID: {d.transaction_id}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge className={
                        d.status === 'approved' ? 'bg-green-100 text-green-800' :
                        d.status === 'rejected' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }>
                        {d.status}
                      </Badge>
                      <p className="text-xs text-zinc-400 mt-1">
                        {new Date(d.requested_at).toLocaleDateString()}
                      </p>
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

export default BrandWallet;

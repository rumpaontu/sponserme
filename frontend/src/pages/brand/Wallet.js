import React, { useEffect, useState, useRef } from 'react';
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
  Wallet, ArrowUpCircle, Clock, CheckCircle2, XCircle,
  Copy, Loader2, Lock, TrendingUp, Gift, Share2,
  Users, ArrowRight, ArrowLeft, Upload, Image as ImageIcon
} from 'lucide-react';

const PaymentMethodCard = ({ method, selected, onClick }) => {
  const configs = {
    bkash: {
      name: 'bKash',
      color: 'from-[#E2136E] to-[#C00C59]',
      selectedBorder: 'border-[#E2136E]',
      selectedBg: 'bg-[#E2136E]/5',
      textColor: 'text-[#E2136E]',
      letter: 'b',
      accent: '#E2136E'
    },
    nagad: {
      name: 'Nagad',
      color: 'from-[#F6921E] to-[#E57E0C]',
      selectedBorder: 'border-[#F6921E]',
      selectedBg: 'bg-[#F6921E]/5',
      textColor: 'text-[#F6921E]',
      letter: 'N',
      accent: '#F6921E'
    },
    rocket: {
      name: 'Rocket',
      color: 'from-[#8B2D8B] to-[#6B1D6B]',
      selectedBorder: 'border-[#8B2D8B]',
      selectedBg: 'bg-[#8B2D8B]/5',
      textColor: 'text-[#8B2D8B]',
      letter: 'R',
      accent: '#8B2D8B'
    }
  };
  const c = configs[method];
  const isSelected = selected === method;

  return (
    <button
      type="button"
      onClick={() => onClick(method)}
      className={`relative p-4 rounded-2xl border-2 transition-all text-left group ${
        isSelected ? `${c.selectedBorder} ${c.selectedBg} shadow-sm` : 'border-zinc-200 hover:border-zinc-300'
      }`}
      data-testid={`method-${method}`}
    >
      <div className="flex items-center gap-3">
        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${c.color} flex items-center justify-center text-white font-bold text-xl shadow-lg`}>
          {c.letter}
        </div>
        <div>
          <p className={`font-bold text-base ${isSelected ? c.textColor : 'text-zinc-900'}`}>{c.name}</p>
          <p className="text-xs text-zinc-500">Mobile Banking</p>
        </div>
      </div>
      {isSelected && (
        <div className={`absolute top-2 right-2 w-5 h-5 rounded-full bg-gradient-to-br ${c.color} flex items-center justify-center`}>
          <CheckCircle2 className="w-3.5 h-3.5 text-white" />
        </div>
      )}
    </button>
  );
};

const BrandWallet = () => {
  const { token, API, user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [deposits, setDeposits] = useState([]);
  const [referralStats, setReferralStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [depositing, setDepositing] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [depositData, setDepositData] = useState({
    amount: '',
    payment_method: 'bkash',
    transaction_id: '',
    screenshot_url: ''
  });
  const screenshotRef = useRef(null);

  useEffect(() => { fetchData(); }, []);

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
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleScreenshotUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingScreenshot(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API}/upload/image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        setDepositData(prev => ({ ...prev, screenshot_url: data.url }));
        toast.success('Screenshot uploaded');
      } else {
        toast.error('Upload failed');
      }
    } catch {
      toast.error('Upload error');
    } finally {
      setUploadingScreenshot(false);
    }
  };

  const handleDeposit = async () => {
    if (!depositData.amount || !depositData.transaction_id) {
      toast.error('Please fill all required fields');
      return;
    }
    setDepositing(true);
    try {
      const res = await fetch(`${API}/brand/deposit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          amount: parseFloat(depositData.amount),
          payment_method: depositData.payment_method,
          transaction_id: depositData.transaction_id,
          screenshot_url: depositData.screenshot_url || null
        })
      });
      if (res.ok) {
        toast.success('Deposit request submitted! Admin will verify and approve.');
        setDialogOpen(false);
        setStep(1);
        setDepositData({ amount: '', payment_method: 'bkash', transaction_id: '', screenshot_url: '' });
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
    const map = { bkash: wallet.payment_info.bkash_number, nagad: wallet.payment_info.nagad_number, rocket: wallet.payment_info.rocket_number };
    return map[depositData.payment_method] || '';
  };

  const methodColors = {
    bkash: { border: 'border-[#E2136E]', text: 'text-[#E2136E]', bg: 'bg-[#E2136E]/10' },
    nagad: { border: 'border-[#F6921E]', text: 'text-[#F6921E]', bg: 'bg-[#F6921E]/10' },
    rocket: { border: 'border-[#8B2D8B]', text: 'text-[#8B2D8B]', bg: 'bg-[#8B2D8B]/10' },
  };
  const mc = methodColors[depositData.payment_method] || methodColors.bkash;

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
    { label: 'Available Balance', value: `৳${wallet?.balance?.toFixed(2) || '0.00'}`, icon: Wallet, color: 'text-[#10B981]', bg: 'bg-[#10B981]/10' },
    { label: 'Total Deposited', value: `৳${wallet?.total_deposited?.toFixed(2) || '0.00'}`, icon: ArrowUpCircle, color: 'text-[#6C63FF]', bg: 'bg-[#6C63FF]/10' },
    { label: 'Locked in Campaigns', value: `৳${wallet?.locked_in_campaigns?.toFixed(2) || '0.00'}`, icon: Lock, color: 'text-[#F59E0B]', bg: 'bg-[#F59E0B]/10' },
    { label: 'Total Spent', value: `৳${wallet?.total_spent?.toFixed(2) || '0.00'}`, icon: TrendingUp, color: 'text-[#00D2FF]', bg: 'bg-[#00D2FF]/10' }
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
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setStep(1); }}>
            <DialogTrigger asChild>
              <Button className="bg-[#6C63FF] hover:bg-[#5952D4]" data-testid="deposit-btn">
                <ArrowUpCircle className="w-4 h-4 mr-2" />
                Deposit Funds
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg p-0 overflow-hidden">
              {/* Steps Indicator */}
              <div className="px-6 pt-6 pb-4">
                <DialogHeader>
                  <DialogTitle className="text-xl">
                    {step === 1 ? 'Select Payment Method' : step === 2 ? 'Send Payment' : 'Submit Proof'}
                  </DialogTitle>
                </DialogHeader>
                <div className="flex items-center gap-2 mt-4">
                  {[1, 2, 3].map((s) => (
                    <React.Fragment key={s}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                        s <= step ? 'bg-[#6C63FF] text-white' : 'bg-zinc-100 text-zinc-400'
                      }`}>
                        {s}
                      </div>
                      {s < 3 && <div className={`flex-1 h-0.5 ${s < step ? 'bg-[#6C63FF]' : 'bg-zinc-100'}`} />}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="px-6 pb-6">
                {/* Step 1: Select Method */}
                {step === 1 && (
                  <div className="space-y-4">
                    <div className="grid gap-3">
                      {['bkash', 'nagad', 'rocket'].map(method => (
                        <PaymentMethodCard
                          key={method}
                          method={method}
                          selected={depositData.payment_method}
                          onClick={(m) => setDepositData({ ...depositData, payment_method: m })}
                        />
                      ))}
                    </div>
                    <div>
                      <Label>Amount (৳)</Label>
                      <Input
                        type="number"
                        placeholder="Enter amount"
                        value={depositData.amount}
                        onChange={(e) => setDepositData({ ...depositData, amount: e.target.value })}
                        className="mt-1 text-lg"
                        data-testid="deposit-amount-input"
                      />
                    </div>
                    <Button
                      className="w-full bg-[#6C63FF] hover:bg-[#5952D4]"
                      disabled={!depositData.amount || parseFloat(depositData.amount) <= 0}
                      onClick={() => setStep(2)}
                      data-testid="next-step-2"
                    >
                      Continue
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                )}

                {/* Step 2: See Number & Send Money */}
                {step === 2 && (
                  <div className="space-y-4">
                    <div className={`p-5 rounded-2xl ${mc.bg} border ${mc.border}`}>
                      <p className="text-sm text-zinc-600 mb-1">
                        Send <span className="font-bold text-zinc-900">৳{parseFloat(depositData.amount).toLocaleString()}</span> to this {depositData.payment_method.toUpperCase()} number:
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <span className={`text-2xl font-bold tracking-wider ${mc.text}`}>
                          {getPaymentNumber()}
                        </span>
                        <Button variant="ghost" size="sm" onClick={() => copyNumber(getPaymentNumber())} className="hover:bg-white/50">
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
                      <p className="text-sm text-amber-800 font-medium">Important:</p>
                      <p className="text-sm text-amber-700 mt-1">
                        Use "Send Money" option. After payment, note your Transaction ID and take a screenshot of the confirmation.
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back
                      </Button>
                      <Button className="flex-1 bg-[#6C63FF] hover:bg-[#5952D4]" onClick={() => setStep(3)} data-testid="next-step-3">
                        I've Sent the Money
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Step 3: Submit Proof */}
                {step === 3 && (
                  <div className="space-y-4">
                    <div>
                      <Label>Transaction ID *</Label>
                      <Input
                        placeholder="e.g., TXN8A7B2C3D"
                        value={depositData.transaction_id}
                        onChange={(e) => setDepositData({ ...depositData, transaction_id: e.target.value })}
                        className="mt-1 text-lg font-mono"
                        data-testid="transaction-id-input"
                      />
                    </div>
                    <div>
                      <Label>Payment Screenshot *</Label>
                      <input type="file" accept="image/*" ref={screenshotRef} onChange={handleScreenshotUpload} className="hidden" />
                      {depositData.screenshot_url ? (
                        <div className="mt-2 relative group">
                          <img
                            src={depositData.screenshot_url.startsWith('http') ? depositData.screenshot_url : `${API.replace('/api', '')}${depositData.screenshot_url}`}
                            alt="Payment screenshot"
                            className="w-full max-h-48 object-contain rounded-xl border-2 border-green-200 bg-green-50"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            className="absolute top-2 right-2 bg-white"
                            onClick={() => { setDepositData(prev => ({ ...prev, screenshot_url: '' })); screenshotRef.current?.click(); }}
                          >
                            Change
                          </Button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => screenshotRef.current?.click()}
                          className="mt-2 w-full p-6 border-2 border-dashed border-zinc-300 rounded-xl hover:border-[#6C63FF] hover:bg-[#6C63FF]/5 transition-all text-center"
                          disabled={uploadingScreenshot}
                          data-testid="upload-payment-screenshot"
                        >
                          {uploadingScreenshot ? (
                            <Loader2 className="w-6 h-6 mx-auto animate-spin text-zinc-400" />
                          ) : (
                            <>
                              <Upload className="w-8 h-8 mx-auto text-zinc-400 mb-2" />
                              <p className="text-sm text-zinc-500 font-medium">Upload payment screenshot</p>
                              <p className="text-xs text-zinc-400 mt-1">PNG, JPG up to 5MB</p>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <div className="p-4 bg-zinc-50 rounded-xl space-y-1 text-sm">
                      <div className="flex justify-between"><span className="text-zinc-500">Method</span><span className="font-medium capitalize">{depositData.payment_method}</span></div>
                      <div className="flex justify-between"><span className="text-zinc-500">Amount</span><span className="font-bold">৳{parseFloat(depositData.amount || 0).toLocaleString()}</span></div>
                    </div>
                    <div className="flex gap-3">
                      <Button variant="outline" onClick={() => setStep(2)} className="flex-1">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back
                      </Button>
                      <Button
                        onClick={handleDeposit}
                        disabled={depositing || !depositData.transaction_id}
                        className="flex-1 bg-[#6C63FF] hover:bg-[#5952D4]"
                        data-testid="confirm-deposit-btn"
                      >
                        {depositing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                        Submit Request
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Platform Fee Notice */}
        {wallet?.payment_info?.brand_fee_percentage > 0 && (
          <Card className="border-[#6C63FF]/30 bg-[#6C63FF]/5">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#6C63FF]/20 flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-[#6C63FF]" />
              </div>
              <div>
                <p className="font-medium text-zinc-900">Platform Fee: {wallet.payment_info.brand_fee_percentage}%</p>
                <p className="text-sm text-zinc-600">
                  For a ৳10,000 campaign, you need ৳{(10000 * (1 + wallet.payment_info.brand_fee_percentage/100)).toFixed(0)} balance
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
                  <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(referralStats.referral_code); toast.success('Referral code copied!'); }} data-testid="brand-copy-referral">
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/register?ref=${referralStats.referral_code}`); toast.success('Referral link copied!'); }} data-testid="brand-share-referral">
                    <Share2 className="w-4 h-4" />
                  </Button>
                </div>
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
                  <p className="text-sm font-medium text-zinc-700 mb-2 flex items-center gap-1"><Users className="w-4 h-4" /> People you referred</p>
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
                        d.status === 'approved' ? 'bg-green-100' : d.status === 'rejected' ? 'bg-red-100' : 'bg-yellow-100'
                      }`}>
                        {d.status === 'approved' ? <CheckCircle2 className="w-5 h-5 text-green-600" /> :
                         d.status === 'rejected' ? <XCircle className="w-5 h-5 text-red-600" /> :
                         <Clock className="w-5 h-5 text-yellow-600" />}
                      </div>
                      <div>
                        <p className="font-medium text-zinc-900">৳{d.amount.toFixed(2)}</p>
                        <p className="text-sm text-zinc-500">{d.payment_method.toUpperCase()} &bull; TxID: {d.transaction_id}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge className={
                        d.status === 'approved' ? 'bg-green-100 text-green-800' :
                        d.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                      }>{d.status}</Badge>
                      <p className="text-xs text-zinc-400 mt-1">{new Date(d.requested_at).toLocaleDateString()}</p>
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

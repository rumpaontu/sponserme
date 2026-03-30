import React, { useState, useEffect, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { 
  Megaphone, Target, DollarSign,
  Loader2, Facebook, Instagram, Youtube, ArrowLeft,
  Wallet, Link2, Upload, Image as ImageIcon, X
} from 'lucide-react';

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const CreateCampaign = () => {
  const navigate = useNavigate();
  const { token, API } = useAuth();
  const [loading, setLoading] = useState(false);
  const [wallet, setWallet] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageRef = useRef(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    target_link: '',
    campaign_image_url: '',
    platforms: [],
    min_follower_tier: '',
    payment_model: 'fixed',
    fixed_pay_amount: '',
    commission_percentage: '',
    total_budget: '',
    slots_available: '',
    requirements: ''
  });

  useEffect(() => {
    const fetchWallet = async () => {
      try {
        const res = await fetch(`${API}/brand/wallet`, { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) setWallet(await res.json());
      } catch (err) { console.error(err); }
    };
    fetchWallet();
  }, [API, token]);

  const brandFee = wallet?.payment_info?.brand_fee_percentage || 10;
  const budget = parseFloat(formData.total_budget) || 0;
  const adminFee = budget * (brandFee / 100);
  const totalRequired = budget + adminFee;
  const hasEnoughBalance = (wallet?.balance || 0) >= totalRequired;

  const platforms = [
    { id: 'facebook', label: 'Facebook', icon: <Facebook className="w-5 h-5" />, color: 'bg-blue-600' },
    { id: 'instagram', label: 'Instagram', icon: <Instagram className="w-5 h-5" />, color: 'bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400' },
    { id: 'tiktok', label: 'TikTok', icon: <TikTokIcon />, color: 'bg-black' },
    { id: 'youtube', label: 'YouTube', icon: <Youtube className="w-5 h-5" />, color: 'bg-red-600' }
  ];

  const tiers = ['1k+', '5k+', '10k+', '50k+', '100k+'];

  const handlePlatformToggle = (platformId) => {
    setFormData(prev => ({
      ...prev,
      platforms: prev.platforms.includes(platformId) ? prev.platforms.filter(p => p !== platformId) : [...prev.platforms, platformId]
    }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${API}/upload/image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd
      });
      if (res.ok) {
        const data = await res.json();
        setFormData(prev => ({ ...prev, campaign_image_url: data.url }));
        toast.success('Image uploaded');
      } else {
        toast.error('Upload failed');
      }
    } catch { toast.error('Upload error'); }
    finally { setUploadingImage(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.platforms.length === 0) { toast.error('Please select at least one platform'); return; }
    if (!formData.min_follower_tier) { toast.error('Please select a minimum follower tier'); return; }

    setLoading(true);
    try {
      const payload = {
        title: formData.title,
        description: formData.description,
        target_link: formData.target_link || null,
        campaign_image_url: formData.campaign_image_url || null,
        platforms: formData.platforms,
        min_follower_tier: formData.min_follower_tier,
        payment_model: formData.payment_model,
        fixed_pay_amount: formData.payment_model === 'fixed' ? parseFloat(formData.fixed_pay_amount) : null,
        commission_percentage: formData.payment_model === 'commission' ? parseFloat(formData.commission_percentage) : null,
        total_budget: parseFloat(formData.total_budget),
        slots_available: parseInt(formData.slots_available),
        requirements: formData.requirements || null
      };

      const res = await fetch(`${API}/brand/campaigns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        toast.success('Campaign created successfully!');
        navigate('/brand/campaigns');
      } else {
        const error = await res.json();
        throw new Error(error.detail || 'Failed to create campaign');
      }
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6" data-testid="create-campaign">
        <div>
          <Button variant="ghost" onClick={() => navigate('/brand/campaigns')} className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Campaigns
          </Button>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>Create New Campaign</h1>
          <p className="text-zinc-500 mt-1">Set up your influencer marketing campaign.</p>
        </div>

        {/* Wallet Balance */}
        <Card className={`border-2 ${hasEnoughBalance || !budget ? 'border-[#6C63FF]/30 bg-[#6C63FF]/5' : 'border-red-300 bg-red-50'}`}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${hasEnoughBalance || !budget ? 'bg-[#6C63FF]/20' : 'bg-red-100'}`}>
                  <Wallet className={`w-5 h-5 ${hasEnoughBalance || !budget ? 'text-[#6C63FF]' : 'text-red-600'}`} />
                </div>
                <div>
                  <p className="font-medium text-zinc-900">Your Balance: ৳{wallet?.balance?.toFixed(2) || '0.00'}</p>
                  {budget > 0 && <p className={`text-sm ${hasEnoughBalance ? 'text-zinc-500' : 'text-red-600'}`}>Required: ৳{totalRequired.toFixed(2)}</p>}
                </div>
              </div>
              {!hasEnoughBalance && budget > 0 && (
                <Link to="/brand/wallet"><Button size="sm" className="bg-[#6C63FF] hover:bg-[#5952D4]">Deposit Funds</Button></Link>
              )}
            </div>
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <Card className="border-zinc-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Megaphone className="w-5 h-5 text-[#6C63FF]" /> Campaign Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Campaign Title *</Label>
                <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} placeholder="e.g., Summer Product Launch" className="mt-1" required data-testid="campaign-title-input" />
              </div>
              <div>
                <Label>Description *</Label>
                <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Describe what you want influencers to promote..." className="mt-1" rows={4} required data-testid="campaign-description-input" />
              </div>
              <div>
                <Label>Requirements (optional)</Label>
                <Textarea value={formData.requirements} onChange={(e) => setFormData({ ...formData, requirements: e.target.value })} placeholder="Any specific requirements for content..." className="mt-1" rows={2} />
              </div>
            </CardContent>
          </Card>

          {/* Campaign Assets - NEW */}
          <Card className="border-zinc-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Link2 className="w-5 h-5 text-[#6C63FF]" /> Campaign Assets</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Target Link (Social Media Post / Profile URL)</Label>
                <Input
                  value={formData.target_link}
                  onChange={(e) => setFormData({ ...formData, target_link: e.target.value })}
                  placeholder="https://facebook.com/your-post-or-profile"
                  className="mt-1"
                  type="url"
                  data-testid="campaign-target-link"
                />
                <p className="text-xs text-zinc-400 mt-1">The link influencers should visit and promote</p>
              </div>
              <div>
                <Label>Campaign Image (Banner / Product Photo)</Label>
                <input type="file" accept="image/*" ref={imageRef} onChange={handleImageUpload} className="hidden" />
                {formData.campaign_image_url ? (
                  <div className="mt-2 relative group">
                    <img
                      src={formData.campaign_image_url.startsWith('http') ? formData.campaign_image_url : `${API.replace('/api', '')}${formData.campaign_image_url}`}
                      alt="Campaign asset"
                      className="w-full max-h-48 object-contain rounded-xl border-2 border-green-200 bg-green-50"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="absolute top-2 right-2 bg-white"
                      onClick={() => setFormData({ ...formData, campaign_image_url: '' })}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => imageRef.current?.click()}
                    className="mt-2 w-full p-6 border-2 border-dashed border-zinc-300 rounded-xl hover:border-[#6C63FF] hover:bg-[#6C63FF]/5 transition-all text-center"
                    disabled={uploadingImage}
                    data-testid="upload-campaign-image"
                  >
                    {uploadingImage ? (
                      <Loader2 className="w-6 h-6 mx-auto animate-spin text-zinc-400" />
                    ) : (
                      <>
                        <ImageIcon className="w-8 h-8 mx-auto text-zinc-400 mb-2" />
                        <p className="text-sm text-zinc-500 font-medium">Upload campaign banner or product image</p>
                        <p className="text-xs text-zinc-400 mt-1">Optional — this will be shown to influencers</p>
                      </>
                    )}
                  </button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Targeting */}
          <Card className="border-zinc-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Target className="w-5 h-5 text-[#6C63FF]" /> Targeting Criteria</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label className="mb-3 block">Target Platforms *</Label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {platforms.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => handlePlatformToggle(p.id)}
                      className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                        formData.platforms.includes(p.id) ? 'border-[#6C63FF] bg-[#6C63FF]/5' : 'border-zinc-200 hover:border-zinc-300'
                      }`}
                      data-testid={`platform-${p.id}`}
                    >
                      <div className={`w-8 h-8 rounded-lg ${p.color} flex items-center justify-center text-white`}>{p.icon}</div>
                      <span className="font-medium text-zinc-900">{p.label}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <Label>Minimum Follower Tier *</Label>
                <Select value={formData.min_follower_tier} onValueChange={(v) => setFormData({ ...formData, min_follower_tier: v })}>
                  <SelectTrigger className="mt-1" data-testid="follower-tier-select"><SelectValue placeholder="Select minimum tier" /></SelectTrigger>
                  <SelectContent>{tiers.map(t => <SelectItem key={t} value={t}>{t} Followers</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Payment */}
          <Card className="border-zinc-200">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><DollarSign className="w-5 h-5 text-[#6C63FF]" /> Payment Model</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                {['fixed', 'commission'].map(model => (
                  <div
                    key={model}
                    onClick={() => setFormData({ ...formData, payment_model: model })}
                    className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      formData.payment_model === model ? 'border-[#6C63FF] bg-[#6C63FF]/5' : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                    data-testid={`payment-${model}`}
                  >
                    <h4 className="font-semibold text-zinc-900">{model === 'fixed' ? 'Fixed Pay' : 'Commission'}</h4>
                    <p className="text-sm text-zinc-500 mt-1">{model === 'fixed' ? 'Pay per approved post' : 'Pay per sale/click'}</p>
                  </div>
                ))}
              </div>
              {formData.payment_model === 'fixed' ? (
                <div>
                  <Label>Amount per Post (৳) *</Label>
                  <Input type="number" value={formData.fixed_pay_amount} onChange={(e) => setFormData({ ...formData, fixed_pay_amount: e.target.value })} placeholder="50" className="mt-1" required data-testid="fixed-amount-input" />
                </div>
              ) : (
                <div>
                  <Label>Commission Percentage (%) *</Label>
                  <Input type="number" value={formData.commission_percentage} onChange={(e) => setFormData({ ...formData, commission_percentage: e.target.value })} placeholder="10" className="mt-1" max={50} required data-testid="commission-input" />
                </div>
              )}
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label>Total Budget (৳) *</Label>
                  <Input type="number" value={formData.total_budget} onChange={(e) => setFormData({ ...formData, total_budget: e.target.value })} placeholder="10000" className="mt-1" required data-testid="budget-input" />
                </div>
                <div>
                  <Label>Number of Slots *</Label>
                  <Input type="number" value={formData.slots_available} onChange={(e) => setFormData({ ...formData, slots_available: e.target.value })} placeholder="10" className="mt-1" required data-testid="slots-input" />
                </div>
              </div>
              {budget > 0 && (
                <div className="p-4 bg-zinc-50 rounded-xl space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-zinc-600">Campaign Budget</span><span className="font-medium">৳{budget.toFixed(2)}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-zinc-600">Platform Fee ({brandFee}%)</span><span className="font-medium text-[#6C63FF]">৳{adminFee.toFixed(2)}</span></div>
                  <div className="border-t border-zinc-200 pt-2 flex justify-between"><span className="font-semibold text-zinc-900">Total Required</span><span className="font-bold text-lg">৳{totalRequired.toFixed(2)}</span></div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-end gap-4">
            <Button type="button" variant="outline" onClick={() => navigate('/brand/campaigns')}>Cancel</Button>
            <Button type="submit" className="bg-[#6C63FF] hover:bg-[#5952D4]" disabled={loading || (budget > 0 && !hasEnoughBalance)} data-testid="submit-campaign-btn">
              {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Creating...</> : !hasEnoughBalance && budget > 0 ? 'Insufficient Balance' : 'Create Campaign'}
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default CreateCampaign;

import React, { useEffect, useState, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { getUploadUrl } from '@/utils/uploadUrl';
import { Camera, Building2, Globe, Save, ImageIcon, Gift, Copy, Share2, ExternalLink } from 'lucide-react';

const BrandProfile = () => {
  const { user, token, API } = useAuth();
  const fileInputRef = useRef(null);
  const logoInputRef = useRef(null);
  const [profile, setProfile] = useState({
    profile_picture: '',
    company_name: '',
    brand_tagline: '',
    website: '',
    logo_url: '',
    description: ''
  });
  const [referralStats, setReferralStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const opts = { headers, credentials: 'include' };
        const [profileRes, referralRes] = await Promise.all([
          fetch(`${API}/brand/profile`, opts),
          fetch(`${API}/referral/stats`, opts)
        ]);
        if (profileRes.ok) {
          const data = await profileRes.json();
          setProfile({
            profile_picture: data.profile_picture || '',
            company_name: data.company_name || '',
            brand_tagline: data.brand_tagline || '',
            website: data.website || '',
            logo_url: data.logo_url || '',
            description: data.description || ''
          });
        }
        if (referralRes.ok) setReferralStats(await referralRes.json());
      } catch (err) {
        console.error('Failed to fetch profile:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [API, token]);

  const [pendingFiles, setPendingFiles] = useState({});

  const compressImage = (file, maxWidth = 800, quality = 0.7) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = document.createElement('img');
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let w = img.width, h = img.height;
          if (w > maxWidth) { h = (h * maxWidth) / w; w = maxWidth; }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', quality);
        };
        img.onerror = () => resolve(file);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(file);
      reader.readAsDataURL(file);
    });
  };

  const handleImageUpload = async (e, field) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }
    
    try {
      const compressed = await compressImage(file);
      const safeName = (file.name || 'upload').replace(/\.\w+$/, '') + '.jpg';
      const compressedFile = new File([compressed], safeName, { type: 'image/jpeg' });
      setPendingFiles(prev => ({ ...prev, [field]: compressedFile }));
      setProfile(prev => ({ ...prev, [field]: URL.createObjectURL(compressed) }));
    } catch {
      toast.error('Failed to process image');
    }
  };

  const uploadFileIfNeeded = async (field) => {
    const file = pendingFiles[field];
    if (!file) return profile[field];
    
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API}/upload/image`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
      body: formData
    });
    if (res.ok) {
      const data = await res.json();
      return data.url;
    }
    throw new Error(`Failed to upload ${field}`);
  };

  const isLocalUrl = (url) => !url || url.startsWith('data:') || url.startsWith('blob:');

  const handleSave = async () => {
    if (!profile.company_name) {
      toast.error('Company name is required');
      return;
    }

    setSaving(true);
    try {
      // Upload any pending image files first
      let picUrl = profile.profile_picture;
      let logoUrl = profile.logo_url;
      
      if (pendingFiles.profile_picture) {
        picUrl = await uploadFileIfNeeded('profile_picture');
      }
      if (pendingFiles.logo_url) {
        logoUrl = await uploadFileIfNeeded('logo_url');
      }
      
      // Only send persisted URLs (not blob: or data: URLs)
      const res = await fetch(`${API}/brand/profile`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        credentials: 'include',
        body: JSON.stringify({
          profile_picture: isLocalUrl(picUrl) ? null : picUrl,
          company_name: profile.company_name,
          brand_tagline: profile.brand_tagline || null,
          website: profile.website || null,
          logo_url: isLocalUrl(logoUrl) ? null : logoUrl,
          description: profile.description || null
        })
      });

      if (res.ok) {
        // Update local state with persisted server URLs
        setPendingFiles({});
        setProfile(prev => ({
          ...prev,
          profile_picture: isLocalUrl(picUrl) ? prev.profile_picture : picUrl,
          logo_url: isLocalUrl(logoUrl) ? prev.logo_url : logoUrl
        }));
        toast.success('Profile updated successfully!');
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.detail || 'Failed to save profile');
      }
    } catch (err) {
      toast.error('Failed to save profile: network error');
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

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl" data-testid="brand-profile">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Brand Profile
          </h1>
          <p className="text-zinc-500 mt-1">Manage your brand presence and visibility.</p>
        </div>

        {/* Profile & Brand Images */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle>Brand Identity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid md:grid-cols-2 gap-8">
              {/* Profile Picture */}
              <div className="flex items-center gap-6">
                <div className="relative">
                  <Avatar className="w-24 h-24 border-4 border-[#6C63FF]/20">
                    <AvatarImage src={profile.profile_picture?.startsWith('data:') ? profile.profile_picture : getUploadUrl(profile.profile_picture, API)} />
                    <AvatarFallback className="bg-[#6C63FF] text-white text-2xl">
                      {profile.company_name?.charAt(0)?.toUpperCase() || <Building2 className="w-8 h-8" />}
                    </AvatarFallback>
                  </Avatar>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute bottom-0 right-0 w-8 h-8 bg-[#6C63FF] rounded-full flex items-center justify-center text-white hover:bg-[#5952D4] transition-colors"
                    data-testid="upload-profile-btn"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => handleImageUpload(e, 'profile_picture')}
                    accept="image/*"
                    className="hidden"
                  />
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-900">Profile Picture</h3>
                  <p className="text-sm text-zinc-500">Your account photo</p>
                </div>
              </div>

              {/* Brand Logo */}
              <div className="flex items-center gap-6">
                <div className="relative">
                  <div className="w-24 h-24 rounded-xl border-4 border-[#6C63FF]/20 bg-zinc-100 flex items-center justify-center overflow-hidden">
                    {profile.logo_url ? (
                      <img src={profile.logo_url?.startsWith('data:') ? profile.logo_url : getUploadUrl(profile.logo_url, API)} alt="Brand Logo" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-8 h-8 text-zinc-400" />
                    )}
                  </div>
                  <button
                    onClick={() => logoInputRef.current?.click()}
                    className="absolute bottom-0 right-0 w-8 h-8 bg-[#6C63FF] rounded-full flex items-center justify-center text-white hover:bg-[#5952D4] transition-colors"
                    data-testid="upload-logo-btn"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <input
                    type="file"
                    ref={logoInputRef}
                    onChange={(e) => handleImageUpload(e, 'logo_url')}
                    accept="image/*"
                    className="hidden"
                  />
                </div>
                <div>
                  <h3 className="font-semibold text-zinc-900">Brand Logo</h3>
                  <p className="text-sm text-zinc-500">Shown in campaigns</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Company Info */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#6C63FF]" />
              Company Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label className="text-zinc-700">Company Name *</Label>
                <Input
                  value={profile.company_name}
                  onChange={(e) => setProfile({ ...profile, company_name: e.target.value })}
                  placeholder="Your Brand Inc."
                  className="mt-1"
                  data-testid="company-name-input"
                />
              </div>
              <div>
                <Label className="text-zinc-700">Brand Tagline</Label>
                <Input
                  value={profile.brand_tagline}
                  onChange={(e) => setProfile({ ...profile, brand_tagline: e.target.value })}
                  placeholder="Your catchy tagline"
                  className="mt-1"
                  data-testid="tagline-input"
                />
              </div>
            </div>

            <div>
              <Label className="text-zinc-700 flex items-center gap-2">
                <Globe className="w-4 h-4" />
                Website
              </Label>
              <Input
                value={profile.website}
                onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                placeholder="https://yourbrand.com"
                className="mt-1"
                data-testid="website-input"
              />
            </div>

            <div>
              <Label className="text-zinc-700">Brand Description</Label>
              <Textarea
                value={profile.description}
                onChange={(e) => setProfile({ ...profile, description: e.target.value })}
                placeholder="Tell influencers about your brand..."
                className="mt-1"
                rows={4}
                data-testid="description-input"
              />
            </div>

            <div className="pt-4">
              <Button 
                onClick={handleSave} 
                disabled={saving}
                className="bg-[#6C63FF] hover:bg-[#5952D4]"
                data-testid="save-profile-btn"
              >
                <Save className="w-4 h-4 mr-2" />
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Referral Link */}
        {referralStats && (
          <Card className="border-zinc-200 border-l-4 border-l-[#6C63FF]" data-testid="brand-profile-referral-section">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#6C63FF]" />
                Your Referral Link
              </CardTitle>
              <p className="text-sm text-zinc-500">Share your code and earn bonus from referrals!</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-[#6C63FF]/5 rounded-xl">
                <p className="text-sm text-zinc-600 mb-2">Your Referral Code</p>
                <div className="flex items-center gap-3">
                  <code className="text-xl font-bold text-[#6C63FF] tracking-wider" data-testid="brand-profile-referral-code">
                    {referralStats.referral_code}
                  </code>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(referralStats.referral_code);
                      toast.success('Referral code copied!');
                    }}
                    data-testid="brand-profile-copy-code"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="p-4 bg-zinc-50 rounded-xl">
                <p className="text-sm text-zinc-600 mb-2">Your Referral Link</p>
                <div className="flex items-center gap-2">
                  <code className="text-sm text-[#6C63FF] break-all flex-1" data-testid="brand-profile-referral-link">
                    {window.location.origin}/register?ref={referralStats.referral_code}
                  </code>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const url = `${window.location.origin}/register?ref=${referralStats.referral_code}`;
                      navigator.clipboard.writeText(url);
                      toast.success('Referral link copied!');
                    }}
                    data-testid="brand-profile-copy-link"
                  >
                    <Share2 className="w-4 h-4 mr-1" />
                    Copy Link
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-zinc-50 rounded-lg">
                  <p className="text-xl font-bold text-zinc-900">{referralStats.total_referrals}</p>
                  <p className="text-xs text-zinc-500">Total Referrals</p>
                </div>
                <div className="p-3 bg-zinc-50 rounded-lg">
                  <p className="text-xl font-bold text-[#10B981]">৳{referralStats.total_bonus_earned.toFixed(2)}</p>
                  <p className="text-xs text-zinc-500">Total Bonus</p>
                </div>
                <div className="p-3 bg-zinc-50 rounded-lg">
                  <p className="text-xl font-bold text-[#6C63FF]">৳{referralStats.referral_earnings_balance.toFixed(2)}</p>
                  <p className="text-xs text-zinc-500">Balance</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Public Portfolio Link */}
        <Card className="border-zinc-200 border-l-4 border-l-[#00D2FF]" data-testid="brand-portfolio-link">
          <CardContent className="p-6">
            <h3 className="font-semibold text-zinc-900 mb-2 flex items-center gap-2">
              <ExternalLink className="w-5 h-5 text-[#00D2FF]" />
              Your Public Portfolio
            </h3>
            <p className="text-sm text-zinc-500 mb-3">Share this link to attract influencers!</p>
            <div className="flex items-center gap-2">
              <code className="text-sm text-[#00D2FF] bg-[#00D2FF]/5 px-3 py-2 rounded-lg flex-1 break-all" data-testid="brand-portfolio-url">
                {window.location.origin}/u/{user?.username || user?.name?.toLowerCase().replace(/\s+/g, '_')}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const url = `${window.location.origin}/u/${user?.username || user?.name?.toLowerCase().replace(/\s+/g, '_')}`;
                  navigator.clipboard.writeText(url);
                  toast.success('Portfolio link copied!');
                }}
                data-testid="copy-brand-portfolio"
              >
                <Copy className="w-4 h-4 mr-1" /> Copy
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Account Info */}
        <Card className="border-zinc-200 bg-zinc-50">
          <CardContent className="p-6">
            <h3 className="font-semibold text-zinc-900 mb-4">Account Details</h3>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-zinc-500">Account Name</p>
                <p className="font-medium text-zinc-900">{user?.name}</p>
              </div>
              <div>
                <p className="text-sm text-zinc-500">Email</p>
                <p className="font-medium text-zinc-900">{user?.email}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default BrandProfile;

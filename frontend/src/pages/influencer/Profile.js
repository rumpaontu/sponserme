import React, { useEffect, useState, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { getUploadUrl } from '@/utils/uploadUrl';
import { Facebook, Instagram, Youtube, Save, AlertCircle, CheckCircle2, Camera, User, Gift, Copy, Share2, Hash, ExternalLink } from 'lucide-react';

const CATEGORIES = [
  "Fashion", "Beauty", "Tech", "Gaming", "Food", "Fitness",
  "Travel", "Lifestyle", "Education", "Music", "Comedy", "Business",
  "Health", "Photography", "Art", "Sports", "Finance", "Entertainment"
];

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const InfluencerProfile = () => {
  const { user, token, API } = useAuth();
  const fileInputRef = useRef(null);
  const [profile, setProfile] = useState({
    profile_picture: '',
    display_name: '',
    facebook_url: '',
    instagram_url: '',
    tiktok_url: '',
    youtube_url: '',
    bio: ''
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
          fetch(`${API}/influencer/profile`, opts),
          fetch(`${API}/referral/stats`, opts)
        ]);
        if (profileRes.ok) {
          const data = await profileRes.json();
          setProfile({
            profile_picture: data.profile_picture || '',
            display_name: data.display_name || '',
            facebook_url: data.facebook_url || '',
            instagram_url: data.instagram_url || '',
            tiktok_url: data.tiktok_url || '',
            youtube_url: data.youtube_url || '',
            bio: data.bio || '',
            categories: data.categories || [],
            verification_status: data.verification_status,
            follower_tier: data.follower_tier,
            verified_platforms: data.verified_platforms || []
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

  const [pendingFile, setPendingFile] = useState(null);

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

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }
    
    try {
      const compressed = await compressImage(file);
      const compressedFile = new File([compressed], (file.name || 'upload').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
      setPendingFile(compressedFile);
      setProfile(prev => ({ ...prev, profile_picture: URL.createObjectURL(compressed) }));
    } catch {
      toast.error('Failed to process image');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let pictureUrl = profile.profile_picture;
      
      // Upload new image file if pending
      if (pendingFile) {
        const formData = new FormData();
        formData.append('file', pendingFile);
        const uploadRes = await fetch(`${API}/upload/image`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
          body: formData
        });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          pictureUrl = uploadData.url;
          setPendingFile(null);
        } else {
          toast.error('Failed to upload image');
          setSaving(false);
          return;
        }
      }
      
      // Don't send base64 data URLs to the profile endpoint
      const profilePicToSave = pictureUrl && pictureUrl.startsWith('data:') ? null : (pictureUrl || null);
      
      const res = await fetch(`${API}/influencer/profile`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        credentials: 'include',
        body: JSON.stringify({
          profile_picture: profilePicToSave,
          display_name: profile.display_name || null,
          facebook_url: profile.facebook_url || null,
          instagram_url: profile.instagram_url || null,
          tiktok_url: profile.tiktok_url || null,
          youtube_url: profile.youtube_url || null,
          bio: profile.bio || null,
          categories: profile.categories || []
        })
      });

      if (res.ok) {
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

  const getStatusIcon = (status) => {
    if (status === 'verified') return <CheckCircle2 className="w-5 h-5 text-green-600" />;
    if (status === 'rejected') return <AlertCircle className="w-5 h-5 text-red-600" />;
    return <AlertCircle className="w-5 h-5 text-yellow-600" />;
  };

  const getStatusBadge = (status) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      verified: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800'
    };
    return styles[status] || styles.pending;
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
      <div className="space-y-6" data-testid="influencer-profile">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Profile Settings
          </h1>
          <p className="text-zinc-500 mt-1">Connect your social profiles and manage your account.</p>
        </div>

        {/* Verification Status Card */}
        <Card className="border-zinc-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                {getStatusIcon(profile.verification_status)}
                <div>
                  <h3 className="font-semibold text-zinc-900">Verification Status</h3>
                  <p className="text-sm text-zinc-500">
                    {profile.verification_status === 'verified' 
                      ? `You're a verified ${profile.follower_tier} influencer`
                      : profile.verification_status === 'rejected'
                      ? 'Your verification was rejected. Please update your profiles.'
                      : 'Your profile is pending review by our team'}
                  </p>
                </div>
              </div>
              <Badge className={getStatusBadge(profile.verification_status)}>
                {profile.verification_status || 'Pending'}
              </Badge>
            </div>

            {profile.verified_platforms?.length > 0 && (
              <div className="mt-4 pt-4 border-t border-zinc-100">
                <p className="text-sm text-zinc-600 mb-2">Verified Platforms:</p>
                <div className="flex gap-2">
                  {profile.verified_platforms.map(p => (
                    <Badge key={p} variant="outline" className="capitalize">{p}</Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Basic Info */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle>Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Profile Picture */}
            <div className="flex items-center gap-6">
              <div className="relative">
                <Avatar className="w-24 h-24 border-4 border-[#6C63FF]/20">
                  <AvatarImage src={profile.profile_picture?.startsWith('data:') ? profile.profile_picture : getUploadUrl(profile.profile_picture, API)} />
                  <AvatarFallback className="bg-[#6C63FF] text-white text-2xl">
                    {user?.name?.charAt(0)?.toUpperCase() || <User className="w-8 h-8" />}
                  </AvatarFallback>
                </Avatar>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 right-0 w-8 h-8 bg-[#6C63FF] rounded-full flex items-center justify-center text-white hover:bg-[#5952D4] transition-colors"
                  data-testid="upload-picture-btn"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageUpload}
                  accept="image/*"
                  className="hidden"
                />
              </div>
              <div>
                <h3 className="font-semibold text-zinc-900">Profile Picture</h3>
                <p className="text-sm text-zinc-500">Upload a photo to increase your visibility</p>
                <p className="text-xs text-zinc-400 mt-1">Max 2MB, JPG or PNG</p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label className="text-zinc-700">Display Name</Label>
                <Input 
                  value={profile.display_name}
                  onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
                  placeholder="Your public display name"
                  className="mt-1" 
                  data-testid="display-name-input"
                />
                <p className="text-xs text-zinc-400 mt-1">This name will be shown to brands</p>
              </div>
              <div>
                <Label className="text-zinc-700">Email</Label>
                <Input value={user?.email || ''} disabled className="mt-1 bg-zinc-50" />
              </div>
            </div>
            <div>
              <Label className="text-zinc-700">Bio</Label>
              <Textarea
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="Tell brands about yourself..."
                className="mt-1"
                rows={3}
                data-testid="bio-input"
              />
            </div>
          </CardContent>
        </Card>

        {/* Social Links */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle>Social Media Profiles</CardTitle>
            <p className="text-sm text-zinc-500">Add your social media links for verification</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              {/* Facebook */}
              <div>
                <Label className="text-zinc-700 flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-blue-600 flex items-center justify-center">
                    <Facebook className="w-4 h-4 text-white" />
                  </div>
                  Facebook Profile/Page URL
                </Label>
                <Input
                  value={profile.facebook_url}
                  onChange={(e) => setProfile({ ...profile, facebook_url: e.target.value })}
                  placeholder="https://facebook.com/yourprofile"
                  className="mt-1"
                  data-testid="facebook-url-input"
                />
              </div>

              {/* Instagram */}
              <div>
                <Label className="text-zinc-700 flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400 flex items-center justify-center">
                    <Instagram className="w-4 h-4 text-white" />
                  </div>
                  Instagram Profile URL
                </Label>
                <Input
                  value={profile.instagram_url}
                  onChange={(e) => setProfile({ ...profile, instagram_url: e.target.value })}
                  placeholder="https://instagram.com/yourprofile"
                  className="mt-1"
                  data-testid="instagram-url-input"
                />
              </div>

              {/* TikTok */}
              <div>
                <Label className="text-zinc-700 flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-black flex items-center justify-center text-white">
                    <TikTokIcon />
                  </div>
                  TikTok Profile URL
                </Label>
                <Input
                  value={profile.tiktok_url}
                  onChange={(e) => setProfile({ ...profile, tiktok_url: e.target.value })}
                  placeholder="https://tiktok.com/@yourprofile"
                  className="mt-1"
                  data-testid="tiktok-url-input"
                />
              </div>

              {/* YouTube */}
              <div>
                <Label className="text-zinc-700 flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-red-600 flex items-center justify-center">
                    <Youtube className="w-4 h-4 text-white" />
                  </div>
                  YouTube Channel URL
                </Label>
                <Input
                  value={profile.youtube_url}
                  onChange={(e) => setProfile({ ...profile, youtube_url: e.target.value })}
                  placeholder="https://youtube.com/@yourchannel"
                  className="mt-1"
                  data-testid="youtube-url-input"
                />
              </div>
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

        {/* Categories / Niche */}
        <Card className="border-zinc-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Hash className="w-5 h-5 text-[#00D2FF]" />
              Your Niche / Expertise
            </CardTitle>
            <p className="text-sm text-zinc-500">Select up to 5 categories that match your content</p>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2" data-testid="categories-picker">
              {CATEGORIES.map(cat => {
                const selected = profile.categories?.includes(cat);
                return (
                  <Badge
                    key={cat}
                    variant={selected ? 'default' : 'outline'}
                    className={`cursor-pointer text-sm px-3 py-1 ${
                      selected 
                        ? 'bg-[#6C63FF] text-white hover:bg-[#5952D4]' 
                        : 'hover:bg-zinc-100'
                    }`}
                    onClick={() => {
                      const cats = profile.categories || [];
                      if (selected) {
                        setProfile({ ...profile, categories: cats.filter(c => c !== cat) });
                      } else if (cats.length < 5) {
                        setProfile({ ...profile, categories: [...cats, cat] });
                      } else {
                        toast.error('Max 5 categories');
                      }
                    }}
                    data-testid={`cat-${cat.toLowerCase()}`}
                  >
                    #{cat}
                  </Badge>
                );
              })}
            </div>
            <p className="text-xs text-zinc-400 mt-2">{profile.categories?.length || 0}/5 selected</p>
          </CardContent>
        </Card>

        {/* Referral Link */}
        {referralStats && (
          <Card className="border-zinc-200 border-l-4 border-l-[#6C63FF]" data-testid="profile-referral-section">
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
                  <code className="text-xl font-bold text-[#6C63FF] tracking-wider" data-testid="profile-referral-code">
                    {referralStats.referral_code}
                  </code>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(referralStats.referral_code);
                      toast.success('Referral code copied!');
                    }}
                    data-testid="profile-copy-code"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="p-4 bg-zinc-50 rounded-xl">
                <p className="text-sm text-zinc-600 mb-2">Your Referral Link</p>
                <div className="flex items-center gap-2">
                  <code className="text-sm text-[#6C63FF] break-all flex-1" data-testid="profile-referral-link">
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
                    data-testid="profile-copy-link"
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
        <Card className="border-zinc-200 border-l-4 border-l-[#00D2FF]" data-testid="portfolio-link-section">
          <CardContent className="p-6">
            <h3 className="font-semibold text-zinc-900 mb-2 flex items-center gap-2">
              <ExternalLink className="w-5 h-5 text-[#00D2FF]" />
              Your Public Portfolio
            </h3>
            <p className="text-sm text-zinc-500 mb-3">Share this link on social media to attract brands!</p>
            <div className="flex items-center gap-2">
              <code className="text-sm text-[#00D2FF] bg-[#00D2FF]/5 px-3 py-2 rounded-lg flex-1 break-all" data-testid="portfolio-url">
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
                data-testid="copy-portfolio-link"
              >
                <Copy className="w-4 h-4 mr-1" /> Copy
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Verification Info */}
        <Card className="border-zinc-200 bg-[#6C63FF]/5">
          <CardContent className="p-6">
            <h3 className="font-semibold text-zinc-900 mb-2">How Verification Works</h3>
            <ul className="text-sm text-zinc-600 space-y-2">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#6C63FF] text-white text-xs flex items-center justify-center mt-0.5">1</span>
                Add your social media profile links above
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#6C63FF] text-white text-xs flex items-center justify-center mt-0.5">2</span>
                Our team will verify your follower count and engagement
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#6C63FF] text-white text-xs flex items-center justify-center mt-0.5">3</span>
                Once verified, you'll be assigned a tier (1k+, 5k+, 10k+, 50k+, 100k+)
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#6C63FF] text-white text-xs flex items-center justify-center mt-0.5">4</span>
                Access exclusive campaigns matching your tier level!
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default InfluencerProfile;

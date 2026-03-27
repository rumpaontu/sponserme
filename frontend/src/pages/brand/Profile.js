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
import { Camera, Building2, Globe, Save, Image } from 'lucide-react';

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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch(`${API}/brand/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setProfile({
            profile_picture: data.profile_picture || '',
            company_name: data.company_name || '',
            brand_tagline: data.brand_tagline || '',
            website: data.website || '',
            logo_url: data.logo_url || '',
            description: data.description || ''
          });
        }
      } catch (err) {
        console.error('Failed to fetch profile:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [API, token]);

  const handleImageUpload = (e, field) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be less than 2MB');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = () => {
      setProfile({ ...profile, [field]: reader.result });
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!profile.company_name) {
      toast.error('Company name is required');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${API}/brand/profile`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({
          profile_picture: profile.profile_picture || null,
          company_name: profile.company_name,
          brand_tagline: profile.brand_tagline || null,
          website: profile.website || null,
          logo_url: profile.logo_url || null,
          description: profile.description || null
        })
      });

      if (res.ok) {
        toast.success('Profile updated successfully!');
      } else {
        throw new Error('Failed to update profile');
      }
    } catch (err) {
      toast.error('Failed to save profile');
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
                    <AvatarImage src={profile.profile_picture} />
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
                      <img src={profile.logo_url} alt="Brand Logo" className="w-full h-full object-cover" />
                    ) : (
                      <Image className="w-8 h-8 text-zinc-400" />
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

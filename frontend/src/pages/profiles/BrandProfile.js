import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  Building2, 
  Globe, 
  Calendar, 
  Megaphone, 
  Users, 
  DollarSign,
  CheckCircle2,
  ArrowLeft,
  ExternalLink
} from 'lucide-react';

const BrandPublicProfile = () => {
  const { userId } = useParams();
  const { token, API, user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch(`${API}/profile/brand/${userId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) setProfile(await res.json());
      } catch (err) {
        console.error('Failed to fetch brand profile:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [API, token, userId]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-[#6C63FF] border-t-transparent rounded-full animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  if (!profile) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-zinc-900">Brand not found</h2>
          <Link to={user?.role === 'brand' ? '/brand' : '/influencer/tasks'}>
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const backPath = user?.role === 'brand' ? '/brand' : '/influencer/tasks';

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6" data-testid="brand-public-profile">
        <Link to={backPath}>
          <Button variant="ghost" className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        </Link>

        {/* Header Card */}
        <Card className="border-zinc-200 overflow-hidden">
          <div className="h-24 bg-gradient-to-r from-[#6C63FF] to-[#00D2FF]" />
          <CardContent className="pt-0 relative">
            <div className="flex flex-col md:flex-row md:items-end gap-4 -mt-12">
              <Avatar className="w-24 h-24 border-4 border-white shadow-lg">
                <AvatarImage src={profile.profile_picture || profile.logo_url} />
                <AvatarFallback className="bg-[#6C63FF] text-white text-2xl">
                  {profile.company_name?.charAt(0) || <Building2 className="w-10 h-10" />}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 pb-4">
                <h1 className="text-2xl font-bold text-zinc-900">{profile.company_name || profile.name}</h1>
                {profile.brand_tagline && (
                  <p className="text-zinc-600 mt-1">{profile.brand_tagline}</p>
                )}
                <div className="flex items-center gap-4 mt-2 text-sm text-zinc-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    Joined {new Date(profile.member_since).toLocaleDateString()}
                  </span>
                  {profile.website && (
                    <a 
                      href={profile.website} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[#6C63FF] hover:underline"
                    >
                      <Globe className="w-4 h-4" />
                      Website
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
            {profile.description && (
              <p className="text-zinc-600 mt-4 pt-4 border-t">{profile.description}</p>
            )}
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <Megaphone className="w-8 h-8 text-[#6C63FF] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">{profile.stats.total_campaigns}</p>
              <p className="text-sm text-zinc-500">Total Campaigns</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#10B981] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">{profile.stats.completed_campaigns}</p>
              <p className="text-sm text-zinc-500">Completed</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <Users className="w-8 h-8 text-[#00D2FF] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">{profile.stats.total_influencers_hired}</p>
              <p className="text-sm text-zinc-500">Influencers Hired</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <DollarSign className="w-8 h-8 text-[#F59E0B] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">৳{profile.stats.total_budget_spent.toFixed(0)}</p>
              <p className="text-sm text-zinc-500">Total Spent</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <Megaphone className="w-8 h-8 text-[#10B981] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">{profile.stats.active_campaigns}</p>
              <p className="text-sm text-zinc-500">Active Campaigns</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#6C63FF] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">{profile.stats.approved_submissions}</p>
              <p className="text-sm text-zinc-500">Approved Tasks</p>
            </CardContent>
          </Card>
        </div>

        {/* Trust Badge */}
        <Card className="border-zinc-200 bg-[#6C63FF]/5">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#6C63FF]/20 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-[#6C63FF]" />
              </div>
              <div>
                <h3 className="font-semibold text-zinc-900">Verified Brand</h3>
                <p className="text-sm text-zinc-600">
                  This brand has completed {profile.stats.completed_campaigns} campaigns and paid {profile.stats.approved_submissions} influencers.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default BrandPublicProfile;

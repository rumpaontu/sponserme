import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  User,
  CheckCircle2, 
  ArrowLeft,
  ExternalLink,
  Calendar,
  Target,
  TrendingUp,
  Award,
  BarChart3,
  Facebook,
  Instagram,
  Youtube
} from 'lucide-react';

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const socialConfig = {
  facebook: { icon: Facebook, color: 'bg-blue-600 hover:bg-blue-700', label: 'Facebook' },
  instagram: { icon: Instagram, color: 'bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400 hover:opacity-90', label: 'Instagram' },
  youtube: { icon: Youtube, color: 'bg-red-600 hover:bg-red-700', label: 'YouTube' },
  tiktok: { icon: () => <TikTokIcon />, color: 'bg-black hover:bg-zinc-800', label: 'TikTok' }
};

const InfluencerPublicProfile = () => {
  const { userId } = useParams();
  const { token, API, user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await fetch(`${API}/profile/influencer/${userId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) setProfile(await res.json());
      } catch (err) {
        console.error('Failed to fetch influencer profile:', err);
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
          <h2 className="text-xl font-semibold text-zinc-900">Influencer not found</h2>
          <Link to={user?.role === 'brand' ? '/brand/campaigns' : '/influencer/tasks'}>
            <Button variant="outline" className="mt-4" data-testid="back-btn">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const backPath = user?.role === 'brand' ? '/brand/campaigns' : '/influencer/tasks';
  const socialLinks = Object.entries(profile.social_links || {}).filter(([, url]) => url);

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6" data-testid="influencer-public-profile">
        <Link to={backPath}>
          <Button variant="ghost" className="mb-4" data-testid="back-nav-btn">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        </Link>

        {/* Header Card */}
        <Card className="border-zinc-200 overflow-hidden">
          <div className="h-24 bg-gradient-to-r from-[#00D2FF] to-[#6C63FF]" />
          <CardContent className="pt-0 relative">
            <div className="flex flex-col md:flex-row md:items-end gap-4 -mt-12">
              <Avatar className="w-24 h-24 border-4 border-white shadow-lg">
                <AvatarImage src={profile.profile_picture} />
                <AvatarFallback className="bg-[#00D2FF] text-white text-2xl">
                  {(profile.display_name || profile.name)?.charAt(0) || <User className="w-10 h-10" />}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 pb-4">
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-zinc-900">
                    {profile.display_name || profile.name}
                  </h1>
                  {profile.verification_status === 'verified' && (
                    <CheckCircle2 className="w-5 h-5 text-[#6C63FF]" />
                  )}
                </div>
                {profile.bio && (
                  <p className="text-zinc-600 mt-1">{profile.bio}</p>
                )}
                <div className="flex items-center gap-4 mt-2 text-sm text-zinc-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    Joined {new Date(profile.member_since).toLocaleDateString()}
                  </span>
                  {profile.follower_tier && (
                    <Badge
                      className="text-white border-0"
                      style={{ backgroundColor: profile.tier_color || '#6C63FF' }}
                    >
                      {profile.tier_label || `${profile.follower_tier} followers`}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Social Links */}
        {socialLinks.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {socialLinks.map(([platform, url]) => {
              const config = socialConfig[platform];
              if (!config) return null;
              const Icon = config.icon;
              return (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-sm font-medium transition-all ${config.color}`}
                  data-testid={`social-link-${platform}`}
                >
                  <Icon className="w-4 h-4" />
                  {config.label}
                  <ExternalLink className="w-3 h-3" />
                </a>
              );
            })}
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#10B981] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">{profile.stats.total_tasks_completed}</p>
              <p className="text-sm text-zinc-500">Tasks Completed</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <Target className="w-8 h-8 text-[#6C63FF] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">{profile.stats.total_submissions}</p>
              <p className="text-sm text-zinc-500">Total Submissions</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <BarChart3 className="w-8 h-8 text-[#00D2FF] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">{profile.stats.success_rate}%</p>
              <p className="text-sm text-zinc-500">Success Rate</p>
            </CardContent>
          </Card>
          <Card className="border-zinc-200">
            <CardContent className="p-6 text-center">
              <TrendingUp className="w-8 h-8 text-[#F59E0B] mx-auto mb-2" />
              <p className="text-3xl font-bold text-zinc-900">৳{profile.stats.total_earned.toFixed(0)}</p>
              <p className="text-sm text-zinc-500">Total Earned</p>
            </CardContent>
          </Card>
        </div>

        {/* Verified Platforms */}
        {profile.verified_platforms?.length > 0 && (
          <Card className="border-zinc-200">
            <CardContent className="p-6">
              <h3 className="font-semibold text-zinc-900 mb-3 flex items-center gap-2">
                <Award className="w-5 h-5 text-[#6C63FF]" />
                Verified Platforms
              </h3>
              <div className="flex flex-wrap gap-2">
                {profile.verified_platforms.map(p => (
                  <Badge key={p} className="bg-[#6C63FF]/10 text-[#6C63FF] capitalize px-3 py-1">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    {p}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Trust Badge */}
        <Card className="border-zinc-200 bg-[#00D2FF]/5">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#00D2FF]/20 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-[#00D2FF]" />
              </div>
              <div>
                <h3 className="font-semibold text-zinc-900">
                  {profile.verification_status === 'verified' ? 'Verified Influencer' : 'Pending Verification'}
                </h3>
                <p className="text-sm text-zinc-600">
                  This influencer has completed {profile.stats.total_tasks_completed} tasks with a {profile.stats.success_rate}% success rate.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default InfluencerPublicProfile;

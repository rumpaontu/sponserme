import React, { useEffect, useState } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import { 
  Wallet, 
  ListTodo, 
  CheckCircle2, 
  Clock, 
  TrendingUp,
  ArrowRight,
  AlertCircle
} from 'lucide-react';

const InfluencerDashboard = () => {
  const { user, token, API } = useAuth();
  const [profile, setProfile] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        
        const [profileRes, walletRes, submissionsRes, tasksRes] = await Promise.all([
          fetch(`${API}/influencer/profile`, { headers }),
          fetch(`${API}/wallet`, { headers }),
          fetch(`${API}/influencer/submissions`, { headers }),
          fetch(`${API}/influencer/tasks`, { headers })
        ]);

        if (profileRes.ok) setProfile(await profileRes.json());
        if (walletRes.ok) setWallet(await walletRes.json());
        if (submissionsRes.ok) setSubmissions(await submissionsRes.json());
        if (tasksRes.ok) {
          const data = await tasksRes.json();
          setTasks(data.tasks || []);
        }
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [API, token]);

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
      label: 'Wallet Balance', 
      value: `৳${wallet?.balance?.toFixed(2) || '0.00'}`, 
      icon: Wallet,
      color: 'text-[#10B981]',
      bg: 'bg-[#10B981]/10'
    },
    { 
      label: 'Total Earned', 
      value: `৳${wallet?.total_earned?.toFixed(2) || '0.00'}`, 
      icon: TrendingUp,
      color: 'text-[#6C63FF]',
      bg: 'bg-[#6C63FF]/10'
    },
    { 
      label: 'Active Tasks', 
      value: tasks.length, 
      icon: ListTodo,
      color: 'text-[#00D2FF]',
      bg: 'bg-[#00D2FF]/10'
    },
    { 
      label: 'Completed', 
      value: submissions.filter(s => s.status === 'approved').length, 
      icon: CheckCircle2,
      color: 'text-[#F59E0B]',
      bg: 'bg-[#F59E0B]/10'
    }
  ];

  const getStatusBadge = (status) => {
    const styles = {
      pending: 'bg-yellow-100 text-yellow-800',
      verified: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800'
    };
    return styles[status] || styles.pending;
  };

  return (
    <DashboardLayout>
      <div className="space-y-8" data-testid="influencer-dashboard">
        {/* Welcome Section */}
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Welcome back, {user?.name?.split(' ')[0]}!
          </h1>
          <p className="text-zinc-500 mt-1">Here's what's happening with your account.</p>
        </div>

        {/* Verification Alert */}
        {profile?.verification_status !== 'verified' && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-600 mt-0.5" />
            <div>
              <h3 className="font-semibold text-yellow-800">Profile Verification Required</h3>
              <p className="text-sm text-yellow-700 mt-1">
                {profile?.verification_status === 'rejected' 
                  ? 'Your profile verification was rejected. Please update your information and try again.'
                  : 'Your profile is pending verification. Complete your profile to access campaigns.'}
              </p>
              <Link to="/influencer/profile">
                <Button size="sm" className="mt-3 bg-yellow-600 hover:bg-yellow-700">
                  Complete Profile
                </Button>
              </Link>
            </div>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <Card key={i} className="border-zinc-200" data-testid={`stat-${stat.label.toLowerCase().replace(' ', '-')}`}>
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

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Verification Status */}
          <Card className="border-zinc-200">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg font-semibold">Verification Status</CardTitle>
              <Badge className={getStatusBadge(profile?.verification_status)}>
                {profile?.verification_status || 'Pending'}
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between py-2 border-b border-zinc-100">
                  <span className="text-zinc-600">Tier Level</span>
                  <span className="font-medium">{profile?.follower_tier || 'Not Verified'}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-zinc-600">Platforms</span>
                  <div className="flex gap-2">
                    {profile?.verified_platforms?.length > 0 
                      ? profile.verified_platforms.map(p => (
                          <Badge key={p} variant="outline" className="capitalize">{p}</Badge>
                        ))
                      : <span className="text-zinc-400 text-sm">None verified</span>
                    }
                  </div>
                </div>
                <Link to="/influencer/profile">
                  <Button variant="outline" className="w-full mt-2">
                    Update Profile <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Recent Submissions */}
          <Card className="border-zinc-200">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg font-semibold">Recent Submissions</CardTitle>
              <Link to="/influencer/tasks">
                <Button variant="ghost" size="sm">View All</Button>
              </Link>
            </CardHeader>
            <CardContent>
              {submissions.length === 0 ? (
                <div className="text-center py-8 text-zinc-500">
                  <Clock className="w-12 h-12 mx-auto mb-3 text-zinc-300" />
                  <p>No submissions yet</p>
                  <Link to="/influencer/tasks">
                    <Button size="sm" className="mt-3 bg-[#6C63FF] hover:bg-[#5952D4]">
                      Browse Tasks
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {submissions.slice(0, 4).map((sub) => (
                    <div key={sub.submission_id} className="flex items-center justify-between p-3 bg-zinc-50 rounded-lg">
                      <div>
                        <p className="font-medium text-zinc-900 text-sm">{sub.campaign_id}</p>
                        <p className="text-xs text-zinc-500">
                          {new Date(sub.submitted_at).toLocaleDateString()}
                        </p>
                      </div>
                      <Badge className={getStatusBadge(sub.status)}>{sub.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Available Tasks Preview */}
        {profile?.verification_status === 'verified' && tasks.length > 0 && (
          <Card className="border-zinc-200">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg font-semibold">Available Tasks for You</CardTitle>
              <Link to="/influencer/tasks">
                <Button variant="ghost" size="sm">View All Tasks</Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {tasks.slice(0, 3).map((task) => (
                  <div key={task.campaign_id} className="p-4 border border-zinc-200 rounded-xl hover:border-[#6C63FF] transition-colors">
                    <h4 className="font-semibold text-zinc-900">{task.title}</h4>
                    <p className="text-sm text-zinc-500 mt-1 line-clamp-2">{task.description}</p>
                    <div className="flex items-center justify-between mt-3">
                      <Badge variant="outline">{task.payment_model === 'fixed' ? `৳${task.fixed_pay_amount}` : `${task.commission_percentage}% Commission`}</Badge>
                      <span className="text-xs text-zinc-400">{task.slots_available - task.slots_filled} slots</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default InfluencerDashboard;

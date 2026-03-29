import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/App';
import { toast } from 'sonner';
import { Sparkles, Mail, Lock, User, ArrowLeft, Gift, Shield } from 'lucide-react';

const Register = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { register, loginWithGoogle, user } = useAuth();
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: searchParams.get('role') || 'influencer',
    referral_code: searchParams.get('ref') || '',
    security_question: '',
    security_answer: ''
  });
  const [loading, setLoading] = useState(false);

  // Redirect if already logged in
  React.useEffect(() => {
    if (user) {
      const path = user.role === 'admin' ? '/admin' : user.role === 'brand' ? '/brand' : '/influencer';
      navigate(path, { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const userData = await register(formData.email, formData.password, formData.name, formData.role, formData.referral_code, formData.security_question, formData.security_answer);
      toast.success('Account created successfully!');
      const path = userData.role === 'brand' ? '/brand' : '/influencer/profile';
      navigate(path);
    } catch (err) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex">
      {/* Left Panel - Form */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:px-20 py-12">
        <div className="max-w-md w-full mx-auto">
          <Link to="/" className="inline-flex items-center gap-2 text-zinc-500 hover:text-zinc-700 mb-8">
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </Link>

          <div className="flex items-center gap-2 mb-8">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#6C63FF] to-[#00D2FF] flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              SponsorMe
            </span>
          </div>

          <h1 className="text-3xl font-bold text-zinc-900 mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Create your account
          </h1>
          <p className="text-zinc-600 mb-8">
            Join the platform and start your journey
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <Label className="text-zinc-700 mb-3 block">I am a...</Label>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, role: 'influencer' })}
                  className={`flex-1 flex flex-col items-center justify-center rounded-xl border-2 p-4 cursor-pointer transition-all ${
                    formData.role === 'influencer' 
                      ? 'border-[#6C63FF] bg-[#6C63FF]/5' 
                      : 'border-zinc-200 hover:border-[#6C63FF]'
                  }`}
                  data-testid="role-influencer"
                >
                  <span className="text-2xl mb-1">🎯</span>
                  <span className="font-medium text-zinc-900">Influencer</span>
                  <span className="text-xs text-zinc-500">Earn from brands</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, role: 'brand' })}
                  className={`flex-1 flex flex-col items-center justify-center rounded-xl border-2 p-4 cursor-pointer transition-all ${
                    formData.role === 'brand' 
                      ? 'border-[#6C63FF] bg-[#6C63FF]/5' 
                      : 'border-zinc-200 hover:border-[#6C63FF]'
                  }`}
                  data-testid="role-brand"
                >
                  <span className="text-2xl mb-1">🏢</span>
                  <span className="font-medium text-zinc-900">Brand</span>
                  <span className="text-xs text-zinc-500">Find creators</span>
                </button>
              </div>
            </div>

            <div>
              <Label htmlFor="name" className="text-zinc-700">Full Name</Label>
              <div className="relative mt-1">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <Input
                  id="name"
                  type="text"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="pl-10 h-11"
                  data-testid="register-name-input"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="email" className="text-zinc-700">Email</Label>
              <div className="relative mt-1">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="pl-10 h-11"
                  data-testid="register-email-input"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="password" className="text-zinc-700">Password</Label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="pl-10 h-11"
                  data-testid="register-password-input"
                  required
                  minLength={6}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="referral_code" className="text-zinc-700">Referral Code (Optional)</Label>
              <div className="relative mt-1">
                <Gift className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                <Input
                  id="referral_code"
                  type="text"
                  placeholder="e.g. REF12345678"
                  value={formData.referral_code}
                  onChange={(e) => setFormData({ ...formData, referral_code: e.target.value.toUpperCase() })}
                  className="pl-10 h-11"
                  data-testid="register-referral-input"
                />
              </div>
              <p className="text-xs text-zinc-400 mt-1">Got a referral code? Enter it to support your friend!</p>
            </div>

            <div>
              <Label htmlFor="security_question" className="text-zinc-700">Security Question (For Password Reset)</Label>
              <select
                id="security_question"
                value={formData.security_question}
                onChange={(e) => setFormData({ ...formData, security_question: e.target.value })}
                className="w-full mt-1 h-11 rounded-md border border-zinc-200 px-3 text-sm bg-white"
                data-testid="register-security-question"
              >
                <option value="">Select a question...</option>
                <option value="What is your pet's name?">What is your pet's name?</option>
                <option value="What city were you born in?">What city were you born in?</option>
                <option value="What is your favorite food?">What is your favorite food?</option>
                <option value="What is your mother's maiden name?">What is your mother's maiden name?</option>
                <option value="What was your first school name?">What was your first school name?</option>
              </select>
            </div>

            {formData.security_question && (
              <div>
                <Label htmlFor="security_answer" className="text-zinc-700">Your Answer</Label>
                <div className="relative mt-1">
                  <Shield className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                  <Input
                    id="security_answer"
                    type="text"
                    placeholder="Your answer"
                    value={formData.security_answer}
                    onChange={(e) => setFormData({ ...formData, security_answer: e.target.value })}
                    className="pl-10 h-11"
                    data-testid="register-security-answer"
                  />
                </div>
              </div>
            )}

            <Button 
              type="submit" 
              className="w-full h-11 bg-[#6C63FF] hover:bg-[#5952D4]"
              disabled={loading}
              data-testid="register-submit-btn"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-zinc-500">or continue with</span>
            </div>
          </div>

          <Button 
            variant="outline" 
            className="w-full h-11 border-zinc-300"
            onClick={loginWithGoogle}
            data-testid="google-register-btn"
          >
            <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </Button>

          <p className="text-center text-sm text-zinc-600 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-[#6C63FF] hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      {/* Right Panel - Image */}
      <div className="hidden lg:block lg:w-1/2 bg-zinc-100">
        <div className="h-full flex items-center justify-center p-12">
          <div className="max-w-lg">
            <img 
              src="https://images.pexels.com/photos/6091284/pexels-photo-6091284.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
              alt="Target illustration"
              className="rounded-2xl shadow-2xl"
            />
            <div className="mt-8 text-center">
              <h3 className="text-xl font-semibold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                Targeted Campaigns
              </h3>
              <p className="text-zinc-600 mt-2">
                Reach the right audience with precision targeting
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;

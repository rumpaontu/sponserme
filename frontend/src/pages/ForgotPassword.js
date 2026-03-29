import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Sparkles, Mail, Shield, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react';

const ForgotPassword = () => {
  const { API } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: email, 2: answer, 3: new password, 4: success
  const [email, setEmail] = useState('');
  const [userId, setUserId] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCheckEmail = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/forgot-password/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setQuestion(data.security_question);
      setUserId(data.user_id);
      setStep(2);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAnswer = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/forgot-password/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, answer })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setResetToken(data.reset_token);
      setStep(3);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (newPassword.length < 4) {
      toast.error('Password must be at least 4 characters');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API}/auth/forgot-password/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset_token: resetToken, new_password: newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setStep(4);
      toast.success('Password reset successful!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-zinc-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6C63FF] to-[#00D2FF] flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
              SponsorMe
            </span>
          </Link>
        </div>

        <Card className="border-zinc-200 shadow-lg" data-testid="forgot-password-card">
          <CardHeader>
            <CardTitle className="text-center">
              {step === 4 ? 'Password Reset!' : 'Reset Password'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* Step 1: Email */}
            {step === 1 && (
              <form onSubmit={handleCheckEmail} className="space-y-4">
                <p className="text-sm text-zinc-500 text-center">Enter your email to find your account</p>
                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="pl-10 h-11"
                      required
                      data-testid="forgot-email-input"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full h-11 bg-[#6C63FF] hover:bg-[#5952D4]"
                  disabled={loading}
                  data-testid="forgot-check-btn"
                >
                  {loading ? 'Checking...' : 'Continue'}
                </Button>
              </form>
            )}

            {/* Step 2: Security Question */}
            {step === 2 && (
              <form onSubmit={handleVerifyAnswer} className="space-y-4">
                <div className="p-3 bg-[#6C63FF]/5 rounded-xl">
                  <p className="text-sm font-medium text-[#6C63FF]">Security Question:</p>
                  <p className="text-sm text-zinc-700 mt-1">{question}</p>
                </div>
                <div>
                  <Label htmlFor="answer">Your Answer</Label>
                  <div className="relative mt-1">
                    <Shield className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                    <Input
                      id="answer"
                      type="text"
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      placeholder="Your answer"
                      className="pl-10 h-11"
                      required
                      data-testid="forgot-answer-input"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full h-11 bg-[#6C63FF] hover:bg-[#5952D4]"
                  disabled={loading}
                  data-testid="forgot-verify-btn"
                >
                  {loading ? 'Verifying...' : 'Verify Answer'}
                </Button>
              </form>
            )}

            {/* Step 3: New Password */}
            {step === 3 && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-sm text-zinc-500 text-center">Create your new password</p>
                <div>
                  <Label htmlFor="new_password">New Password</Label>
                  <div className="relative mt-1">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                    <Input
                      id="new_password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password"
                      className="pl-10 h-11"
                      required
                      data-testid="forgot-new-password-input"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="confirm_password">Confirm Password</Label>
                  <div className="relative mt-1">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                    <Input
                      id="confirm_password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className="pl-10 h-11"
                      required
                      data-testid="forgot-confirm-password-input"
                    />
                  </div>
                </div>
                <Button
                  type="submit"
                  className="w-full h-11 bg-[#6C63FF] hover:bg-[#5952D4]"
                  disabled={loading}
                  data-testid="forgot-reset-btn"
                >
                  {loading ? 'Resetting...' : 'Reset Password'}
                </Button>
              </form>
            )}

            {/* Step 4: Success */}
            {step === 4 && (
              <div className="text-center space-y-4 py-4">
                <CheckCircle2 className="w-16 h-16 text-[#10B981] mx-auto" />
                <p className="text-zinc-700">Your password has been reset successfully!</p>
                <Button
                  onClick={() => navigate('/login')}
                  className="w-full h-11 bg-[#6C63FF] hover:bg-[#5952D4]"
                  data-testid="forgot-go-login-btn"
                >
                  Go to Login
                </Button>
              </div>
            )}

            {step !== 4 && (
              <div className="text-center mt-4">
                <Link to="/login" className="text-sm text-[#6C63FF] hover:underline">
                  <ArrowLeft className="w-4 h-4 inline mr-1" />
                  Back to Login
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ForgotPassword;

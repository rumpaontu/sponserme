import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/App';
import LiveStatsBanner from '@/components/LiveStatsBanner';
import { 
  Sparkles, 
  TrendingUp, 
  Users, 
  Banknote, 
  Target, 
  Shield, 
  ArrowRight,
  Facebook,
  Instagram,
  Youtube,
  CheckCircle2,
  Menu,
  X
} from 'lucide-react';

const TikTokIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

const Landing = () => {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [dynamicTiers, setDynamicTiers] = React.useState([]);

  React.useEffect(() => {
    fetch(`${process.env.REACT_APP_BACKEND_URL}/api/tiers`)
      .then(r => r.json())
      .then(setDynamicTiers)
      .catch(() => {});
  }, []);

  const features = [
    {
      icon: <Target className="w-6 h-6" />,
      title: "Targeted Campaigns",
      description: "Brands can select exact follower thresholds and platforms for maximum ROI."
    },
    {
      icon: <Shield className="w-6 h-6" />,
      title: "AI Verification",
      description: "Screenshot verification powered by AI ensures authentic engagement."
    },
    {
      icon: <Banknote className="w-6 h-6" />,
      title: "Dual Payment Models",
      description: "Choose between fixed pay per post or commission-based earnings."
    },
    {
      icon: <TrendingUp className="w-6 h-6" />,
      title: "Real-time Analytics",
      description: "Track clicks, conversions, and earnings in your personalized dashboard."
    }
  ];

  const platforms = [
    { name: "Facebook", icon: <Facebook className="w-5 h-5" />, color: "bg-blue-600" },
    { name: "Instagram", icon: <Instagram className="w-5 h-5" />, color: "bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400" },
    { name: "TikTok", icon: <TikTokIcon />, color: "bg-black" },
    { name: "YouTube", icon: <Youtube className="w-5 h-5" />, color: "bg-red-600" }
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 glass border-b border-zinc-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2" data-testid="logo-link">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6C63FF] to-[#00D2FF] flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                SponsorMe
              </span>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-zinc-600 hover:text-zinc-900 transition-colors text-sm font-medium">Features</a>
              <a href="#platforms" className="text-zinc-600 hover:text-zinc-900 transition-colors text-sm font-medium">Platforms</a>
              <a href="#how-it-works" className="text-zinc-600 hover:text-zinc-900 transition-colors text-sm font-medium">How It Works</a>
            </nav>

            <div className="hidden md:flex items-center gap-3">
              {user ? (
                <Link to="/dashboard">
                  <Button data-testid="dashboard-btn" className="bg-[#6C63FF] hover:bg-[#5952D4]">
                    Go to Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/login">
                    <Button variant="ghost" data-testid="login-btn" className="text-zinc-700">Login</Button>
                  </Link>
                  <Link to="/register">
                    <Button data-testid="get-started-btn" className="bg-[#6C63FF] hover:bg-[#5952D4]">
                      Get Started
                    </Button>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile menu button */}
            <button 
              className="md:hidden p-2"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              data-testid="mobile-menu-toggle"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-zinc-100 px-4 py-4">
            <nav className="flex flex-col gap-4">
              <a href="#features" className="text-zinc-600 hover:text-zinc-900">Features</a>
              <a href="#platforms" className="text-zinc-600 hover:text-zinc-900">Platforms</a>
              <a href="#how-it-works" className="text-zinc-600 hover:text-zinc-900">How It Works</a>
              <div className="flex flex-col gap-2 pt-4 border-t border-zinc-100">
                {user ? (
                  <Link to="/dashboard">
                    <Button className="w-full bg-[#6C63FF] hover:bg-[#5952D4]">Dashboard</Button>
                  </Link>
                ) : (
                  <>
                    <Link to="/login"><Button variant="outline" className="w-full">Login</Button></Link>
                    <Link to="/register"><Button className="w-full bg-[#6C63FF] hover:bg-[#5952D4]">Get Started</Button></Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div className="animate-fade-in">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C63FF]/10 text-[#6C63FF] text-sm font-medium mb-6">
                <Sparkles className="w-4 h-4" />
                <span>Your Content, Our Sponsorship</span>
              </div>
              
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-zinc-900 leading-tight mb-6" style={{ fontFamily: 'Outfit, sans-serif' }}>
                Connect with <span className="gradient-text">Premium Brands</span> & Grow Your Influence
              </h1>
              
              <p className="text-lg text-zinc-600 mb-8 leading-relaxed max-w-lg">
                The ultimate platform for influencers and brands to collaborate. Get verified, 
                access exclusive campaigns, and earn through content creation.
              </p>

              <div className="flex flex-col sm:flex-row gap-4">
                <Link to="/register">
                  <Button 
                    data-testid="hero-cta-btn"
                    className="bg-[#6C63FF] hover:bg-[#5952D4] h-12 px-8 text-base"
                  >
                    Start Earning Today
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                </Link>
                <Link to="/register?role=brand">
                  <Button 
                    variant="outline" 
                    data-testid="brand-cta-btn"
                    className="h-12 px-8 text-base border-zinc-300 hover:border-[#6C63FF] hover:text-[#6C63FF]"
                  >
                    I'm a Brand
                  </Button>
                </Link>
              </div>

              {/* Trust badges */}
              <div className="flex items-center gap-6 mt-10 text-sm text-zinc-500">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  <span>AI Verified</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  <span>Secure Payments</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  <span>Real-time Tracking</span>
                </div>
              </div>
            </div>

            <div className="relative animate-fade-in stagger-2">
              <div className="relative z-10 rounded-2xl overflow-hidden shadow-2xl shadow-[#6C63FF]/20">
                <img 
                  src="https://images.pexels.com/photos/7676408/pexels-photo-7676408.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940"
                  alt="Content creator using smartphone"
                  className="w-full h-auto object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
              </div>
              
              {/* Floating cards */}
              <div className="absolute -left-4 top-1/4 bg-white rounded-xl shadow-lg p-4 animate-slide-in">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#10B981]/20 flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-[#10B981]" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500">Earnings Today</p>
                    <p className="font-bold text-zinc-900">৳1,240</p>
                  </div>
                </div>
              </div>

              <div className="absolute -right-4 bottom-1/4 bg-white rounded-xl shadow-lg p-4 animate-slide-in stagger-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#6C63FF]/20 flex items-center justify-center">
                    <Users className="w-5 h-5 text-[#6C63FF]" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500">Active Campaigns</p>
                    <p className="font-bold text-zinc-900">24</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Stats Banner */}
      <LiveStatsBanner />

      {/* Platforms Section */}
      <section id="platforms" className="py-20 bg-zinc-50 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-zinc-900 mb-4" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Multi-Platform Support
            </h2>
            <p className="text-zinc-600 max-w-2xl mx-auto">
              Connect all your social profiles and get verified across multiple platforms
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {platforms.map((platform, i) => (
              <div 
                key={platform.name}
                className="bg-white rounded-2xl p-6 text-center card-hover border border-zinc-200"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className={`w-14 h-14 rounded-xl ${platform.color} flex items-center justify-center text-white mx-auto mb-4`}>
                  {platform.icon}
                </div>
                <h3 className="font-semibold text-zinc-900">{platform.name}</h3>
              </div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <p className="text-sm text-zinc-500 mb-4">Verified Influencer Tiers</p>
            <div className="flex flex-wrap justify-center gap-3" data-testid="tier-badges-row">
              {dynamicTiers.map(tier => (
                <span
                  key={tier.tier_id}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold text-white shadow-sm"
                  style={{ backgroundColor: tier.color }}
                  data-testid={`tier-badge-${tier.tier_id}`}
                >
                  {tier.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-zinc-900 mb-4" style={{ fontFamily: 'Outfit, sans-serif' }}>
              Powerful Features for Success
            </h2>
            <p className="text-zinc-600 max-w-2xl mx-auto">
              Everything you need to manage campaigns and track earnings in one place
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, i) => (
              <div 
                key={feature.title}
                className="bg-white rounded-2xl p-6 border border-zinc-200 card-hover"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="w-12 h-12 rounded-xl bg-[#6C63FF]/10 flex items-center justify-center text-[#6C63FF] mb-4">
                  {feature.icon}
                </div>
                <h3 className="font-semibold text-zinc-900 mb-2">{feature.title}</h3>
                <p className="text-sm text-zinc-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-zinc-50 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-zinc-900 mb-4" style={{ fontFamily: 'Outfit, sans-serif' }}>
              How It Works
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: "01", title: "Sign Up & Connect", desc: "Create your account and link your social media profiles for verification." },
              { step: "02", title: "Get Verified", desc: "Our team reviews your profiles and assigns your verified tier based on followers." },
              { step: "03", title: "Start Earning", desc: "Browse matching campaigns, submit content, and earn through fixed pay or commissions." }
            ].map((item, i) => (
              <div key={item.step} className="text-center">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#6C63FF] to-[#00D2FF] flex items-center justify-center text-white text-xl font-bold mx-auto mb-4">
                  {item.step}
                </div>
                <h3 className="font-semibold text-zinc-900 mb-2 text-lg">{item.title}</h3>
                <p className="text-zinc-600 text-sm">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-zinc-900 mb-4" style={{ fontFamily: 'Outfit, sans-serif' }}>
            Ready to Monetize Your Influence?
          </h2>
          <p className="text-zinc-600 mb-8 max-w-xl mx-auto">
            Join thousands of creators earning through brand partnerships. Sign up today and start your journey.
          </p>
          <Link to="/register">
            <Button 
              data-testid="final-cta-btn"
              className="bg-[#6C63FF] hover:bg-[#5952D4] h-12 px-8 text-base"
            >
              Get Started Free
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-zinc-200 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#6C63FF] to-[#00D2FF] flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
                SponsorMe
              </span>
            </div>
            <p className="text-sm text-zinc-500">
              © 2024 SponsorMe. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;

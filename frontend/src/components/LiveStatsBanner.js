import React, { useEffect, useState } from 'react';
import CountUp from 'react-countup';
import { useInView } from 'react-intersection-observer';
import { Users, Building2, Megaphone, Banknote } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const StatCard = ({ icon, label, value, prefix, suffix, decimals = 0, inView }) => (
  <div className="flex items-center gap-3 sm:gap-4">
    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#6C63FF]/10 flex items-center justify-center shrink-0">
      {icon}
    </div>
    <div>
      <p className="text-xl sm:text-2xl font-bold text-zinc-900" style={{ fontFamily: 'Outfit, sans-serif' }}>
        {prefix}
        {inView ? (
          <CountUp end={value} duration={2.2} separator="," decimals={decimals} />
        ) : '0'}
        {suffix}
      </p>
      <p className="text-xs sm:text-sm text-zinc-500">{label}</p>
    </div>
  </div>
);

const LiveStatsBanner = () => {
  const [stats, setStats] = useState(null);
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.3 });

  useEffect(() => {
    fetch(`${API}/v1/stats/live`)
      .then(r => r.json())
      .then(setStats)
      .catch(() => {});
  }, []);

  if (!stats) return null;

  return (
    <section ref={ref} className="py-10 px-4 sm:px-6 lg:px-8" data-testid="live-stats-banner">
      <div className="max-w-7xl mx-auto">
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="flex items-center gap-2 mb-6">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-indigo-500" />
            </span>
            <span className="text-xs font-semibold tracking-widest text-indigo-600 uppercase">
              Live Platform Metrics
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            <StatCard
              icon={<Users className="w-5 h-5 text-[#6C63FF]" />}
              label="Creators Registered"
              value={stats.creators}
              inView={inView}
            />
            <StatCard
              icon={<Building2 className="w-5 h-5 text-[#6C63FF]" />}
              label="Brands & Stores"
              value={stats.brands}
              inView={inView}
            />
            <StatCard
              icon={<Megaphone className="w-5 h-5 text-[#6C63FF]" />}
              label="Campaigns Done"
              value={stats.campaigns}
              inView={inView}
            />
            <StatCard
              icon={<Banknote className="w-5 h-5 text-[#6C63FF]" />}
              label="Total Paid Out"
              value={stats.total_paid}
              prefix="৳"
              decimals={0}
              inView={inView}
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export default LiveStatsBanner;

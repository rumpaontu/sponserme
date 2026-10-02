import React, { useEffect, useState } from 'react';
import CountUp from 'react-countup';
import { useInView } from 'react-intersection-observer';
import { Users, Building2, Megaphone, Banknote } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const StatCard = ({ icon, label, sub, value, prefix, suffix, decimals = 0, inView }) => (
  <div className="flex items-center gap-3.5">
    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-50 to-indigo-100/80 flex items-center justify-center shrink-0 ring-1 ring-indigo-200/60">
      {icon}
    </div>
    <div>
      <p className="text-2xl font-black text-zinc-900 tracking-tight" style={{ fontFamily: 'Outfit, sans-serif' }}>
        {prefix}
        {inView ? (
          <CountUp end={value} duration={2.4} separator="," decimals={decimals} useEasing />
        ) : '0'}
        {suffix}
      </p>
      <p className="text-sm font-medium text-zinc-700 leading-tight">{label}</p>
      {sub && <p className="text-[11px] text-slate-400 leading-tight mt-px">{sub}</p>}
    </div>
  </div>
);

const LiveStatsBanner = () => {
  const [stats, setStats] = useState(null);
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.25 });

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
        <div className="bg-white/80 backdrop-blur-md border border-indigo-200 shadow-xl shadow-indigo-100/50 rounded-2xl p-6 sm:p-8">

          <div className="flex items-center gap-2.5 mb-7">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            <span className="text-[11px] font-semibold tracking-[0.15em] text-slate-500 uppercase">
              Live System Metrics
              <span className="text-slate-300 mx-1.5">|</span>
              Automatically Updated
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-7 gap-x-6 sm:gap-8">
            <StatCard
              icon={<Users className="w-5 h-5 text-indigo-500" />}
              label="Creators Registered"
              sub="Verified influencers & creators"
              value={stats.creators}
              inView={inView}
            />
            <StatCard
              icon={<Building2 className="w-5 h-5 text-indigo-500" />}
              label="Brands & Stores"
              sub="Active business accounts"
              value={stats.brands}
              inView={inView}
            />
            <StatCard
              icon={<Megaphone className="w-5 h-5 text-indigo-500" />}
              label="Campaigns Done"
              sub="Completed & running campaigns"
              value={stats.campaigns}
              inView={inView}
            />
            <StatCard
              icon={<Banknote className="w-5 h-5 text-indigo-500" />}
              label="Total Paid Out"
              sub="Direct Bank & Mobile Banking"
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

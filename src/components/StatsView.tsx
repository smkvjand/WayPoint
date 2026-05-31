import React, { useState } from 'react';
import { motion } from 'motion/react';
import { 
  TrendingUp, 
  DollarSign, 
  Clock, 
  MapPin, 
  Brain, 
  Sparkles, 
  Layers, 
  Activity,
  Award,
  Zap
} from 'lucide-react';
import { Task } from '../types';

interface StatsViewProps {
  tasks: Task[];
}

export default function StatsView({ tasks }: StatsViewProps) {
  const [metricTimeframe, setMetricTimeframe] = useState<'weekly' | 'monthly'>('weekly');

  const pendingCount = tasks.filter(t => t.status === 'Pending Proximity').length;
  const completedCount = tasks.filter(t => t.status === 'Completed' || t.status === 'Optimized').length;
  const totalCount = tasks.length;
  
  // Real calculation based on task state
  const resolutionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Static metric definitions
  const metrics = {
    weekly: {
      moneySaved: '$42.50',
      timeSaved: '2.4 hours',
      intentProcessed: '18',
      avgLatency: '14ms',
      bidsWon: '12 approved',
      efficiency: '94.2%',
      chartData: [
        { label: 'Mon', intents: 3, optimized: 2, savings: 12 },
        { label: 'Tue', intents: 5, optimized: 4, savings: 18 },
        { label: 'Wed', intents: 4, optimized: 3, savings: 11 },
        { label: 'Thu', intents: 6, optimized: 5, savings: 19 },
        { label: 'Fri', intents: 8, optimized: 7, savings: 24 },
        { label: 'Sat', intents: 5, optimized: 4, savings: 15 },
        { label: 'Sun', intents: 2, optimized: 2, savings: 8 },
      ]
    },
    monthly: {
      moneySaved: '$186.20',
      timeSaved: '11.8 hours',
      intentProcessed: '74',
      avgLatency: '16ms',
      bidsWon: '58 approved',
      efficiency: '93.8%',
      chartData: [
        { label: 'Wk 1', intents: 18, optimized: 15, savings: 45 },
        { label: 'Wk 2', intents: 22, optimized: 20, savings: 55 },
        { label: 'Wk 3', intents: 25, optimized: 23, savings: 62 },
        { label: 'Wk 4', intents: 19, optimized: 16, savings: 41 },
      ]
    }
  };

  const activeMetrics = metrics[metricTimeframe];

  // SVG chart drawing variables
  const containerHeight = 200;
  const maxIntentValue = Math.max(...activeMetrics.chartData.map(d => d.intents));

  return (
    <div className="relative min-h-[calc(100vh-140px)] w-full py-6">
      {/* Ambient background glowing layers */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 right-[5%] w-80 h-80 bg-indigo-250 rounded-full filter blur-[100px] opacity-15" />
        <div className="absolute bottom-10 left-[5%] w-80 h-80 bg-emerald-200 rounded-full filter blur-[100px] opacity-15" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-4">
        
        {/* Title Header area */}
        <section className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="text-left">
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight leading-none mb-2">
              Performance Analytics
            </h1>
            <p className="text-sm text-slate-500 font-medium">
              Real-time measurement of the WayPoint intent-routing core efficiency.
            </p>
          </div>

          {/* Timeframe picker */}
          <div className="flex bg-slate-100 p-1 rounded-full border border-slate-200 shadow-inner">
            <button
              onClick={() => setMetricTimeframe('weekly')}
              className={`px-4.5 py-1.5 rounded-full text-xs font-extrabold uppercase transition-all select-none cursor-pointer ${
                metricTimeframe === 'weekly' 
                  ? 'bg-white text-indigo-600 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Weekly Segment
            </button>
            <button
              onClick={() => setMetricTimeframe('monthly')}
              className={`px-4.5 py-1.5 rounded-full text-xs font-extrabold uppercase transition-all select-none cursor-pointer ${
                metricTimeframe === 'monthly' 
                  ? 'bg-white text-indigo-600 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Monthly Segment
            </button>
          </div>
        </section>

        {/* Dynamic State Overview Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          
          <div className="bg-white/60 backdrop-blur-md border border-slate-250 p-5 rounded-2xl shadow-sm text-left hover:border-indigo-300 transition-colors">
            <div className="flex items-center gap-2 text-indigo-600 mb-1">
              <DollarSign className="w-4 h-4" />
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500">Savings Rate</span>
            </div>
            <span className="text-2xl font-black text-slate-900 font-sans tracking-tight">
              {activeMetrics.moneySaved}
            </span>
            <p className="text-[10px] text-slate-400 mt-1">Diverted matching & commerce bid coupons</p>
          </div>

          <div className="bg-white/60 backdrop-blur-md border border-slate-250 p-5 rounded-2xl shadow-sm text-left hover:border-indigo-300 transition-colors">
            <div className="flex items-center gap-2 text-emerald-600 mb-1">
              <Clock className="w-4 h-4" />
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500">Commute Slashed</span>
            </div>
            <span className="text-2xl font-black text-slate-900 font-sans tracking-tight">
              {activeMetrics.timeSaved}
            </span>
            <p className="text-[10px] text-slate-400 mt-1">Preempted traffic nodes during trip</p>
          </div>

          <div className="bg-white/60 backdrop-blur-md border border-slate-250 p-5 rounded-2xl shadow-sm text-left hover:border-indigo-300 transition-colors">
            <div className="flex items-center gap-2 text-amber-600 mb-1">
              <Brain className="w-4 h-4" />
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500">Vault Total</span>
            </div>
            <span className="text-2xl font-black text-slate-900 font-sans tracking-tight">
              {totalCount} Intents
            </span>
            <p className="text-[10px] text-slate-400 mt-1">{pendingCount} pending proximity match</p>
          </div>

          <div className="bg-white/60 backdrop-blur-md border border-slate-250 p-5 rounded-2xl shadow-sm text-left hover:border-indigo-300 transition-colors">
            <div className="flex items-center gap-2 text-purple-600 mb-1">
              <Zap className="w-4 h-4" />
              <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500">Scan Latency</span>
            </div>
            <span className="text-2xl font-black text-slate-900 font-sans tracking-tight">
              {activeMetrics.avgLatency}
            </span>
            <p className="text-[10px] text-slate-400 mt-1">Symmetric path query time</p>
          </div>

        </div>

        {/* Central interactive grid segment */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start mb-24">
          
          {/* Main Chart Column */}
          <div className="lg:col-span-2 bg-white/70 backdrop-blur-md border border-slate-200 rounded-2xl p-6 shadow-sm text-left">
            <h3 className="font-bold text-slate-800 text-sm mb-4 uppercase tracking-wider font-mono">
              Engine Throughput & Matching Rate
            </h3>

            {/* Custom Responsive SVG Chart plotting bar values */}
            <div className="w-full h-56 flex items-end relative border-b border-l border-slate-200 pl-4 py-2">
              
              {/* Back background grid markers */}
              <div className="absolute inset-0 flex flex-col justify-between pl-4 pointer-events-none opacity-40 text-[9px] font-mono text-slate-400 pr-2 pt-2">
                <div className="border-b border-dashed border-slate-100 flex justify-between"><span>Max throughput</span> <span /></div>
                <div className="border-b border-dashed border-slate-100 flex justify-between"><span>Nominal operation</span> <span /></div>
                <div className="border-b border-dashed border-slate-100 flex justify-between"><span>Idle</span> <span /></div>
              </div>

              {/* Data representation */}
              <div className="w-full h-full flex justify-around items-end z-10 pt-4">
                {activeMetrics.chartData.map((d, index) => {
                  const intentHeight = (d.intents / (maxIntentValue || 1)) * 130;
                  const optimizedHeight = (d.optimized / (maxIntentValue || 1)) * 130;

                  return (
                    <div key={index} className="flex flex-col items-center flex-1 h-full justify-end group">
                      
                      {/* Interactive popover value details */}
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-slate-950 text-white text-[10px] px-2.5 py-1.5 rounded-lg shadow-md absolute top-10 flex flex-col gap-0.5 pointer-events-none">
                        <span className="font-bold uppercase tracking-tight">{d.label} Metrics</span>
                        <span className="text-indigo-300">Intents: {d.intents}</span>
                        <span className="text-emerald-300">Optimized: {d.optimized}</span>
                        <span className="text-amber-300">Savings: ${d.savings}</span>
                      </div>

                      {/* Bars graph */}
                      <div className="flex gap-1.5 items-end h-full justify-center w-full max-w-[40px]">
                        
                        {/* Planned Intent Volume bar */}
                        <motion.div 
                          initial={{ height: 0 }}
                          animate={{ height: `${intentHeight}px` }}
                          transition={{ delay: index * 0.05 }}
                          className="w-4 bg-indigo-500 rounded-t-sm shadow-sm opacity-80 group-hover:opacity-100"
                        />

                        {/* Actually Optimized Proximity match bar */}
                        <motion.div 
                          initial={{ height: 0 }}
                          animate={{ height: `${optimizedHeight}px` }}
                          transition={{ delay: index * 0.05 + 0.1 }}
                          className="w-4 bg-emerald-400 rounded-t-sm shadow-sm opacity-80 group-hover:opacity-100"
                        />

                      </div>

                      {/* Label tag */}
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-black mt-2">
                        {d.label}
                      </span>

                    </div>
                  );
                })}
              </div>

            </div>

            {/* Legend guide info */}
            <div className="flex items-center gap-6 mt-6 ml-4 text-[11px] text-slate-500 font-mono">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 bg-indigo-500 rounded-sm" />
                <span>Parsed Brain Dumps</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 bg-emerald-400 rounded-sm" />
                <span>Optimized Commerce Matches</span>
              </div>
            </div>

          </div>

          {/* Engine Quality indicators */}
          <div className="space-y-4">
            
            <div className="bg-white/70 backdrop-blur-md border border-slate-200 rounded-2xl p-6 text-left shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-bold text-xs uppercase tracking-widest text-slate-400 font-mono">
                  Engine Efficiency Ratio
                </h4>
                <Award className="w-5 h-5 text-indigo-600" />
              </div>
              
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-slate-900">{activeMetrics.efficiency}</span>
                <span className="text-xs text-slate-400 font-bold">Accuracy</span>
              </div>
              
              <p className="text-xs text-slate-500 mt-2 font-medium leading-relaxed">
                Represents cumulative accuracy in auto-classifying user intents and routing optimized pitstops perfectly along standard daily corridors.
              </p>
            </div>

            <div className="bg-white/70 backdrop-blur-md border border-slate-200 rounded-2xl p-6 text-left shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-bold text-xs uppercase tracking-widest text-slate-400 font-mono">
                  Vault Task Checklist Resolution Rate
                </h4>
                <TrendingUp className="w-5 h-5 text-emerald-600" />
              </div>
              
              <div className="flex items-center gap-4">
                {/* Visual Circle Gauge */}
                <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="32" cy="32" r="28" fill="transparent" stroke="#f1f5f9" strokeWidth="6" />
                    <circle 
                      cx="32" 
                      cy="32" 
                      r="28" 
                      fill="transparent" 
                      stroke="#10b981" 
                      strokeWidth="6" 
                      strokeDasharray="175.9" 
                      strokeDashoffset={175.9 - (175.9 * resolutionRate) / 100}
                      className="transition-all duration-1000"
                    />
                  </svg>
                  <span className="absolute text-xs font-black text-slate-800">{resolutionRate}%</span>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-800">
                    {completedCount} of {totalCount} completed Dumps
                  </p>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {pendingCount} remaining thoughts cached inside engine stack.
                  </p>
                </div>
              </div>

            </div>

          </div>

        </div>

      </div>
    </div>
  );
}

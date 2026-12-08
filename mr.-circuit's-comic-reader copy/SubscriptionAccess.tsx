import React, { useState } from 'react';
import { Lock, Sparkles, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Props {
  onSubmit: (code: string) => void;
  error?: string;
  isLoading?: boolean;
}

const SubscriptionAccess: React.FC<Props> = ({ onSubmit, error, isLoading }) => {
  const [code, setCode] = useState('');
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-[#0a0e1a] via-[#0f1425] to-[#050810] relative overflow-hidden">
      {/* Back Button */}
      <button
        onClick={() => navigate('/')}
        className="absolute top-6 left-6 z-20 flex items-center justify-center p-2 bg-black/60 border border-cyan-400/50 rounded-lg text-cyan-400 hover:bg-cyan-400/10 hover:border-cyan-400 transition-all duration-300 shadow-lg hover:shadow-cyan-400/50"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      
      {/* Background Effects Layer */}
      <div className="absolute inset-0 z-0">
        {/* Dark Gradients */}
        <div className="absolute inset-0 bg-gradient-to-b from-blue-950/20 via-transparent to-purple-950/20 z-[1]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(59,130,246,0.08),transparent_50%)] z-[2]"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(168,85,247,0.08),transparent_50%)] z-[2]"></div>
        
        {/* Animated Circuit Lines */}
        <div className="absolute inset-0 z-[5] pointer-events-none">
          {/* Horizontal Lines */}
          {[...Array(5)].map((_, i) => (
            <div
              key={`h-${i}`}
              className="absolute h-[1px] w-full bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent"
              style={{
                top: `${20 + i * 20}%`,
                animation: `run-h ${8 + i * 2}s linear infinite`,
                animationDelay: `${i * 0.5}s`,
              }}
            />
          ))}
          
          {/* Vertical Lines */}
          {[...Array(4)].map((_, i) => (
            <div
              key={`v-${i}`}
              className="absolute w-[1px] h-full bg-gradient-to-b from-transparent via-yellow-400/20 to-transparent"
              style={{
                left: `${15 + i * 25}%`,
                animation: `run-v ${10 + i * 2}s linear infinite`,
                animationDelay: `${i * 0.7}s`,
              }}
            />
          ))}
          
          {/* Floating Particles */}
          {[...Array(12)].map((_, i) => (
            <div
              key={`bit-${i}`}
              className="absolute w-1 h-1 bg-cyan-400/40 rounded-full shadow-[0_0_8px_rgba(34,211,238,0.6)]"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                animation: `float-bit ${8 + Math.random() * 6}s ease-in-out infinite`,
                animationDelay: `${Math.random() * 4}s`,
              }}
            />
          ))}
        </div>
        
        {/* Noise & Scanline */}
        <div className="absolute inset-0 noise-texture opacity-[0.03] z-[6]"></div>
        <div className="absolute inset-0 scanline opacity-[0.05] z-[7]"></div>
      </div>

      {/* Main Card */}
      <div className="relative z-10 max-w-md w-full mx-4 bg-black/40 border border-blue-500/30 rounded-xl shadow-[0_0_50px_rgba(59,130,246,0.2)] backdrop-blur-xl p-8 space-y-6 overflow-hidden">
        {/* Pill Badge */}
        <div className="text-center mb-2">
          <span className="inline-block px-3 py-1 rounded-full bg-gradient-to-r from-cyan-500 via-blue-600 to-purple-500 text-xs font-bold tracking-widest text-white shadow-md border border-cyan-400/40 animate-pulse">
            SUBSCRIPTION ACCESS
          </span>
        </div>

        {/* Header */}
        <div className="flex items-center justify-center gap-3 mb-4">
          <Lock className="w-8 h-8 text-cyan-400 animate-pulse" />
          <h2 className="text-3xl font-bangers text-white tracking-wide text-neon-blue transform -skew-x-3">
            Enter Code
          </h2>
          <Sparkles className="w-6 h-6 text-purple-400" />
        </div>

        {/* Input Field */}
        <div className="space-y-2">
          <input
            type="text"
            value={code}
            placeholder="Enter your access code..."
            onChange={e => setCode(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border-2 border-cyan-400/50 bg-black/60 text-cyan-200 placeholder:text-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-300 focus:shadow-[0_0_20px_rgba(34,211,238,0.4)] text-lg font-mono tracking-widest shadow-lg transition-all duration-300"
            disabled={isLoading}
          />
          {error && (
            <div className="text-red-400 text-sm font-semibold px-2 py-1 bg-red-900/20 rounded border border-red-500/30">
              {error}
            </div>
          )}
        </div>

        {/* Submit Button */}
        <button
          onClick={() => onSubmit(code)}
          className="w-full px-6 py-3 rounded-lg bg-gradient-to-r from-cyan-500/70 via-blue-500/70 to-purple-500/70 text-white font-bold shadow-lg hover:shadow-[0_0_30px_rgba(34,211,238,0.4)] hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 text-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
              Checking...
            </span>
          ) : (
            'Enter'
          )}
        </button>
      </div>
    </div>
  );
};

export default SubscriptionAccess;

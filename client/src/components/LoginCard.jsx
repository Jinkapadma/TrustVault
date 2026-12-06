import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { loginUser, extractErrorMessage } from '../services/api';

export default function LoginCard({
  isActive = true,
  emailInputRef,
  onSuccess,
  onSwitchToRegister,
  onFocusCard,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const validateClient = () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      return 'Please enter your email address.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      return 'Please enter a valid email address.';
    }
    if (!password) {
      return 'Please enter your password.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const validationError = validateClient();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const user = await loginUser({
        email: email.trim(),
        password,
      });
      setPassword('');
      onSuccess(user);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to sign in. Please check your credentials.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      onClick={onFocusCard}
      aria-label="Sign In Form"
      className={`tv-card-hover w-full flex flex-col bg-white rounded-2xl p-6 sm:p-7 border ${
        isActive
          ? 'border-[#17968B]/35 shadow-[0_14px_40px_rgba(11,34,64,0.10)]'
          : 'border-slate-200/80 shadow-[0_10px_30px_rgba(11,34,64,0.07)]'
      }`}
    >
      <div className="mb-5 flex flex-col gap-1">
        <h2 className="text-[26px] font-bold text-[#0B2240] tracking-tight leading-tight">
          Sign In
        </h2>
        <p className="text-[14px] text-slate-500">
          Access your secure workspace
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span className="min-w-0 flex-1">{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-email"
            className="text-[13px] font-semibold text-[#0B2240]"
          >
            Email Address
          </label>
          <div
            className={`flex items-center w-full gap-2.5 px-3.5 border border-slate-200 rounded-lg transition-colors focus-within:border-[#17968B] focus-within:ring-2 focus-within:ring-[#17968B]/20 ${
              isSubmitting ? 'bg-slate-50' : 'bg-white'
            }`}
          >
            <Mail className="w-4 h-4 shrink-0 text-slate-400 pointer-events-none" />
            <input
              ref={emailInputRef}
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="you@company.com"
              disabled={isSubmitting}
              className="flex-1 min-w-0 py-2.5 text-[14px] text-[#0B2240] placeholder:text-slate-400 bg-transparent focus:outline-none disabled:cursor-not-allowed"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-password"
            className="text-[13px] font-semibold text-[#0B2240]"
          >
            Password
          </label>
          <div
            className={`flex items-center w-full gap-2.5 px-3.5 border border-slate-200 rounded-lg transition-colors focus-within:border-[#17968B] focus-within:ring-2 focus-within:ring-[#17968B]/20 ${
              isSubmitting ? 'bg-slate-50' : 'bg-white'
            }`}
          >
            <Lock className="w-4 h-4 shrink-0 text-slate-400 pointer-events-none" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Enter your password"
              disabled={isSubmitting}
              className="flex-1 min-w-0 py-2.5 text-[14px] text-[#0B2240] placeholder:text-slate-400 bg-transparent focus:outline-none disabled:cursor-not-allowed"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="inline-flex items-center justify-center shrink-0 text-slate-400 hover:text-[#0B2240] p-1 rounded cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="tv-btn-hover w-full mt-2 inline-flex items-center justify-center gap-2 bg-[#17968B] hover:bg-[#127D73] active:bg-[#0E6A61] text-white font-semibold text-[15px] py-2.5 px-4 rounded-lg shadow-[0_4px_12px_rgba(23,150,139,0.28)] disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign in</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </>
          )}
        </button>
      </form>

      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-center gap-1 text-[13px] text-slate-500">
        <span>Don&apos;t have an account?</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSwitchToRegister?.();
          }}
          className="font-semibold text-[#17968B] hover:text-[#127D73] hover:underline cursor-pointer"
        >
          Create account
        </button>
      </div>
    </section>
  );
}


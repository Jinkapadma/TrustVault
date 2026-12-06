import React from 'react';
import { X } from 'lucide-react';
import LoginCard from './LoginCard';
import RegisterCard from './RegisterCard';

export default function AuthPanel({
  activeMode,
  loginEmailRef,
  registerNameRef,
  onSelectLogin,
  onSelectRegister,
  onClose,
  onAuthSuccess,
}) {
  return (
    <div className="w-full max-w-[440px] flex flex-col items-stretch">
      <div className="flex items-center justify-end mb-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication panel"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:text-[#0B2240] hover:bg-white/80 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5 shrink-0" />
          <span>Close</span>
        </button>
      </div>

      <div key={activeMode} className="tv-panel-enter w-full">
        {activeMode === 'login' ? (
          <LoginCard
            isActive
            emailInputRef={loginEmailRef}
            onSuccess={onAuthSuccess}
            onSwitchToRegister={onSelectRegister}
          />
        ) : (
          <RegisterCard
            isActive
            fullNameInputRef={registerNameRef}
            onSuccess={onAuthSuccess}
            onSwitchToLogin={onSelectLogin}
          />
        )}
      </div>
    </div>
  );
}

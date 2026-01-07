import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  text?: string;
  className?: string;
}

export function LoadingSpinner({ size = 'md', text, className = '' }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8'
  };

  return (
    <div className={`flex flex-col items-center justify-center p-6 ${className}`}>
      <Loader2 className={`${sizeClasses[size]} animate-spin text-fagri-600`} />
      {text && (
        <p className="mt-2 text-sm text-slate-600 animate-pulse">{text}</p>
      )}
    </div>
  );
}

export function PageLoadingSpinner({ text = "Loading..." }: { text?: string }) {
  return (
    <div className="min-h-[400px] flex items-center justify-center">
      <div className="text-center">
        <div className="inline-flex items-center px-6 py-4 bg-white rounded-lg shadow-sm border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-fagri-600 mr-3" />
          <span className="text-slate-700 font-medium">{text}</span>
        </div>
      </div>
    </div>
  );
}
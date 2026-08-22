import React from 'react';

interface MemberBadgeProps {
  name: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
  showName?: boolean;
}

export const MemberBadge: React.FC<MemberBadgeProps> = ({
  name,
  color = '#10b981',
  size = 'md',
  showName = true,
}) => {
  const initial = name ? name.trim().charAt(0).toUpperCase() : '?';

  const sizeClasses = {
    sm: 'w-6 h-6 text-xs',
    md: 'w-8 h-8 text-sm',
    lg: 'w-10 h-10 text-base font-semibold',
  };

  return (
    <div className="inline-flex items-center gap-2">
      <div
        className={`${sizeClasses[size]} rounded-full flex items-center justify-center text-white font-medium shadow-sm shrink-0`}
        style={{ backgroundColor: color }}
        title={name}
      >
        {initial}
      </div>
      {showName && (
        <span className="text-slate-800 dark:text-slate-200 font-medium text-sm truncate">
          {name}
        </span>
      )}
    </div>
  );
};

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface PasswordStrengthIndicatorProps {
  password: string;
}

export function PasswordStrengthIndicator({ password }: PasswordStrengthIndicatorProps) {
  const [strength, setStrength] = useState(0);
  const [feedback, setFeedback] = useState<string[]>([]);

  useEffect(() => {
    const calculateStrength = () => {
      let score = 0;
      const checks = [];

      // Length check
      if (password.length >= 8) {
        score += 1;
      } else if (password.length > 0) {
        checks.push('At least 8 characters');
      }

      // Uppercase check
      if (/[A-Z]/.test(password)) {
        score += 1;
      } else if (password.length > 0) {
        checks.push('One uppercase letter');
      }

      // Lowercase check
      if (/[a-z]/.test(password)) {
        score += 1;
      } else if (password.length > 0) {
        checks.push('One lowercase letter');
      }

      // Number check
      if (/\d/.test(password)) {
        score += 1;
      } else if (password.length > 0) {
        checks.push('One number');
      }

      // Special character check
      if (/[@$!%*?&]/.test(password)) {
        score += 1;
      } else if (password.length > 0) {
        checks.push('One special character (@$!%*?&)');
      }

      setStrength(score);
      setFeedback(checks);
    };

    calculateStrength();
  }, [password]);

  const getStrengthText = () => {
    switch (strength) {
      case 0:
      case 1:
        return 'Weak';
      case 2:
      case 3:
        return 'Medium';
      case 4:
        return 'Strong';
      case 5:
        return 'Very Strong';
      default:
        return '';
    }
  };

  const getStrengthColor = () => {
    switch (strength) {
      case 0:
      case 1:
        return 'bg-red-500';
      case 2:
      case 3:
        return 'bg-yellow-500';
      case 4:
        return 'bg-green-500';
      case 5:
        return 'bg-green-600';
      default:
        return 'bg-gray-300';
    }
  };

  if (!password) return null;

  return (
    <div className="space-y-2 mt-2">
      <div className="flex items-center space-x-2">
        <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full transition-all duration-300',
              getStrengthColor()
            )}
            style={{ width: `${(strength / 5) * 100}%` }}
          />
        </div>
        <span className={cn(
          'text-sm font-medium',
          strength <= 1 && 'text-red-500',
          strength > 1 && strength <= 3 && 'text-yellow-500',
          strength > 3 && 'text-green-500'
        )}>
          {getStrengthText()}
        </span>
      </div>
      {feedback.length > 0 && (
        <ul className="text-xs text-muted-foreground space-y-1">
          {feedback.map((item, index) => (
            <li key={index} className="flex items-center">
              <span className="text-red-500 mr-1">•</span>
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
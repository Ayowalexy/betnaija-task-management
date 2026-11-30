import { cn } from '@/lib/cn';
import type { ReactElement } from 'react';
import { Check } from 'lucide-react';

export interface Step {
  id: string;
  label: string;
}

interface StepIndicatorProps {
  steps: Step[];
  currentStep: number;
  maxStepReached: number;
  onStepClick?: (index: number) => void;
}

export function StepIndicator({
  steps,
  currentStep,
  maxStepReached,
  onStepClick,
}: StepIndicatorProps): ReactElement {
  return (
    <div className="pb-2">
      <ol className="flex items-start list-none m-0 p-0" role="list">
        {steps.map((step, index) => {
          const isCompleted = index < currentStep;
          const isCurrent = index === currentStep;
          const isReachable = index <= maxStepReached;

          const circleCls = cn('w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold bg-bg-muted text-text-tertiary border-2 border-border-default transition-colors duration-150 ease-ui', isCompleted && 'bg-primary border-primary text-white', isCurrent && 'bg-primary-subtle border-primary text-primary');

          return (
            <li key={step.id} className="flex items-center flex-1 last:flex-none">
              <button
                type="button"
                className="flex flex-col items-center gap-2 bg-transparent border-0 p-0 cursor-pointer shrink-0 disabled:cursor-default"
                onClick={() => isReachable && onStepClick?.(index)}
                disabled={!isReachable}
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span className={circleCls} aria-hidden="true">
                  {isCompleted ? <Check size={14} strokeWidth={3} /> : index + 1}
                </span>
                <span className={cn('text-xs font-medium text-text-tertiary whitespace-nowrap text-center [@media(max-width:560px)]:hidden', isCurrent && 'text-text-primary font-semibold')}>
                  {step.label}
                </span>
              </button>
              {index < steps.length - 1 && (
                <span
                  className={cn('flex-1 h-0.5 bg-border-default my-0 mx-2 mb-5.5 transition-colors duration-150 ease-ui [@media(max-width:560px)]:mb-0', isCompleted && 'bg-primary')}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

import React, { useEffect } from 'react';
import { ToastType } from '../../types';
import { CheckCircle, AlertCircle, HelpCircle, X, AlertTriangle } from 'lucide-react';

interface ToastProps {
  message: string;
  type: ToastType;
  onDismiss: () => void;
}

const toastConfig: Record<ToastType, { icon: React.ElementType, iconClass: string }> = {
  success: { icon: CheckCircle, iconClass: 'text-green-500' },
  error: { icon: AlertCircle, iconClass: 'text-red-500' },
  info: { icon: HelpCircle, iconClass: 'text-blue-500' },
  warning: { icon: AlertTriangle, iconClass: 'text-yellow-500' },
};

const Toast: React.FC<ToastProps> = ({ message, type, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => { onDismiss(); }, 5000);
    return () => { clearTimeout(timer); };
  }, [onDismiss]);

  const { icon: Icon, iconClass } = toastConfig[type];

  return (
    <div className="max-w-sm w-full bg-white dark:bg-slate-800 shadow-lg rounded-lg pointer-events-auto ring-1 ring-black ring-opacity-5 overflow-hidden animate-toast-in">
      <div className="p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0"><Icon className={`h-6 w-6 ${iconClass}`} aria-hidden="true" /></div>
          <div className="ml-3 w-0 flex-1 pt-0.5"><p className="text-sm font-medium text-gray-900 dark:text-slate-100">{message}</p></div>
          <div className="ml-4 flex-shrink-0 flex">
            <button
              className="bg-white dark:bg-slate-800 rounded-md inline-flex text-gray-400 dark:text-slate-500 hover:text-gray-500 dark:hover:text-slate-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              onClick={onDismiss}
            >
              <span className="sr-only">Close</span><X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Toast;

import React from 'react';
import type { ToastMessage } from '../../types';
import Toast from './Toast';

interface ToastContainerProps {
  toasts: ToastMessage[];
  removeToast: (id: string) => void;
}

const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, removeToast }) => {
  return (
    <div aria-live="assertive" className="fixed inset-0 flex flex-col items-end px-4 py-6 pointer-events-none sm:p-6 z-[100]">
      <div className="w-full max-w-sm space-y-3">
        {toasts.map(toast => (<Toast key={toast.id} message={toast.message} type={toast.type} onDismiss={() => removeToast(toast.id)} />))}
      </div>
    </div>
  );
};

export default ToastContainer;

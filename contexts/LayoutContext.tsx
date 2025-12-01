import React, { createContext, useContext, useState, useEffect } from 'react';

type SidebarPosition = 'left' | 'right' | 'top' | 'bottom';

interface LayoutContextState {
  sidebarPosition: SidebarPosition;
  setSidebarPosition: (position: SidebarPosition) => void;
  isSidebarCollapsedDefault: boolean;
  setIsSidebarCollapsedDefault: (isCollapsed: boolean) => void;
}

const LayoutContext = createContext<LayoutContextState | undefined>(undefined);

const getInitialValue = <T,>(key: string, defaultValue: T): T => {
    try {
        const item = window.localStorage.getItem(key);
        if (item) {
            const parsedItem = JSON.parse(item);
            // Basic type check to avoid crashes
            if (typeof parsedItem === typeof defaultValue) {
                return parsedItem;
            }
        }
    } catch (error) {
        console.error(`Error reading from localStorage key “${key}”:`, error);
    }
    return defaultValue;
};

export const LayoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarPosition, setSidebarPosition] = useState<SidebarPosition>(() => getInitialValue<SidebarPosition>('sidebarPosition', 'left'));
  const [isSidebarCollapsedDefault, setIsSidebarCollapsedDefault] = useState<boolean>(() => getInitialValue<boolean>('isSidebarCollapsedDefault', false));

  useEffect(() => {
    try {
      localStorage.setItem('sidebarPosition', JSON.stringify(sidebarPosition));
    } catch (error) {
      console.error('Error saving sidebarPosition to localStorage:', error);
    }
  }, [sidebarPosition]);
  
  useEffect(() => {
    try {
      localStorage.setItem('isSidebarCollapsedDefault', JSON.stringify(isSidebarCollapsedDefault));
    } catch (error) {
       console.error('Error saving isSidebarCollapsedDefault to localStorage:', error);
    }
  }, [isSidebarCollapsedDefault]);

  const value = {
    sidebarPosition,
    setSidebarPosition,
    isSidebarCollapsedDefault,
    setIsSidebarCollapsedDefault,
  };

  return (
    <LayoutContext.Provider value={value}>
      {children}
    </LayoutContext.Provider>
  );
};

export const useLayout = (): LayoutContextState => {
  const context = useContext(LayoutContext);
  if (context === undefined) {
    throw new Error('useLayout must be used within a LayoutProvider');
  }
  return context;
};

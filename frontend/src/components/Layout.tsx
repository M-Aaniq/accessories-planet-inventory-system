import React from 'react';
import { PackageSearch, TrendingUp, Settings, History } from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab }) => {
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: TrendingUp },
    { id: 'inventory', label: 'Inventory', icon: PackageSearch },
    { id: 'categories', label: 'Categories', icon: Settings },
    { id: 'soldHistory', label: 'Sold History', icon: History },
  ];

  return (
    <div className="min-h-screen relative text-brand-light bg-brand-darkest overflow-x-hidden">
      
      {/* Fixed Background Image */}
      <div 
        className="fixed inset-0 z-0 bg-cover bg-center"
        style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?q=80&w=2000&auto=format&fit=crop")' }}
      />
      
      {/* Overlay to ensure text readability */}
      <div className="fixed inset-0 z-0 bg-brand-darkest/60 pointer-events-none" />

      {/* Main Content */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Navigation Bar */}
        <nav className="glass-panel mx-4 mt-4 mb-6 flex flex-col md:flex-row items-center justify-between px-4 md:px-8 py-4 sticky top-4 z-50 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 md:w-12 md:h-12 rounded-full border border-brand-cyan/50 shadow-[0_0_10px_rgba(0,212,255,0.4)] flex items-center justify-center overflow-hidden relative group bg-black">
               <img src="/logo.png" alt="Logo" className="w-full h-full object-cover" />
            </div>
            <h1 className="text-xl md:text-2xl font-semibold tracking-wide text-brand-light drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]">
              Accessories Planet
            </h1>
          </div>
          
          <div className="flex items-center gap-1 md:gap-2 bg-brand-darkest/50 border border-brand-cyan/20 p-1 rounded-xl backdrop-blur-md w-full md:w-auto overflow-x-auto scrollbar-hide">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center justify-center gap-2 px-3 py-2 md:px-4 md:py-2 rounded-lg transition-all duration-300 flex-1 md:flex-none ${
                    activeTab === item.id 
                      ? 'bg-brand-cyan/20 text-brand-cyan shadow-[0_0_10px_rgba(0,212,255,0.2)] border border-brand-cyan/30' 
                      : 'text-brand-silver hover:bg-brand-cyan/10 hover:text-brand-light border border-transparent'
                  }`}
                >
                  <Icon size={18} className="flex-shrink-0" />
                  <span className="font-medium text-sm md:text-base hidden sm:block">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Main Content Area */}
        <main className="px-4 pb-8 max-w-7xl mx-auto w-full flex-1">
          <div className="glass-panel p-8 min-h-[75vh]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};


import React from 'react';

interface ProEasterEggProps {
  onTrollComplete: () => void;
}

const ProEasterEgg: React.FC<ProEasterEggProps> = ({ onTrollComplete }) => {
  const handleUpgradeClick = () => {
    // Mở link Rickroll dạng embed để có autoplay và giao diện sạch (không ads/sidebar)
    window.open("https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&controls=0&modestbranding=1&rel=0", "_blank");
    
    // Trì hoãn một chút để tạo cảm giác AI "phát hiện" hành động của user
    setTimeout(() => {
      onTrollComplete();
    }, 1500);
  };

  return (
    <button
      onClick={handleUpgradeClick}
      className="fixed bottom-24 right-8 z-30 group flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:shadow-[0_0_30px_rgba(147,51,234,0.5)] hover:scale-105 active:scale-95 transition-all duration-300"
    >
      <span className="text-[10px] font-black uppercase tracking-widest">Upgrade to PRO</span>
      <svg className="w-4 h-4 animate-bounce" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
      </svg>
    </button>
  );
};

export default ProEasterEgg;

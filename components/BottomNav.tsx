
import React from 'react';
import { NavLink } from 'react-router-dom';

const navItems = [
  { path: '/', label: 'Home', icon: 'home-outline' },
  { path: '/scan', label: 'Scan', icon: 'barcode-outline' },
  { path: '/profile', label: 'Profile', icon: 'person-circle-outline' },
];

export const BottomNav: React.FC = () => {
  const activeLink = 'text-indigo-400';
  const inactiveLink = 'text-gray-400';

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-gray-800 border-t border-gray-700 shadow-lg">
      <div className="flex justify-around max-w-lg mx-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => 
              `flex flex-col items-center justify-center w-full pt-2 pb-1 text-xs transition-colors duration-200 ${isActive ? activeLink : inactiveLink} hover:text-indigo-400`
            }
          >
            <ion-icon name={item.icon} className="text-2xl mb-1"></ion-icon>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
};
import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  icon,
  className = '',
  ...props 
}) => {
  const baseStyles = "relative inline-flex items-center justify-center px-4 py-2 font-banger tracking-wide text-xl transition-transform active:scale-95 border-4 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5";
  
  const variants = {
    primary: "bg-[#FFD700] text-black hover:bg-[#FFED4D]", // Yellow
    secondary: "bg-[#00BFFF] text-black hover:bg-[#4DD2FF]", // Blue
    danger: "bg-[#FF4500] text-white hover:bg-[#FF6E38]" // Red
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${className} disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 disabled:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]`}
      {...props}
    >
      {icon && <span className="mr-2">{icon}</span>}
      {children}
    </button>
  );
};
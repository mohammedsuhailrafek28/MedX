type CardProps = {
  children: React.ReactNode;
  className?: string;
};

export function Card({ children, className = "" }: CardProps) {
  return <section className={`surface p-6 transition-colors duration-200 sm:p-7 ${className}`}>{children}</section>;
}

type CardProps = {
  children: React.ReactNode;
  className?: string;
};

export function Card({ children, className = "" }: CardProps) {
  return <section className={`surface p-6 transition-colors ${className}`}>{children}</section>;
}

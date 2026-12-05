import type { ReactNode } from 'react';

export function PageTitle({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="bg-(--landing-deep) text-(--landing-bone)">
      <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-14 sm:px-8 lg:px-20 lg:pt-14 lg:pb-16">
        {children}
        <h1 className="font-heading text-5xl font-medium leading-none tracking-tight text-balance lg:text-7xl">
          {title}
        </h1>
        {description && (
          <p className="mt-4 max-w-[680px] text-lg leading-relaxed text-(--landing-subline)">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

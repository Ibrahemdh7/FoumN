import Image from "next/image";

type LogoProps = {
  alt: string;
  reversed?: boolean;
};

export function Logo({ alt, reversed = false }: LogoProps) {
  return (
    <picture>
      {reversed ? null : (
        <source media="(prefers-color-scheme: dark)" srcSet="/brand/foumn-wordmark-white.svg" />
      )}
      <Image
        src={reversed ? "/brand/foumn-wordmark-white.svg" : "/brand/foumn-wordmark.svg"}
        alt={alt}
        width={620}
        height={210}
        className="h-11 w-auto max-w-full"
        unoptimized
      />
    </picture>
  );
}

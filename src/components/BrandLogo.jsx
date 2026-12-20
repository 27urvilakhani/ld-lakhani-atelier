import React, { useState } from 'react';

export default function BrandLogo({ compact = false, customLogoUrl = "", businessName = "" }) {
  const [imgError, setImgError] = useState(false);

  // If another tailoring business has uploaded its own custom logo, show theirs
  if (customLogoUrl) {
    return (
      <img
        src={customLogoUrl}
        alt={businessName || "Tailoring Studio Logo"}
        className={compact ? "h-10 w-auto rounded-xl object-contain" : "h-24 w-auto mx-auto rounded-2xl object-contain"}
      />
    );
  }

  // Official LD Lakhani Atelier Logo (/lakhani-logo.png in public folder)
  if (!imgError) {
    return (
      <div className={compact ? "flex items-center" : "bg-[#f6efe6] px-6 py-5 border-b border-[#5c1218]/15 flex justify-center"}>
        <img
          src="/lakhani-logo.png"
          alt="LD Lakhani Atelier"
          onError={() => setImgError(true)}
          className={
            compact
              ? "h-11 w-auto object-contain rounded-lg"
              : "h-28 sm:h-32 w-auto object-contain mx-auto"
          }
        />
      </div>
    );
  }

  // Clean fallback if public/lakhani-logo.png hasn't been copied into public/ yet
  return (
    <div className={compact ? "flex items-center gap-2.5" : "bg-[#f6efe6] px-6 py-7 text-center border-b border-[#5c1218]/15"}>
      <span className="font-serif tracking-[0.16em] text-lg font-bold text-[#5c1218]">
        LD LAKHANI ATELIER
      </span>
    </div>
  );
}
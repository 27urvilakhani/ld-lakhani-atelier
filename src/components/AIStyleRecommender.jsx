import React, { useState, useMemo } from 'react';
import { Sparkles, Check, Layers, Scissors } from 'lucide-react';

const OCCASIONS = [
  "Bridal / Wedding Ceremony",
  "Sangeet / Cocktail Reception",
  "Festive / Puja Celebration",
  "Office / Formal Daywear",
  "Casual / Everyday Comfort"
];

export default function AIStyleRecommender({
  garmentType = "",
  measurements = {},
  brandColor = "#5c1218",
  onApplyRecommendation
}) {
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [climate, setClimate] = useState("Warm / Humid");
  const [applied, setApplied] = useState(false);

  const recommendation = useMemo(() => {
    const bust = parseFloat(measurements.bust) || 0;
    const waist = parseFloat(measurements.waist) || 0;
    const hip = parseFloat(measurements.hip) || 0;
    const dart = parseFloat(measurements.dartLength) || 0;

    // Rule-based proportion & proportion-ratio scoring
    let silhouetteTip = "Balanced tailored fit with standard 1.5-inch seam allowance.";
    let necklineCut = "Classic Sweetheart or U-Back with structured piping.";
    let sleeveCut = "Elbow-length fitted sleeves for clean armhole drape.";

    if (bust > 0 && waist > 0) {
      const bustWaistDiff = bust - waist;
      if (bustWaistDiff >= 8) {
        silhouetteTip =
          "Princess-cut paneling recommended to contour pronounced bust-to-waist taper cleanly without gaping.";
      } else if (bustWaistDiff <= 4) {
        silhouetteTip =
          "A-line or empire-waist seam (aligned to your Upper Waist measurement) creates graceful vertical elongation.";
      }
    }

    if (hip > 0 && waist > 0 && hip - waist >= 10) {
      silhouetteTip += " Flared kali / A-line lower drape balances hip-to-waist proportion effortlessly.";
    }

    if (dart >= 10.5) {
      necklineCut = "Medium-deep V-neck or Angrakha wrap neckline to visually balance longer dart length.";
    } else if (dart > 0 && dart < 9.5) {
      necklineCut = "Boat neck, Sabrina, or Jewel neckline with subtle keyhole back.";
    }

    // Occasion + Climate fabric scoring
    let fabrics = [];
    let fitScore = 94;

    if (occasion.includes("Bridal")) {
      fabrics =
        climate === "Warm / Humid"
          ? ["Pure Organza Silk with Zardozi", "Banarasi Tissue Silk", "Lightweight Raw Silk"]
          : ["Heavy Kanjeevaram / Banarasi Silk", "Bridal Velvet", "Raw Silk with Cane Can"];
      fitScore = 97;
    } else if (occasion.includes("Sangeet")) {
      fabrics = ["Pure Georgette with Sequin Drape", "Crepe Silk", "Shimmer Chiffon"];
      sleeveCut = "Sheer bishop sleeves or sleeveless halter-strap construction.";
      fitScore = 95;
    } else if (occasion.includes("Festive")) {
      fabrics = ["Chanderi Silk", "Maheshwari Cotton-Silk", "Tussar Silk"];
      fitScore = 96;
    } else if (occasion.includes("Office")) {
      fabrics = ["Breathable Mulmul Cotton", "Linen-Silk Blend", "Soft Handloom Cotton"];
      necklineCut = "Mandarin collar or crisp boat neck with concealed placket.";
      fitScore = 93;
    } else {
      fabrics = ["Cambric Cotton", "Modal Satin", "Rayon Slub"];
      fitScore = 92;
    }

    const summaryText = `AI Style Spec (${occasion}): Fabrics — ${fabrics.join(", ")}. Cut — ${necklineCut} ${silhouetteTip}`;

    return {
      fabrics,
      necklineCut,
      sleeveCut,
      silhouetteTip,
      fitScore,
      summaryText
    };
  }, [occasion, climate, measurements]);

  return (
    <div className="bg-[#fbf8f3] border border-[#5c1218]/20 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center text-white"
            style={{ backgroundColor: brandColor }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-stone-900">
              AI Style, Fabric & Cut Recommender
            </h4>
            <p className="text-[11px] text-stone-500">
              Tailored fabric & silhouette scoring based on occasion and body proportions
            </p>
          </div>
        </div>
        <span
          className="text-xs font-bold px-3 py-1 rounded-full text-white"
          style={{ backgroundColor: brandColor }}
        >
          Fit Match Score: {recommendation.fitScore}%
        </span>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-stone-700 mb-1">
            Event / Occasion
          </label>
          <select
            value={occasion}
            onChange={(e) => {
              setOccasion(e.target.value);
              setApplied(false);
            }}
            className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-medium"
          >
            {OCCASIONS.map((occ) => (
              <option key={occ} value={occ}>
                {occ}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-stone-700 mb-1">
            Wear Comfort / Weather
          </label>
          <select
            value={climate}
            onChange={(e) => {
              setClimate(e.target.value);
              setApplied(false);
            }}
            className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs font-medium"
          >
            <option value="Warm / Humid">Warm / Humid (Breathable Drape)</option>
            <option value="AC / Evening">Indoor AC / Cool Evening (Rich Structure)</option>
          </select>
        </div>
      </div>

      {/* Output Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 space-y-1.5">
          <p className="font-bold text-stone-800 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" style={{ color: brandColor }} />
            Recommended Fabrics {garmentType ? `for ${garmentType}` : ""}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {recommendation.fabrics.map((fab) => (
              <span
                key={fab}
                className="px-2.5 py-1 rounded-lg bg-[#f6efe6] text-[#5c1218] font-semibold text-[11px]"
              >
                {fab}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 space-y-1">
          <p className="font-bold text-stone-800 flex items-center gap-1.5">
            <Scissors className="w-3.5 h-3.5" style={{ color: brandColor }} />
            Proportion-Matched Cut & Construction
          </p>
          <p className="text-stone-600 leading-relaxed">{recommendation.silhouetteTip}</p>
          <p className="text-stone-500 text-[11px]">
            <strong>Neckline:</strong> {recommendation.necklineCut}
          </p>
        </div>
      </div>

      {onApplyRecommendation && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              onApplyRecommendation(recommendation.summaryText);
              setApplied(true);
            }}
            style={{ backgroundColor: brandColor }}
            className="px-4 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            {applied ? "Added to Order Notes ✓" : "Add Recommendation to Order Notes"}
          </button>
        </div>
      )}
    </div>
  );
}
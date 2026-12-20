import React from 'react';

export default function TailorDummyDiagram({
  activeField = null,
  bottomStyle = "Pant",
  brandColor = "#5c1218"
}) {
  const isLowerActive = ["bottomLength", "thigh", "kneeAround", "bottom"].includes(activeField);
  const isBackActive = ["shoulder", "backNeckDepth"].includes(activeField);

  const strokeFor = (key) => (activeField === key ? brandColor : "#7c6f64");
  const widthFor = (key) => (activeField === key ? 2.6 : 1.4);
  const opacityFor = (key) => (!activeField || activeField === key ? 1 : 0.45);

  return (
    <div className="bg-[#faf7f2] border border-stone-200 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
          Tailor Measurement Guide (Inches)
        </p>
        {activeField && (
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
            style={{ backgroundColor: brandColor }}
          >
            {isBackActive ? "Back View" : isLowerActive ? "Lower Body" : "Front View"}
          </span>
        )}
      </div>

      {/* UPPER BODY: LINEN DRESSMAKER MANNEQUIN (FRONT & BACK) */}
      <div className="grid grid-cols-2 gap-3">
        {/* UPPER FRONT TORSO */}
        <div
          className={`bg-white rounded-xl border p-2.5 text-center transition ${
            !isBackActive && !isLowerActive && activeField
              ? "border-[#5c1218] ring-1 ring-[#5c1218]/20"
              : "border-stone-200"
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
            Upper Front
          </p>
          <svg viewBox="0 0 180 270" className="w-full h-52 mx-auto">
            <defs>
              <linearGradient id="linenFront" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#dfd5c7" />
                <stop offset="35%" stopColor="#efe8dd" />
                <stop offset="65%" stopColor="#e6dccd" />
                <stop offset="100%" stopColor="#cfc3b2" />
              </linearGradient>
              <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#8c6d3f" />
                <stop offset="50%" stopColor="#d4b475" />
                <stop offset="100%" stopColor="#7a5c30" />
              </linearGradient>
            </defs>

            {/* Brass Finial Cap & Knob */}
            <ellipse cx="90" cy="28" rx="14" ry="3.5" fill="url(#brassGrad)" />
            <path d="M84 27 L86 19 L94 19 L96 27 Z" fill="url(#brassGrad)" />
            <circle cx="90" cy="14" r="5" fill="url(#brassGrad)" />
            <circle cx="90" cy="8" r="2.2" fill="url(#brassGrad)" />

            {/* Linen Neck & Sculpted Dressmaker Torso */}
            <path
              d="M78 28 L77 45 C65 49, 48 52, 43 57 C41 64, 46 77, 52 88 C58 103, 66 116, 65 129 C63 145, 51 163, 52 183 C53 196, 58 205, 62 211 L118 211 C122 205, 127 196, 128 183 C129 163, 117 145, 115 129 C114 116, 122 103, 128 88 C134 77, 139 64, 137 57 C132 52, 115 49, 103 45 L102 28 Z"
              fill="url(#linenFront)"
              stroke="#b8ab99"
              strokeWidth="1.2"
            />

            {/* Tailoring Princess Seams */}
            <path
              d="M73 48 C70 76, 68 98, 72 129 C75 156, 72 184, 71 211"
              fill="none"
              stroke="#c4b7a5"
              strokeWidth="0.9"
            />
            <path
              d="M107 48 C110 76, 112 98, 108 129 C105 156, 108 184, 109 211"
              fill="none"
              stroke="#c4b7a5"
              strokeWidth="0.9"
            />

            {/* Brass Stand Pole & Base */}
            <rect x="87.5" y="211" width="5" height="44" fill="url(#brassGrad)" />
            <rect x="84" y="250" width="12" height="5" rx="1" fill="url(#brassGrad)" />
            <ellipse cx="90" cy="258" rx="34" ry="5.5" fill="url(#brassGrad)" />

            {/* Front Neck Depth */}
            <path
              d="M74 47 Q90 74 106 47"
              fill="none"
              stroke={strokeFor("frontNeckDepth")}
              strokeWidth={widthFor("frontNeckDepth")}
              opacity={opacityFor("frontNeckDepth")}
            />

            {/* Dart Length (Shoulder to Bust Apex) */}
            <line
              x1="67"
              y1="49"
              x2="73"
              y2="91"
              stroke={strokeFor("dartLength")}
              strokeWidth={widthFor("dartLength")}
              opacity={opacityFor("dartLength")}
            />
            <circle
              cx="73"
              cy="91"
              r="2.8"
              fill={strokeFor("dartLength")}
              opacity={opacityFor("dartLength")}
            />

            {/* Bust / Chest */}
            <line
              x1="53"
              y1="91"
              x2="127"
              y2="91"
              stroke={strokeFor("bust")}
              strokeWidth={widthFor("bust")}
              opacity={opacityFor("bust")}
            />

            {/* Upper Waist */}
            <line
              x1="61"
              y1="110"
              x2="119"
              y2="110"
              stroke={strokeFor("upperWaist")}
              strokeWidth={widthFor("upperWaist")}
              opacity={opacityFor("upperWaist")}
            />

            {/* Natural Waist */}
            <line
              x1="65"
              y1="129"
              x2="115"
              y2="129"
              stroke={strokeFor("waist")}
              strokeWidth={widthFor("waist")}
              opacity={opacityFor("waist")}
            />

            {/* Hip */}
            <line
              x1="52"
              y1="176"
              x2="128"
              y2="176"
              stroke={strokeFor("hip")}
              strokeWidth={widthFor("hip")}
              opacity={opacityFor("hip")}
            />

            {/* Sleeve Length Guide */}
            <line
              x1="137"
              y1="57"
              x2="154"
              y2="122"
              strokeDasharray="3 2"
              stroke={strokeFor("sleeveLength")}
              strokeWidth={widthFor("sleeveLength")}
              opacity={opacityFor("sleeveLength")}
            />

            {/* Top / Blouse Length Guide */}
            <line
              x1="106"
              y1="48"
              x2="106"
              y2="208"
              strokeDasharray="3 2"
              stroke={strokeFor("topLength")}
              strokeWidth={widthFor("topLength")}
              opacity={opacityFor("topLength")}
            />
          </svg>
        </div>

        {/* UPPER BACK TORSO (SHOULDER & BACK NECK) */}
        <div
          className={`bg-white rounded-xl border p-2.5 text-center transition ${
            isBackActive
              ? "border-[#5c1218] ring-1 ring-[#5c1218]/20"
              : "border-stone-200"
          }`}
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
            Upper Back
          </p>
          <svg viewBox="0 0 180 270" className="w-full h-52 mx-auto">
            {/* Brass Finial Cap & Knob */}
            <ellipse cx="90" cy="28" rx="14" ry="3.5" fill="url(#brassGrad)" />
            <path d="M84 27 L86 19 L94 19 L96 27 Z" fill="url(#brassGrad)" />
            <circle cx="90" cy="14" r="5" fill="url(#brassGrad)" />
            <circle cx="90" cy="8" r="2.2" fill="url(#brassGrad)" />

            {/* Linen Dressmaker Back Torso */}
            <path
              d="M78 28 L77 45 C65 49, 48 52, 43 57 C41 64, 46 77, 52 88 C58 103, 66 116, 65 129 C63 145, 51 163, 52 183 C53 196, 58 205, 62 211 L118 211 C122 205, 127 196, 128 183 C129 163, 117 145, 115 129 C114 116, 122 103, 128 88 C134 77, 139 64, 137 57 C132 52, 115 49, 103 45 L102 28 Z"
              fill="url(#linenFront)"
              stroke="#b8ab99"
              strokeWidth="1.2"
            />

            {/* Center-Back Seam & Back Princess Seams */}
            <line x1="90" y1="45" x2="90" y2="211" stroke="#c4b7a5" strokeWidth="0.9" />
            <path
              d="M72 52 C69 80, 69 102, 72 129 C74 156, 72 184, 71 211"
              fill="none"
              stroke="#c4b7a5"
              strokeWidth="0.85"
            />
            <path
              d="M108 52 C111 80, 111 102, 108 129 C106 156, 108 184, 109 211"
              fill="none"
              stroke="#c4b7a5"
              strokeWidth="0.85"
            />

            {/* Brass Stand Pole & Base */}
            <rect x="87.5" y="211" width="5" height="44" fill="url(#brassGrad)" />
            <rect x="84" y="250" width="12" height="5" rx="1" fill="url(#brassGrad)" />
            <ellipse cx="90" cy="258" rx="34" ry="5.5" fill="url(#brassGrad)" />

            {/* SHOULDER MEASUREMENT (Taken across Back Tip-to-Tip) */}
            <line
              x1="43"
              y1="57"
              x2="137"
              y2="57"
              stroke={strokeFor("shoulder")}
              strokeWidth={widthFor("shoulder")}
              opacity={opacityFor("shoulder")}
            />
            <circle
              cx="43"
              cy="57"
              r="3"
              fill={strokeFor("shoulder")}
              opacity={opacityFor("shoulder")}
            />
            <circle
              cx="137"
              cy="57"
              r="3"
              fill={strokeFor("shoulder")}
              opacity={opacityFor("shoulder")}
            />

            {/* BACK NECK DEPTH */}
            <path
              d="M75 46 Q90 66 105 46"
              fill="none"
              stroke={strokeFor("backNeckDepth")}
              strokeWidth={widthFor("backNeckDepth")}
              opacity={opacityFor("backNeckDepth")}
            />
          </svg>
        </div>
      </div>

      {/* LOWER BODY DIAGRAM (ORIGINAL VERSION) */}
      <div
        className={`bg-white rounded-xl border p-3 text-center transition ${
          isLowerActive ? "border-[#5c1218] ring-1 ring-[#5c1218]/20" : "border-stone-200"
        }`}
      >
        <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mb-1">
          Lower Body — {bottomStyle}
        </p>
        <svg viewBox="0 0 220 175" className="w-full h-36 mx-auto">
          {bottomStyle === "Chaniya" ? (
            <path
              d="M75 18 L145 18 L185 155 L35 155 Z"
              fill="#f6efe6"
              stroke="#a8a29e"
              strokeWidth="1.5"
            />
          ) : bottomStyle === "Salwar" ? (
            <path
              d="M72 18 L148 18 L168 95 L138 155 L116 155 L110 85 L104 155 L82 155 L52 95 Z"
              fill="#f6efe6"
              stroke="#a8a29e"
              strokeWidth="1.5"
            />
          ) : (
            <path
              d="M74 18 L146 18 L152 155 L124 155 L110 72 L96 155 L68 155 Z"
              fill="#f6efe6"
              stroke="#a8a29e"
              strokeWidth="1.5"
            />
          )}

          {/* Bottom Length */}
          <line
            x1="194"
            y1="18"
            x2="194"
            y2="155"
            strokeDasharray="3 2"
            stroke={strokeFor("bottomLength")}
            strokeWidth={widthFor("bottomLength")}
            opacity={opacityFor("bottomLength")}
          />
          {/* Thigh */}
          <line
            x1="71"
            y1="56"
            x2="106"
            y2="56"
            stroke={strokeFor("thigh")}
            strokeWidth={widthFor("thigh")}
            opacity={opacityFor("thigh")}
          />
          {/* Knee Around */}
          <line
            x1="70"
            y1="102"
            x2="101"
            y2="102"
            stroke={strokeFor("kneeAround")}
            strokeWidth={widthFor("kneeAround")}
            opacity={opacityFor("kneeAround")}
          />
          {/* Bottom / Ankle Round */}
          <line
            x1="68"
            y1="152"
            x2="96"
            y2="152"
            stroke={strokeFor("bottom")}
            strokeWidth={widthFor("bottom")}
            opacity={opacityFor("bottom")}
          />
        </svg>
      </div>
      </div>
  );
}
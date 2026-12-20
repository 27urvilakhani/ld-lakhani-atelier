export const ORDER_STAGES = [
  { id: 0, label: "Order Placed", short: "Placed" },
  { id: 1, label: "Fabric & Cut", short: "Cutting" },
  { id: 2, label: "Stitching", short: "Stitching" },
  { id: 3, label: "Embroidery / Work", short: "Work" },
  { id: 4, label: "Finishing & Trial", short: "Finishing" },
  { id: 5, label: "Ready for Delivery", short: "Ready" }
];

export const GARMENT_TYPES = [
  "Blouse",
  "Kurti",
  "Salwar Suit",
  "Lehenga",
  "Dress",
  "Trousers",
  "Bridal Lehenga",
  "Anarkali Suit",
  "Indo-Western Gown",
  "Custom Outfit"
];

export const BOTTOM_STYLES = ["Chaniya", "Pant", "Salwar"];

export const APPOINTMENT_TYPES = [
  "Measurement Appointment",
  "Trial / Fitting",
  "Design Consultation",
  "Delivery Pickup"
];

export const UPPER_MEASUREMENT_FIELDS = [
  { key: "shoulder", label: "Shoulder (in)", hint: "Across back shoulder tip to tip (in)", zone: "back" },
  { key: "frontNeckDepth", label: "Front Neck Depth (in)", hint: "Shoulder to front neck (in)", zone: "front" },
  { key: "backNeckDepth", label: "Back Neck Depth (in)", hint: "Nape to back neck (in)", zone: "back" },
  { key: "dartLength", label: "Dart Length (in)", hint: "Shoulder to bust apex (in)", zone: "front" },
  { key: "bust", label: "Bust / Chest (in)", hint: "Fullest part around (in)", zone: "front" },
  { key: "upperWaist", label: "Upper Waist (in)", hint: "Under-bust line (in)", zone: "front" },
  { key: "waist", label: "Waist (in)", hint: "Natural waistline (in)", zone: "front" },
  { key: "hip", label: "Hip (in)", hint: "Fullest hip round (in)", zone: "front" },
  { key: "sleeveLength", label: "Sleeve Length (in)", hint: "Shoulder to wrist/elbow (in)", zone: "front" },
  { key: "topLength", label: "Top / Blouse Length (in)", hint: "Shoulder down to hem (in)", zone: "front" }
];

export const LOWER_MEASUREMENT_FIELDS = [
  { key: "bottomLength", label: "Length (in)", hint: "Waist down to ankle (in)", zone: "lower" },
  { key: "thigh", label: "Thigh (in)", hint: "Individual thigh round (in)", zone: "lower" },
  { key: "kneeAround", label: "Knee Around (in)", hint: "Around the knee (in)", zone: "lower" },
  { key: "bottom", label: "Bottom (in)", hint: "Ankle / hem round (in)", zone: "lower" }
];

export const EMPTY_MEASUREMENTS = {
  shoulder: "",
  frontNeckDepth: "",
  backNeckDepth: "",
  dartLength: "",
  bust: "",
  upperWaist: "",
  waist: "",
  hip: "",
  sleeveLength: "",
  topLength: "",
  bottomStyle: "Pant",
  bottomLength: "",
  thigh: "",
  kneeAround: "",
  bottom: ""
};

// Allows only valid positive decimal/whole numbers (blocks letters/alphabets)
export function sanitizeInchInput(raw) {
  const cleaned = String(raw || "").replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  if (parts.length > 2) {
    return `${parts[0]}.${parts.slice(1).join("")}`;
  }
  return cleaned;
}

// Validates YYYY-MM-DD delivery date so invalid years like 0005 are rejected
export function validateDeliveryDate(dateStr) {
  if (!dateStr) return null; // Optional if TBD
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr).trim());
  if (!match) {
    return "Please choose a valid delivery date (YYYY-MM-DD).";
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const currentYear = new Date().getFullYear();

  if (year < currentYear || year > currentYear + 3) {
    return `Invalid delivery year (${year}). Year must be between ${currentYear} and ${currentYear + 3}.`;
  }

  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return "Please enter a real calendar date for delivery.";
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (parsed < today) {
    return "Delivery date cannot be in the past.";
  }
  return null;
}

// Enforces mandatory numeric measurements in inches OR uploaded measurement slip photo
export function validateMandatoryMeasurements(measurementMode, measurements, measurementPhoto) {
  if (measurementMode === "photo") {
    if (!measurementPhoto) {
      return "Measurements are mandatory: please upload a clear photo of the measurement slip.";
    }
    return null;
  }

  for (const f of UPPER_MEASUREMENT_FIELDS) {
    const val = String(measurements[f.key] || "").trim();
    const num = Number(val);
    if (!val || Number.isNaN(num) || num <= 0 || num > 120) {
      return `"${f.label}" must be a valid number in inches (between 1 and 120). Alphabets are not allowed.`;
    }
  }

  for (const f of LOWER_MEASUREMENT_FIELDS) {
    const label =
      f.key === "bottomLength" ? `${measurements.bottomStyle || "Pant"} Length (in)` : f.label;
    const val = String(measurements[f.key] || "").trim();
    const num = Number(val);
    if (!val || Number.isNaN(num) || num <= 0 || num > 120) {
      return `"${label}" must be a valid number in inches (between 1 and 120). Alphabets are not allowed.`;
    }
  }
  return null;
}
export function generateAtelierUserId() {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `LA-${randomDigits}`;
}

export function generateBusinessCode(businessName = "BIZ") {
  const prefix =
    businessName
      .replace(/[^a-zA-Z]/g, "")
      .toUpperCase()
      .slice(0, 4)
      .padEnd(3, "X") || "BIZ";
  const digits = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${digits}`;
}

export function compressImageFile(file, maxWidth = 850, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function formatINR(num) {
  const val = Number(num) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(val);
}
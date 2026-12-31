const PRODUCTS = {
  "science-shorts": {
    id: "science-shorts",
    name: "3D Science Shorts Skill Pack",
    amount: Number(process.env.PRODUCT_AMOUNT || 69),
    originalAmount: 229,
    driveUrl:
      process.env.DRIVE_PACK_URL ||
      "https://drive.google.com/drive/folders/1DqZUKFppyFybNnCZoedPv1bFt3cSe20b",
  },
  "lwr-animation": {
    id: "lwr-animation",
    name: "LWR Complete Animation Bundle",
    amount: Number(process.env.LWR_PRODUCT_AMOUNT || 39),
    originalAmount: 299,
    driveUrl:
      process.env.LWR_DRIVE_PACK_URL ||
      "https://drive.google.com/file/d/1kVrsgQW1uzjzviE7tQOyLrNaqY9WqU-q/view?usp=drivesdk",
  },
};

function getProduct(productId) {
  if (productId && Object.prototype.hasOwnProperty.call(PRODUCTS, productId)) {
    return PRODUCTS[productId];
  }
  return PRODUCTS["science-shorts"];
}

module.exports = { PRODUCTS, getProduct };

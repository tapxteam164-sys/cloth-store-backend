import crypto from "node:crypto";
import { prisma } from "../../config/prisma.js";
import { supabase } from "../../config/supabase.js";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function addImages(productId, files) {
  if (!supabase) throw new AppError("Image storage is not configured", 500);
  if (!files?.length) throw new AppError("Choose at least one image", 400);

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new AppError("Product not found", 404);

  const bucket = supabase.storage.from(env.SUPABASE_BUCKET);
  const uploaded = []; 

  try {
    for (const file of files) {
      const path = `${productId}/${crypto.randomUUID()}.${EXT[file.mimetype]}`;
      const { error } = await bucket.upload(path, file.buffer, { contentType: file.mimetype });
      if (error) throw new AppError("Image upload failed. Please try again.", 502);
      uploaded.push({ path, url: bucket.getPublicUrl(path).data.publicUrl });
    }
  } catch (err) {

    if (uploaded.length) await bucket.remove(uploaded.map((u) => u.path));
    throw err;
  }

  const last = await prisma.productImage.aggregate({
    where: { productId },
    _max: { position: true },
  });
  let position = (last._max.position ?? -1) + 1;

  const images = await prisma.$transaction(
    uploaded.map((u) => prisma.productImage.create({ data: { productId, url: u.url, position: position++ } }))
  );
  return { images };
}

export async function deleteImage(productId, imageId) {
  const image = await prisma.productImage.findFirst({ where: { id: imageId, productId } });
  if (!image) throw new AppError("Image not found", 404);

  await prisma.productImage.delete({ where: { id: image.id } });

  // Best effort: remove the file from storage too
  const path = image.url.split(`/${env.SUPABASE_BUCKET}/`)[1];
  if (supabase && path) await supabase.storage.from(env.SUPABASE_BUCKET).remove([path]);

  return { message: "Image deleted" };
}
// Браузер декодирует JPG/PNG/WebP, сервер принимает нормализованный PNG.
export const prepareAvatar = async (file: File) => {
  if (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Выберите JPG, PNG или WebP размером до 5 МБ.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Не удалось прочитать фото. Выберите исправный JPG, PNG или WebP.');
  });
  try {
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Не удалось подготовить фото. Выберите другой файл.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/png');
    return { url, data: url.split(',')[1] };
  } finally {
    bitmap.close();
  }
};

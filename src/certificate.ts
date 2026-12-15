type ImageDetails = { name: string; title: string; detail: string; date: string; reference: string };

export async function downloadCertificate({ name, title, detail, date, reference }: ImageDetails) {
  await document.fonts.load('700 48px Cairo', name);
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1000;
  const context = canvas.getContext('2d');
  if (!context) throw Error('Canvas unavailable');

  context.fillStyle = '#faf7ef';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#9a793c';
  context.lineWidth = 4;
  context.strokeRect(38, 38, canvas.width - 76, canvas.height - 76);
  context.lineWidth = 2;
  context.strokeRect(52, 52, canvas.width - 104, canvas.height - 104);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const line = (text: string, y: number, size: number, weight: number, rtl = true) => {
    context.fillStyle = '#18372e';
    context.direction = rtl ? 'rtl' : 'ltr';
    context.font = `${weight} ${size}px Cairo, sans-serif`;
    context.fillText(text, canvas.width / 2, y, canvas.width - 172);
  };

  line('آياتي · AYATI', 155, 35, 800);
  line('شهادة إنجاز تعليمي', 258, 70, 850);
  line('تُمنح إلى', 375, 35, 500);
  line(name, 480, 76, 850);
  line(title, 595, 45, 750);
  line(detail, 705, 32, 500);
  line('شهادة تعليمية محلية دون اعتماد رسمي.', 766, 29, 500);
  line(date, 839, 29, 700);
  line(reference, 897, 24, 500, false);

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('PNG export unavailable');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ayati-certificate.png';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

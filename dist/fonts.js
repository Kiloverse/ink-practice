window.practiceFonts = [
  {
    id: "shoujin",
    label: "瘦金体",
    family: "Practice Shoujin",
    file: "./fonts/aacui-shoujin.woff",
  },
  {
    id: "song",
    label: "宋体（系统）",
    family: '"Songti SC", "Noto Serif CJK SC", SimSun, serif',
  },
];

const practiceFontLoads = new Map();

function decodeFont(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function loadPracticeFont(font) {
  if (!font.file && !font.base64) return;
  if (!practiceFontLoads.has(font.id)) {
    const source = font.base64 ? decodeFont(font.base64) : `url("${font.file}")`;
    const face = new FontFace(font.family, source);
    document.fonts.add(face);
    const loading = face.load().catch(error => {
      document.fonts.delete(face);
      practiceFontLoads.delete(font.id);
      throw error;
    });
    practiceFontLoads.set(font.id, loading);
  }
  await practiceFontLoads.get(font.id);
}

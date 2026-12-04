const example = "空山新雨后，天气晚来秋。\n明月松间照，清泉石上流。\n竹喧归浣女，莲动下渔舟。\n随意春芳歇，王孙自可留。";
const storageKey = "kiloverse.practice.v1";
const source = document.querySelector("#source");
const fontPicker = document.querySelector("#font");
const sizePicker = document.querySelector("#size");
const sizeValue = document.querySelector("#size-value");
const practice = document.querySelector("#practice");
const empty = document.querySelector("#empty");
const fontStatus = document.querySelector("#font-status");
const printButton = document.querySelector("#print");
const fonts = window.practiceFonts;
const fontLoads = new Map();
let saved = {};

try {
  saved = JSON.parse(localStorage.getItem(storageKey)) || {};
} catch {
  // The page also works when browser storage is unavailable.
}

for (const font of fonts) {
  fontPicker.add(new Option(font.label, font.id));
}

source.value = typeof saved.text === "string" ? saved.text : example;
fontPicker.value = fonts.some(font => font.id === saved.font) ? saved.font : fonts[0].id;
if (typeof saved.size === "number") sizePicker.value = saved.size;

function updateSheet() {
  const hasText = Boolean(source.value.trim());
  practice.textContent = source.value;
  practice.hidden = !hasText;
  empty.hidden = hasText;
  printButton.disabled = !hasText;
  practice.style.fontSize = `${sizePicker.value / 16}rem`;
  sizeValue.textContent = `${sizePicker.value} px`;

  try {
    localStorage.setItem(storageKey, JSON.stringify({
      text: source.value,
      font: fontPicker.value,
      size: sizePicker.valueAsNumber,
    }));
  } catch {
    // Storage isn't required for previewing.
  }
}

function decodeFont(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function updateFont() {
  const font = fonts.find(item => item.id === fontPicker.value);
  fontStatus.hidden = true;
  practice.style.fontFamily = font.family;
  if (!font.file && !font.base64) return;

  try {
    if (!fontLoads.has(font.id)) {
      const fontSource = font.base64
        ? decodeFont(font.base64)
        : `url("${font.file}")`;
      const face = new FontFace(font.family, fontSource);
      document.fonts.add(face);
      fontLoads.set(font.id, face.load());
    }
    await fontLoads.get(font.id);
  } catch {
    fontLoads.delete(font.id);
    if (fontPicker.value !== font.id) return;
    practice.style.fontFamily = fonts.find(item => !item.file).family;
    fontStatus.textContent = `${font.label}加载失败，当前显示系统宋体。`;
    fontStatus.hidden = false;
  }
}

source.addEventListener("input", updateSheet);
sizePicker.addEventListener("input", updateSheet);
fontPicker.addEventListener("change", () => {
  updateFont();
  updateSheet();
});
document.querySelector("#example").addEventListener("click", () => {
  source.value = example;
  updateSheet();
  source.focus();
});
printButton.addEventListener("click", async () => {
  await document.fonts.ready;
  window.print();
});

updateSheet();
updateFont();

const libraryKey = "kiloverse.practice.library.v1";
const titleInput = document.querySelector("#title");
const saveButton = document.querySelector("#save");
const saveStatus = document.querySelector("#save-status");
const library = document.querySelector("#library");
const librarySearch = document.querySelector("#library-search");
const libraryList = document.querySelector("#library-list");
const libraryEmpty = document.querySelector("#library-empty");
let openedEntry = null;

function readLibrary() {
  const entries = JSON.parse(localStorage.getItem(libraryKey) || "[]");
  if (!Array.isArray(entries)) throw new TypeError("Invalid practice library");
  return entries;
}

function updateSaveButton() {
  const updating = openedEntry?.title === titleInput.value.trim();
  saveButton.textContent = updating ? "更新" : "保存";
  saveStatus.textContent = "";
}

document.querySelector("#save-form").addEventListener("submit", event => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (!title || !source.value.trim()) {
    saveStatus.textContent = "请输入标题和练字文本。";
    (title ? source : titleInput).focus();
    return;
  }

  try {
    const entries = readLibrary();
    const updating = openedEntry?.title === title;
    const id = updating
      ? openedEntry.id
      : (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
    const entry = {
      id,
      title,
      text: source.value,
      font: fontPicker.value,
      size: sizePicker.valueAsNumber,
    };
    localStorage.setItem(libraryKey, JSON.stringify([
      entry,
      ...entries.filter(item => item.id !== id),
    ]));
    openedEntry = entry;
    titleInput.value = title;
    updateSaveButton();
    saveStatus.textContent = updating ? "字帖已更新。" : "已保存到我的字帖。";
  } catch {
    saveStatus.textContent = "保存失败。请检查浏览器是否允许本地存储，或存储空间是否已满。";
  }
});

function renderLibrary() {
  libraryList.replaceChildren();
  libraryEmpty.textContent = "";
  const keyword = librarySearch.value.trim().toLocaleLowerCase();
  try {
    const entries = readLibrary();
    const matches = entries.filter(entry => entry.title.toLocaleLowerCase().includes(keyword));
    for (const entry of matches) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const title = document.createElement("strong");
      const excerpt = document.createElement("span");
      button.type = "button";
      button.className = "library-entry";
      title.textContent = entry.title;
      excerpt.textContent = entry.text.trim().replace(/\s+/g, " ").slice(0, 100);
      button.append(title, excerpt);
      button.addEventListener("click", () => {
        openedEntry = entry;
        titleInput.value = entry.title;
        source.value = entry.text;
        fontPicker.value = fonts.some(font => font.id === entry.font) ? entry.font : fonts[0].id;
        sizePicker.value = entry.size;
        updateSheet();
        updateFont();
        updateSaveButton();
        library.close();
      });
      item.append(button);
      libraryList.append(item);
    }
    if (!matches.length) {
      libraryEmpty.textContent = entries.length ? "没有找到匹配的字帖。" : "保存的字帖会出现在这里。";
    }
  } catch {
    libraryEmpty.textContent = "暂时无法读取字帖，请检查浏览器的本地存储设置。";
  }
}

titleInput.addEventListener("input", updateSaveButton);
source.addEventListener("input", updateSaveButton);
document.querySelector("#example").addEventListener("click", () => {
  openedEntry = null;
  titleInput.value = "山居秋暝";
  updateSaveButton();
});
document.querySelector("#show-library").addEventListener("click", () => {
  librarySearch.value = "";
  renderLibrary();
  library.showModal();
  librarySearch.focus();
});
librarySearch.addEventListener("input", renderLibrary);
window.addEventListener("storage", event => {
  if (event.key === libraryKey && library.open) renderLibrary();
});

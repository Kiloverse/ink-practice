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
const printSize = document.querySelector("#print-size");
const fonts = window.practiceFonts;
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
  practice.style.setProperty("--practice-font-size", `${sizePicker.value / 16}rem`);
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

async function updateFont() {
  const font = fonts.find(item => item.id === fontPicker.value);
  fontStatus.hidden = true;
  practice.style.fontFamily = font.family;
  if (!font.file && !font.base64) return;

  try {
    await loadPracticeFont(font);
  } catch {
    if (fontPicker.value !== font.id) return;
    practice.style.fontFamily = fonts.find(item => !item.file && !item.base64).family;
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
printSize.addEventListener("input", () => {
  if (printSize.value && printSize.validity.valid) {
    practice.style.setProperty("--print-font-size", `${printSize.valueAsNumber}pt`);
  } else {
    practice.style.removeProperty("--print-font-size");
  }
});
printButton.addEventListener("click", async () => {
  if (!printSize.reportValidity()) return;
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
const practicePage = document.querySelector("#practice-page");
const libraryHeading = document.querySelector("#library-heading");
const libraryLink = document.querySelector("#show-library");
const librarySearch = document.querySelector("#library-search");
const libraryList = document.querySelector("#library-list");
const libraryEmpty = document.querySelector("#library-empty");
const libraryStatus = document.querySelector("#library-status");
const libraryFilter = document.querySelector("#library-filter");
const libraryFile = document.querySelector("#library-file");
let editingId = null;
let openedEntry = null;

function readLibrary() {
  const entries = JSON.parse(localStorage.getItem(libraryKey) || "[]");
  if (!Array.isArray(entries)) throw new TypeError("Invalid practice library");
  return entries;
}

function newEntryId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function writeLibrary(entries) {
  localStorage.setItem(libraryKey, JSON.stringify(entries));
}

function normalizedLibraryText(text) {
  return text.normalize("NFC").trim().replace(/\s+/g, " ");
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
    const id = updating ? openedEntry.id : newEntryId();
    const existing = entries.find(item => item.id === id);
    const titleKey = normalizedLibraryText(title);
    const textKey = normalizedLibraryText(source.value);
    if (entries.some(item => item.id !== id && normalizedLibraryText(item.title) === titleKey)) {
      saveStatus.textContent = "已有同名的字帖，请换一个标题。";
      titleInput.focus();
      return;
    }
    const duplicate = entries.find(item => item.id !== id && normalizedLibraryText(item.text) === textKey);
    if (duplicate) {
      saveStatus.textContent = `这篇正文已保存为《${duplicate.title}》。`;
      source.focus();
      return;
    }
    const entry = {
      ...existing,
      id,
      title,
      text: source.value,
      font: fontPicker.value,
      size: sizePicker.valueAsNumber,
    };
    if (existing) {
      writeLibrary(entries.map(item => item.id === id ? entry : item));
    } else {
      entry.createdAt = Date.now();
      writeLibrary([entry, ...entries]);
    }
    openedEntry = entry;
    titleInput.value = title;
    updateSaveButton();
    saveStatus.textContent = updating ? "字帖已更新。" : "已保存到我的字帖。";
  } catch {
    saveStatus.textContent = "保存失败。请检查浏览器是否允许本地存储，或存储空间是否已满。";
  }
});

function updateEntry(id, changes) {
  const entries = readLibrary();
  if (!entries.some(entry => entry.id === id)) throw new Error("Missing entry");
  writeLibrary(entries.map(entry => entry.id === id ? { ...entry, ...changes } : entry));
  if (openedEntry?.id === id) openedEntry = { ...openedEntry, ...changes };
}

function openEntry(entry) {
  openedEntry = entry;
  titleInput.value = entry.title;
  source.value = entry.text;
  fontPicker.value = fonts.some(font => font.id === entry.font) ? entry.font : fonts[0].id;
  sizePicker.value = entry.size;
  updateSheet();
  updateFont();
  updateSaveButton();
  try {
    updateEntry(entry.id, { lastPracticedAt: Date.now() });
  } catch {
    saveStatus.textContent = "已打开字帖，未能记录练习时间。";
  }
  location.hash = "";
  showCurrentPage();
  source.focus();
}

function entryButton(label, className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  return button;
}

function renameForm(entry) {
  const form = document.createElement("form");
  form.className = "rename-form";
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 100;
  input.required = true;
  input.setAttribute("aria-label", "字帖新标题");
  input.value = entry.title;
  const saveName = entryButton("保存名称", "primary-button");
  saveName.type = "submit";
  const cancel = entryButton("取消", "text-button");
  cancel.addEventListener("click", () => {
    editingId = null;
    renderLibrary();
    document.getElementById(`rename-${entry.id}`)?.focus();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    const title = input.value.trim();
    if (!title) {
      libraryStatus.textContent = "请输入字帖标题。";
      input.focus();
      return;
    }
    try {
      const titleKey = normalizedLibraryText(title);
      if (readLibrary().some(item => item.id !== entry.id && normalizedLibraryText(item.title) === titleKey)) {
        libraryStatus.textContent = "已有同名的字帖，请换一个标题。";
        input.focus();
        return;
      }
      const isOpen = openedEntry?.id === entry.id;
      const followsSavedTitle = isOpen && titleInput.value.trim() === openedEntry.title;
      updateEntry(entry.id, { title });
      if (followsSavedTitle) titleInput.value = title;
      if (isOpen) updateSaveButton();
      editingId = null;
      renderLibrary();
      document.getElementById(`rename-${entry.id}`)?.focus();
      libraryStatus.textContent = "已重命名字帖。";
    } catch {
      libraryStatus.textContent = "无法保存名称，请检查浏览器的本地存储。";
    }
  });
  form.append(input, saveName, cancel);
  return form;
}

function libraryRow(entry) {
  const row = document.createElement("li");
  if (editingId === entry.id) {
    row.append(renameForm(entry));
    return row;
  }
  const open = entryButton("", "library-entry");
  const title = document.createElement("strong");
  const excerpt = document.createElement("span");
  title.textContent = entry.title;
  excerpt.textContent = entry.text.trimStart().split(/\r\n|[\n\r]/, 1)[0].trimEnd();
  open.append(title, excerpt);
  open.addEventListener("click", () => openEntry(entry));

  const actions = document.createElement("div");
  actions.className = "entry-actions";
  const favorite = entryButton(entry.favorite ? "已收藏" : "收藏", "text-button favorite");
  favorite.id = `favorite-${entry.id}`;
  favorite.setAttribute("aria-label", `收藏《${entry.title}》`);
  favorite.setAttribute("aria-pressed", String(Boolean(entry.favorite)));
  favorite.addEventListener("click", () => {
    try {
      updateEntry(entry.id, { favorite: !entry.favorite });
      renderLibrary();
      (document.getElementById(favorite.id) ?? libraryFilter).focus();
      libraryStatus.textContent = entry.favorite ? "已取消收藏。" : "已收藏。";
    } catch {
      libraryStatus.textContent = "无法保存收藏，请检查浏览器的本地存储。";
    }
  });
  const rename = entryButton("重命名", "text-button");
  rename.id = `rename-${entry.id}`;
  rename.setAttribute("aria-label", `重命名《${entry.title}》`);
  rename.addEventListener("click", () => {
    editingId = entry.id;
    renderLibrary();
    const input = libraryList.querySelector(".rename-form input");
    input?.focus();
    input?.select();
  });
  const remove = entryButton("删除", "text-button");
  remove.setAttribute("aria-label", `删除《${entry.title}》`);
  remove.addEventListener("click", () => {
    if (!window.confirm(`删除《${entry.title}》？此操作无法撤销。`)) return;
    try {
      const entries = readLibrary();
      const remaining = entries.filter(item => item.id !== entry.id);
      if (remaining.length !== entries.length) writeLibrary(remaining);
      if (openedEntry?.id === entry.id) {
        openedEntry = null;
        updateSaveButton();
      }
      if (editingId === entry.id) editingId = null;
      renderLibrary();
      librarySearch.focus();
      libraryStatus.textContent = "已删除字帖。";
    } catch {
      libraryStatus.textContent = "删除失败，请检查浏览器的本地存储。";
    }
  });
  actions.append(favorite, rename, remove);
  row.append(open, actions);
  return row;
}

function renderLibrary() {
  libraryList.replaceChildren();
  libraryEmpty.textContent = "";
  const keyword = librarySearch.value.trim().toLocaleLowerCase();
  try {
    let entries = readLibrary();
    if (libraryFilter.value === "recent") {
      entries = entries.filter(entry => entry.lastPracticedAt)
        .sort((a, b) => b.lastPracticedAt - a.lastPracticedAt);
    } else {
      if (libraryFilter.value === "favorites") entries = entries.filter(entry => entry.favorite);
      entries.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    }
    const matches = entries.filter(entry => entry.title.toLocaleLowerCase().includes(keyword));
    for (const entry of matches) libraryList.append(libraryRow(entry));
    if (!matches.length) {
      libraryEmpty.textContent = keyword ? "没有找到匹配的字帖。"
        : { all: "保存的字帖会出现在这里。", recent: "打开字帖后会记录在这里。", favorites: "收藏的字帖会出现在这里。" }[libraryFilter.value];
    }
  } catch {
    libraryEmpty.textContent = "暂时无法读取字帖，请检查浏览器的本地存储设置。";
  }
}

function exportLibrary() {
  try {
    const bundle = { format: "ink-practice-library", version: 1, entries: readLibrary() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "ink-practice-library.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    libraryStatus.textContent = `已导出 ${bundle.entries.length} 篇字帖。`;
  } catch {
    libraryStatus.textContent = "导出失败，无法读取当前字帖库。";
  }
}

function validateEntry(entry) {
  if (!entry || typeof entry.id !== "string" || !entry.id || entry.id.length > 128 ||
      typeof entry.title !== "string" || !entry.title.trim() || entry.title.length > 100 ||
      typeof entry.text !== "string" || !entry.text.trim() ||
      typeof entry.font !== "string" || !Number.isFinite(entry.size)) {
    throw new Error("Invalid entry");
  }
  return {
    id: entry.id,
    title: entry.title.trim(),
    text: entry.text,
    font: fonts.some(font => font.id === entry.font) ? entry.font : fonts[0].id,
    size: Math.min(112, Math.max(32, Math.round(entry.size / 4) * 4)),
    favorite: entry.favorite === true,
    createdAt: Number.isFinite(entry.createdAt) && entry.createdAt > 0 ? entry.createdAt : undefined,
    lastPracticedAt: Number.isFinite(entry.lastPracticedAt) && entry.lastPracticedAt > 0 ? entry.lastPracticedAt : 0,
  };
}

function mergeLibrary(current, imported) {
  const ids = new Set(current.map(entry => entry.id));
  const titles = new Set(current.map(entry => normalizedLibraryText(entry.title)));
  const texts = new Set(current.map(entry => normalizedLibraryText(entry.text)));
  const added = [];
  for (const entry of imported) {
    const title = normalizedLibraryText(entry.title);
    const text = normalizedLibraryText(entry.text);
    if (titles.has(title) || texts.has(text)) continue;
    if (ids.has(entry.id)) entry.id = newEntryId();
    ids.add(entry.id);
    titles.add(title);
    texts.add(text);
    added.push(entry);
  }
  return added;
}

async function importLibrary(file) {
  let imported;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error("File is too large");
    const bundle = JSON.parse(await file.text());
    if (bundle?.format !== "ink-practice-library" || bundle.version !== 1 || !Array.isArray(bundle.entries)) {
      throw new Error("Invalid library");
    }
    imported = bundle.entries.map(validateEntry);
  } catch {
    libraryStatus.textContent = "无法导入。请选择从此网站导出的 JSON 字帖库。";
    return;
  }
  try {
    const current = readLibrary();
    const added = mergeLibrary(current, imported);
    const importedAt = Date.now();
    for (const entry of added) entry.createdAt ??= importedAt;
    if (added.length) writeLibrary([...added, ...current]);
    editingId = null;
    librarySearch.value = "";
    libraryFilter.value = "all";
    renderLibrary();
    libraryStatus.textContent = `已导入 ${added.length} 篇，跳过 ${imported.length - added.length} 篇重复字帖。`;
  } catch {
    libraryStatus.textContent = "导入失败，请检查浏览器是否有足够的存储空间。";
  }
}

titleInput.addEventListener("input", updateSaveButton);
source.addEventListener("input", updateSaveButton);
document.querySelector("#example").addEventListener("click", () => {
  openedEntry = null;
  titleInput.value = "山居秋暝";
  updateSaveButton();
});
function showCurrentPage() {
  const showingLibrary = location.hash === "#library";
  if (library.hidden === !showingLibrary) return;
  library.hidden = !showingLibrary;
  practicePage.hidden = showingLibrary;
  document.title = showingLibrary ? "我的字帖 · 千墨斋" : "千墨斋 · 临摹字帖";
  if (showingLibrary) {
    libraryLink.setAttribute("aria-current", "page");
    editingId = null;
    librarySearch.value = "";
    libraryFilter.value = "all";
    libraryStatus.textContent = "";
    renderLibrary();
    libraryHeading.focus();
  } else {
    libraryLink.removeAttribute("aria-current");
    libraryLink.focus();
  }
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", showCurrentPage);
showCurrentPage();
for (const [control, event] of [[librarySearch, "input"], [libraryFilter, "change"]]) {
  control.addEventListener(event, () => {
    editingId = null;
    libraryStatus.textContent = "";
    renderLibrary();
  });
}
document.querySelector("#library-export").addEventListener("click", exportLibrary);
document.querySelector("#library-import").addEventListener("click", () => libraryFile.click());
libraryFile.addEventListener("change", () => {
  const file = libraryFile.files[0];
  libraryFile.value = "";
  if (file) importLibrary(file);
});
window.addEventListener("storage", event => {
  if (event.key === libraryKey && !library.hidden && !editingId) renderLibrary();
});

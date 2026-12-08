(() => {
  const root = document.documentElement;
  const theme = document.querySelector("#theme");
  const focus = document.querySelector("#focus");
  const dialog = document.querySelector("#appearance");
  const status = document.querySelector("#appearance-status");
  const fontFile = document.querySelector("#font-file");
  const localOptions = document.querySelector("#local-font-options");
  const localSearch = document.querySelector("#local-font-search");
  const localSelect = document.querySelector("#local-font");
  const applyLocal = document.querySelector("#apply-local-font");
  const practiceOptions = document.querySelector("#practice-font-options");
  const practiceSelect = document.querySelector("#interface-practice-font");
  const practiceFonts = window.practiceFonts.filter(font => font.file || font.base64);
  for (const font of practiceFonts) practiceSelect.add(new Option(font.label, font.id));
  practiceOptions.hidden = !practiceFonts.length;
  const fontActions = [practiceSelect, applyLocal, document.querySelector("#choose-font"), document.querySelector("#reset-font")];
  const themeKey = "kiloverse.practice.theme.v1";
  let localFonts = [];
  let activeFace;
  let activeName = "系统字体";
  let activePracticeId = "";
  let database;
  let fontBusy = false;

  function applyTheme() {
    root.dataset.theme = theme.value;
    try { localStorage.setItem(themeKey, theme.value); } catch { /* The theme remains active. */ }
  }

  try {
    const savedTheme = localStorage.getItem(themeKey);
    if (Array.from(theme.options).some(option => option.value === savedTheme)) theme.value = savedTheme;
  } catch { /* Use the default theme. */ }
  applyTheme();
  theme.addEventListener("change", applyTheme);

  function setFocus(enabled) {
    document.body.classList.toggle("focus-mode", enabled);
    focus.setAttribute("aria-pressed", String(enabled));
    focus.textContent = enabled ? "退出专注" : "专注临摹";
  }
  focus.addEventListener("click", () => setFocus(!document.body.classList.contains("focus-mode")));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !document.querySelector("dialog[open]")) setFocus(false);
  });

  function fontDatabase() {
    database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open("kiloverse-practice-fonts", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("preferences");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return database;
  }

  async function fontPreference(mode, operation) {
    const db = await fontDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction("preferences", mode);
      const request = operation(transaction.objectStore("preferences"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  }

  async function activateFont({ name, blob, practiceId }) {
    let face;
    let family = '"Practice Interface"';
    if (practiceId) {
      const font = practiceFonts.find(item => item.id === practiceId);
      if (!font) throw new Error("Unknown practice font");
      await loadPracticeFont(font);
      family = JSON.stringify(font.family);
      name = font.label;
    } else {
      face = new FontFace("Practice Interface", await blob.arrayBuffer());
      await face.load();
      document.fonts.add(face);
    }
    if (activeFace) document.fonts.delete(activeFace);
    activeFace = face;
    activeName = name;
    activePracticeId = practiceId || "";
    practiceSelect.value = activePracticeId;
    root.style.setProperty("--custom-interface-font", family);
  }

  function setBusy(busy) {
    fontBusy = busy;
    for (const button of fontActions) button.disabled = busy;
    if (!busy) applyLocal.disabled = !localSelect.options.length;
  }

  async function changeFont(getFont, failureMessage) {
    setBusy(true);
    status.textContent = "正在加载字体…";
    try {
      const font = await getFont();
      await activateFont(font);
      try {
        await fontPreference("readwrite", store => store.put(font, "interface"));
        status.textContent = `当前字体：${activeName}。已保存到此浏览器。`;
      } catch {
        status.textContent = `当前字体：${activeName}。浏览器无法保存字体，下次需重新选择。`;
      }
    } catch {
      practiceSelect.value = activePracticeId;
      status.textContent = failureMessage ?? "无法加载此字体。请选择可用的 TTF、OTF、WOFF 或 WOFF2 文件。";
    } finally {
      setBusy(false);
    }
  }

  function showMatchingFonts() {
    const query = localSearch.value.trim().toLocaleLowerCase();
    const matches = localFonts.filter(font => font.fullName.toLocaleLowerCase().includes(query));
    localSelect.replaceChildren(...matches.map(font => new Option(font.fullName, font.postscriptName)));
    applyLocal.disabled = fontBusy || !matches.length;
    status.textContent = matches.length ? "" : "没有找到匹配的字体。";
  }

  document.querySelector("#show-appearance").addEventListener("click", () => {
    status.textContent = `当前字体：${activeName}。`;
    dialog.showModal();
  });
  document.querySelector("#list-fonts").addEventListener("click", async event => {
    const button = event.currentTarget;
    if (typeof window.queryLocalFonts !== "function") {
      status.textContent = "此浏览器无法列出本机字体。你可以选择字体文件。";
      return;
    }
    button.disabled = true;
    try {
      localFonts = (await window.queryLocalFonts()).sort((a, b) => a.fullName.localeCompare(b.fullName));
      localOptions.hidden = false;
      showMatchingFonts();
      localSearch.focus();
    } catch {
      status.textContent = "未能访问本机字体。你可以选择字体文件。";
    } finally {
      button.disabled = false;
    }
  });
  practiceSelect.addEventListener("change", () => {
    const practiceId = practiceSelect.value;
    if (practiceId) {
      changeFont(() => ({ practiceId }), "无法加载这款临摹字体。");
    } else {
      practiceSelect.value = activePracticeId;
    }
  });
  localSearch.addEventListener("input", showMatchingFonts);
  applyLocal.addEventListener("click", () => {
    const font = localFonts.find(item => item.postscriptName === localSelect.value);
    if (font) changeFont(async () => ({ name: font.fullName, blob: await font.blob() }));
  });
  document.querySelector("#choose-font").addEventListener("click", () => fontFile.click());
  fontFile.addEventListener("change", () => {
    const file = fontFile.files[0];
    fontFile.value = "";
    if (file) changeFont(() => ({ name: file.name, blob: file }));
  });
  document.querySelector("#reset-font").addEventListener("click", async () => {
    setBusy(true);
    if (activeFace) document.fonts.delete(activeFace);
    activeFace = null;
    activeName = "系统字体";
    activePracticeId = "";
    practiceSelect.value = "";
    root.style.removeProperty("--custom-interface-font");
    try {
      await fontPreference("readwrite", store => store.delete("interface"));
      status.textContent = "已恢复系统字体。";
    } catch {
      status.textContent = "本次已恢复系统字体，浏览器可能无法保存此设置。";
    } finally {
      setBusy(false);
    }
  });

  setBusy(true);
  fontPreference("readonly", store => store.get("interface"))
    .then(async font => {
      if (!font) return;
      await activateFont(font);
      if (dialog.open) status.textContent = `当前字体：${activeName}。`;
    })
    .catch(() => { /* The interface can use the system font. */ })
    .finally(() => setBusy(false));
})();

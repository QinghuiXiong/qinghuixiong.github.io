(() => {
  const translations = Array.from(document.querySelectorAll("[data-zh]"), element => ({
    element, english: element.textContent, chinese: element.dataset.zh
  }));
  const ariaLabels = Array.from(document.querySelectorAll("[data-zh-label]"), element => ({
    element, english: element.getAttribute("aria-label"), chinese: element.dataset.zhLabel
  }));
  const viewLinks = Array.from(document.querySelectorAll("[data-view]"));
  const photo = document.querySelector("[data-zh-alt]");
  const englishAlt = photo.alt;
  let lastRoute = "";

  function showView() {
    for (const link of viewLinks) {
      document.getElementById("panel-" + link.dataset.view).hidden = !link.hasAttribute("aria-current");
    }
    if (location.hash === "#experiment/meadow-05" && lastRoute !== location.hash) {
      const camera = document.getElementById("camera");
      if (camera.options.length > 1) {
        document.getElementById("reset").click();
        for (const [id, value, event] of [
          ["noise", "1", "input"], ["sample", "0", "change"],
          ["edge-mode", "all", "change"], ["camera", "5", "change"]
        ]) {
          const control = document.getElementById(id);
          control.value = value;
          control.dispatchEvent(new Event(event));
        }
        lastRoute = location.hash;
      }
    } else {
      lastRoute = location.hash;
    }
    window.dispatchEvent(new Event("camera-layout"));
  }

  function translateLab() {
    const chinese = document.documentElement.lang.startsWith("zh");
    for (const entry of translations) entry.element.textContent = chinese ? entry.chinese : entry.english;
    for (const entry of ariaLabels) entry.element.setAttribute("aria-label", chinese ? entry.chinese : entry.english);
    photo.alt = chinese ? photo.dataset.zhAlt : englishAlt;
    document.getElementById("site-root").dataset.language = chinese ? "zh" : "en";
    document.title = document.getElementById("project-title").textContent + (chinese ? " — 熊清辉" : " — Qinghui Xiong");
    document.querySelector('meta[name="description"]').content = document.querySelector(".camera-heading > p").textContent;
    window.dispatchEvent(new Event("camera-language"));
  }

  window.addEventListener("project-language", translateLab);
  window.addEventListener("hashchange", showView);
  window.addEventListener("pageshow", showView);
  translateLab();
  showView();
})();

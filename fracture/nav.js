(() => {
  const current = document.body.dataset.page;
  for (const link of document.querySelectorAll("main a[href], footer a[href]")) {
    const href = link.getAttribute("href");
    const [path] = href.split(/[?#]/, 1);
    if (!/^[\w-]+\.html$/.test(path)) continue;
    const destination = new URL(href, document.baseURI);
    destination.searchParams.set("lang", atlasLang);
    destination.searchParams.set("from", current);
    link.setAttribute("href", path + destination.search + destination.hash);
  }
})();

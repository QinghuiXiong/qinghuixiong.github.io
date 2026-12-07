const tabs = [...document.querySelectorAll("[data-pane]")];
function select(id) {
  tabs.forEach(button => {
    const active = button.dataset.pane === id;
    button.setAttribute("aria-pressed", String(active));
    document.getElementById(button.dataset.pane).hidden = !active;
  });
}
tabs.forEach(button => button.addEventListener("click",() => select(button.dataset.pane)));
if (location.protocol === "file:") {
  // Local files have distinct origins in some browsers. Create the download
  // from the bundled replay to keep the offline copy usable.
  document.querySelector("a[download]").addEventListener("click",event=>{
    event.preventDefault();
    const data=new Blob([JSON.stringify(fractureReplay)],{type:"application/json"});
    const link=document.createElement("a"),url=URL.createObjectURL(data);
    link.href=url;link.download="fracture-atlas-replay.json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  });
}

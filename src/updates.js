(() => {
  const open = window.openDiagnostics;
  window.openDiagnostics = () => {
    open();
    const button = document.createElement("button");
    button.textContent = "Проверить обновления · __VERSION__";
    button.onclick = () => parent.dispatchEvent(new CustomEvent("bipovo-check"));
    document.getElementById("faultList").before(button);
  };
})();

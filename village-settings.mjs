export function simplifySettings(source) {
  return source
    .replace(
      /function design\(\) \{[\s\S]*?function progress\(\)/,
      "function progress()",
    )
    .replace(/    case "design":[\s\S]*?    case "sound":/, '    case "sound":')
    .replace(/    case "light":[\s\S]*?    case "room":/, '    case "room":')
    .replace('light = "system"', 'light = "dark"')
    .replace(/action\("design",[^\n]*\+/, "")
    .replace('"<h3>Личные</h3>" +', '"<h3>Личные</h3>" + caseEditor() +')
    .replace(
      /function prefs\(\) \{/,
      `function caseEditor(){
      return '<div class="caseEditor"><div id="casePreview">'+computer(me)+'</div><label for="caseColor">Мой компьютер<small id="caseHex">'+me.color.toUpperCase()+'</small></label><input id="caseColor" aria-label="Цвет корпуса" type="color" value="'+me.color+'"><button id="resetCase">Сбросить</button></div>';
    }
    function prefs(){`,
    )
    .replace(
      "      prefs();",
      '      prefs(); $("caseColor").oninput=e=>paintCase(e.target.value);$("resetCase").onclick=()=>paintCase("#ffbb79");',
    )
    .replaceAll("Открыть офис", "Открыть избу")
    .replace("Статус и таймер", "Статус, таймер и рация");
}

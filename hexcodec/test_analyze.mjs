import { ProgramReader } from "./analyze_program.mjs";
const app = (html, js) => [{ path: "index.html", text: html }, { path: "app.js", text: js }];
// programs it has read before (small test programs written for this check)
const seen = [
  app(`<button id="add">Add</button><input id="name" type="text"><ul id="list"></ul>`,
      `const add = document.getElementById("add"); const name = document.getElementById("name"); const list = document.getElementById("list");
       add.addEventListener("click", () => { const li = document.createElement("li"); li.textContent = name.value; list.appendChild(li); });`),
  app(`<form id="login"></form><input id="user" type="text"><div id="msg"></div>`,
      `const login = document.getElementById("login"); const user = document.getElementById("user"); const msg = document.getElementById("msg");
       login.addEventListener("submit", e => { e.preventDefault(); msg.textContent = "hi " + user.value; });`),
  app(`<button id="go">Go</button><input id="q" type="text"><div id="out"></div>`,
      `const go = document.getElementById("go"); const q = document.getElementById("q"); const out = document.getElementById("out");
       go.addEventListener("click", () => { out.innerHTML = q.value.toUpperCase(); });`),
];
const R = new ProgramReader(); seen.forEach(p => R.read(p));
console.log("learned what parts normally have:", ["button", "form", "input-text", "div", "ul"].map(k => `${k} -> ${R.expected(k).join(", ")}`).join(" | "));
// a new, half-finished program dropped in
const dropped = app(`<button id="save">Save</button><button id="clear">Clear</button><input id="title" type="text"><div id="preview"></div><form id="settings"></form>`,
  `const save = document.getElementById("save"); const title = document.getElementById("title"); const preview = document.getElementById("preview");
   save.addEventListener("click", () => { storeNote(title.value); });`);
const r = R.analyze(dropped);
console.log("\nhealth:", r.health);
console.log("errors (health.js):"); r.errors.forEach(e => console.log("  ", e));
console.log("gaps (DISEMINER, nothing crashes for these):"); r.gaps.forEach(g => console.log("  ", g.where, "is missing", g.missing));

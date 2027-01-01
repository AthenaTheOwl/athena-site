export const styles = `
:host { display: block; margin: 2rem 0; }
* { box-sizing: border-box; }
.paper { --ink: #1c1b18; --soft: #5b564b; --rule: #cbc2af; --pen: #0b5f58; --warn: #a3341f; --sheet: #fffdf7; --tint: #f1ebdd;
  container-type: inline-size; background: var(--sheet); color: var(--ink); border: 1px solid var(--rule); border-top: 6px solid var(--ink);
  padding: 1.25rem 1.25rem 1.5rem; font: 1rem/1.6 ui-sans-serif, system-ui, sans-serif; text-align: left; white-space: normal; }
p { margin: 0 0 0.9rem; max-width: 40rem; }
h2 { font-size: 1.5rem; line-height: 1.2; margin: 0 0 0.5rem; font-weight: 650; }
h3 { font-size: 1.2rem; line-height: 1.3; margin: 0 0 0.5rem; font-weight: 650; }
h2:focus, h3:focus { outline: none; }
a { color: var(--pen); }
.tag { font-family: ui-monospace, Consolas, monospace; margin: 0 0 0.25rem; color: var(--soft); }
.note { color: var(--soft); }
.fields { margin: 1rem 0 0; border-top: 1px solid var(--rule); }
.fields div { display: flex; flex-wrap: wrap; gap: 0 1rem; justify-content: space-between; border-bottom: 1px solid var(--rule); padding: 0.45rem 0; }
.fields dt { color: var(--soft); }
.fields dd { margin: 0; font-weight: 600; text-align: right; }
.fields .blank { min-width: 8rem; border: 1px dashed var(--soft); padding: 0 0.5rem; text-align: center; }
.fields .quiet { font-weight: 400; color: var(--soft); }
.fields .written { color: var(--pen); font: italic 600 1.1rem/1.5 Georgia, "Times New Roman", serif; }
.step { margin-top: 1.75rem; padding-top: 1.25rem; border-top: 1px solid var(--rule); scroll-margin: 1rem; }
fieldset { border: 0; margin: 1rem 0 0; padding: 0; min-width: 0; }
legend { padding: 0; margin-bottom: 0.5rem; font-weight: 600; }
.choices { display: grid; gap: 0.5rem; }
.sure { display: flex; flex-wrap: wrap; gap: 0.5rem; }
fieldset label { display: flex; gap: 0.65rem; align-items: center; min-height: 44px; padding: 0.5rem 0.8rem; border: 1px solid #8d8571; background: var(--sheet); cursor: pointer; }
fieldset label:hover { background: var(--tint); }
fieldset label:has(input:checked) { border-color: var(--pen); box-shadow: inset 0 0 0 1px var(--pen); background: #e8f1ec; }
fieldset:disabled label { cursor: default; }
fieldset:disabled label:not(:has(input:checked)) { border-color: var(--rule); color: var(--soft); background: none; }
input[type=radio] { accent-color: var(--pen); width: 1.1rem; height: 1.1rem; margin: 0; flex: none; }
button { font: inherit; font-weight: 600; min-height: 44px; padding: 0.5rem 1.1rem; margin-top: 1rem; cursor: pointer; border: 1px solid var(--ink); background: var(--ink); color: var(--sheet); }
button:hover { background: #3a372f; }
button.again { background: none; color: var(--ink); }
button.again:hover { background: var(--tint); }
button:disabled { opacity: 0.55; cursor: default; }
:focus-visible { outline: 3px solid #b45309; outline-offset: 2px; }
.missing { color: var(--warn); margin: 0.5rem 0 0; min-height: 1.6em; }
.range { display: grid; grid-template-columns: 1fr auto; gap: 0 1rem; align-items: baseline; margin-top: 1rem; max-width: 40rem; }
.range label { font-weight: 600; }
.range output { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--pen); font-size: 1.2rem; }
.range input { grid-column: 1 / -1; width: 100%; height: 44px; margin: 0; accent-color: var(--pen); }
.reply { border-left: 4px solid var(--pen); padding-left: 1rem; }
.reply.hot { border-color: var(--warn); }
table { border-collapse: collapse; width: 100%; margin: 0 0 1rem; font-variant-numeric: tabular-nums; }
caption { text-align: left; color: var(--soft); padding-bottom: 0.3rem; }
th, td { border-bottom: 1px solid var(--rule); padding: 0.45rem 0.5rem 0.45rem 0; text-align: right; vertical-align: top; }
th:first-child, td:first-child { text-align: left; }
th { font-weight: 600; }
@container (max-width: 24rem) { .four tr { display: grid; grid-template-columns: repeat(3, 1fr); border-bottom: 1px solid var(--rule); } .four th, .four td { border: 0; } .four th:first-child { grid-column: 1 / -1; padding-bottom: 0; } }
figure { margin: 1rem 0; }
figcaption { color: var(--soft); margin-top: 0.35rem; }
svg { display: block; width: 100%; height: auto; overflow: visible; }
svg text { font: 600 16px ui-sans-serif, system-ui, sans-serif; fill: var(--ink); }
.bars { margin: 1rem 0; max-width: 40rem; }
.bar { display: grid; grid-template-columns: 7rem 1fr 6.5rem; gap: 0.75rem; align-items: center; padding: 0.3rem 0; }
.bar .track { height: 1.1rem; background: var(--tint); }
.bar i { display: block; height: 100%; background: #8d8571; }
.bar b { text-align: right; font-variant-numeric: tabular-nums; }
.bar.best i { background: var(--pen); } .bar.best b { color: var(--pen); }
.bar.bad i { background: var(--warn); } .bar.bad b { color: var(--warn); }
@container (max-width: 24rem) { .bar { grid-template-columns: 1fr auto; } .bar .track { grid-column: 1 / -1; grid-row: 2; } }
.tray, .wall { display: flex; flex-wrap: wrap; gap: 3px; margin: 0.5rem 0 1rem; min-height: 1rem; }
.tray i { width: 1.1rem; height: 1.1rem; border-radius: 50%; background: var(--pen); }
.wall i, .legend i { width: 0.7rem; height: 0.7rem; display: inline-block; }
.good { background: #0b5f58; } .mixed { background: #d9a441; } .bad:is(i) { background: #fffdf7; border: 2px solid #a3341f; }
.legend { list-style: none; padding: 0; margin: 0 0 1rem; display: flex; flex-wrap: wrap; gap: 0.25rem 1.25rem; }
.legend i { margin-right: 0.4rem; }
button + button { margin-left: 0.5rem; }
.small { margin-top: 0.5rem; }
.quiet { color: var(--soft); }
tr.off td:last-child { color: var(--warn); font-weight: 700; }
.board { display: grid; gap: 0.5rem; margin: 1rem 0; }
.board .note { margin: 0 0 0.25rem; }
.board ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.board li { border: 1px solid #8d8571; padding: 0.4rem 0.75rem; }
.board li span { display: block; color: var(--soft); }
.board li.hit { border: 2px solid var(--warn); background: #fbeae5; }
.board li.dark { background: var(--ink); color: var(--sheet); } .board li.dark span { color: #d8d2c4; }
.question { font-weight: 600; white-space: pre-line; }
.answer { border: 1px solid #8d8571; padding: 0.9rem; display: flex; flex-direction: column; }
.answer h4 { margin: 0 0 0.25rem; font-size: 1rem; color: var(--soft); }
.answer p { white-space: pre-line; overflow-wrap: anywhere; flex: 1; }
.orders { display: flex; flex-wrap: wrap; gap: 0.5rem; } .orders button { margin: 0; }
.pair { display: grid; gap: 1.25rem; }
@container (min-width: 34rem) { .pair { grid-template-columns: 1fr 1fr; } .paper { padding: 1.75rem 2rem 2rem; } }
.source p { margin: 0; }
.source ul { margin: 0; padding-left: 1.2rem; }
.source { color: var(--soft); margin-top: 1.25rem; }
`;

"use strict";

// Applies only to the browser snapshot; never changes licenses on the server.
const originalRenderLicenses = renderLicenses;
function advancedRows(rows, filter, sort, now = Date.now()) {
  const deadline = row => row.expires_at ? Date.parse(row.expires_at) : NaN;
  const matches = row => {
    const expiry = deadline(row);
    switch (filter) {
      case "expired": return Number.isFinite(expiry) && expiry <= now;
      case "revoked": return Boolean(row.revoked_at);
      case "unbound": return !row.username;
      case "bound": return Boolean(row.username);
      case "hwid-bound": return Boolean(row.device_hash);
      case "hwid-free": return Boolean(row.username) && Object.hasOwn(row, "device_hash") && !row.device_hash;
      case "soon": return Number.isFinite(expiry) && expiry > now && expiry <= now + 7 * 86400000;
      case "month": return Number.isFinite(expiry) && expiry > now && expiry <= now + 30 * 86400000;
      case "never": return !row.expires_at;
      case "recoverable": return Boolean(row.key);
      case "legacy": return !row.key;
      case "used": return Boolean(row.last_login);
      case "unused": return !row.last_login;
      case "roblox": return (row.product || "roblox") === "roblox";
      case "fivem": return row.product === "fivem";
      case "freefire": return row.product === "freefire";
      default: return true;
    }
  };
  const textCompare = field => (a, b) => String(a[field] || "").localeCompare(String(b[field] || ""), "pt-BR");
  const compare = {
    "id-desc": (a, b) => Number(b.id) - Number(a.id),
    "id-asc": (a, b) => Number(a.id) - Number(b.id),
    "expiry-asc": (a, b) => (deadline(a) || Infinity) - (deadline(b) || Infinity),
    "expiry-desc": (a, b) => (deadline(b) || 0) - (deadline(a) || 0),
    label: textCompare("label"), user: textCompare("username"),
    login: (a, b) => (Date.parse(b.last_login) || 0) - (Date.parse(a.last_login) || 0),
  }[sort] || (() => 0);
  return rows.filter(matches).sort(compare);
}

renderLicenses = function () {
  const original = licenses;
  licenses = advancedRows(original, $("advanced-filter").value, $("advanced-sort").value);
  try { originalRenderLicenses(); } finally { licenses = original; }
  $("total").textContent = token ? original.length : "—";
  $("active").textContent = token ? original.filter(row => !blocked(row)).length : "—";
  $("bound").textContent = token ? original.filter(row => row.username).length : "—";
};
$("advanced-filter").onchange = renderLicenses;
$("advanced-sort").onchange = renderLicenses;
$("export-visible").onclick = () => {
  if (!token) return status("Conecte-se primeiro.", true);
  const query = $("search").value.trim().toLowerCase();
  const baseFilter = $("filter").value;
  const rows = advancedRows(licenses, $("advanced-filter").value, $("advanced-sort").value).filter(row =>
    [row.id, row.key, row.label, row.username].some(value => String(value || "").toLowerCase().includes(query)) &&
    (baseFilter === "all" || (baseFilter === "active" && !blocked(row)) || (baseFilter === "blocked" && blocked(row)) || (baseFilter === "bound" && row.username)));
  // CSV omits recoverable key text and neutralizes spreadsheet formulas.
  const safe = value => '"' + String(value ?? "").replace(/^[\t\r\n ]*[=+@-]/, "'$&").replaceAll('"', '""') + '"';
  const fields = ["id", "product", "label", "username", "created_at", "expires_at", "revoked_at", "last_login"];
  const csv = [fields.map(safe).join(","), ...rows.map(row => fields.map(field => safe(row[field])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "collins-licencas.csv"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status(rows.length + " licenças exportadas sem texto das keys.");
};

const selectedIds = new Set();
function visibleRows() {
  const query = $("search").value.trim().toLowerCase();
  const filter = $("filter").value;
  return advancedRows(licenses, $("advanced-filter").value, $("advanced-sort").value).filter(row =>
    [row.id, row.key, row.label, row.username].some(value => String(value || "").toLowerCase().includes(query)) &&
    (filter === "all" || (filter === "active" && !blocked(row)) || (filter === "blocked" && blocked(row)) || (filter === "bound" && row.username)));
}
function updateSelectionCount() { $("selection-count").textContent = selectedIds.size + " selecionadas"; }
const renderWithFilters = renderLicenses;
renderLicenses = function () {
  renderWithFilters();
  const visible = visibleRows();
  for (const [bodyId, product] of [["rows", "roblox"], ["rows-fivem", "fivem"], ["rows-freefire", "freefire"]]) {
    const matching = visible.filter(row => (row.product || "roblox") === product);
    Array.from($(bodyId).rows).forEach((tr, index) => {
      const license = matching[index];
      if (!license) return;
      const input = document.createElement("input");
      input.type = "checkbox"; input.checked = selectedIds.has(String(license.id));
      input.setAttribute("aria-label", "Selecionar licença " + license.id);
      input.onchange = () => { input.checked ? selectedIds.add(String(license.id)) : selectedIds.delete(String(license.id)); updateSelectionCount(); };
      tr.cells[0].prepend(input, document.createTextNode(" "));
    });
  }
  updateSelectionCount();
};
$("advanced-filter").onchange = renderLicenses;
$("advanced-sort").onchange = renderLicenses;
$("search").oninput = renderLicenses;
$("filter").onchange = renderLicenses;
$("select-visible").onclick = () => { if (!token) return status("Conecte-se primeiro.", true); for (const row of visibleRows()) selectedIds.add(String(row.id)); renderLicenses(); };
$("clear-selection").onclick = () => { selectedIds.clear(); renderLicenses(); };
$("logout").addEventListener("click", () => { selectedIds.clear(); updateSelectionCount(); for (const product of ["fivem", "freefire"]) { $("newkeys-" + product).textContent = ""; $("copy-" + product).classList.add("hidden"); } });

const showOriginalDetails = openDetails;
openDetails = function (license) {
  showOriginalDetails(license);
  $("detail-hwid").textContent = license.device_hash || "Sem vínculo ou indisponível";
  $("copy-hwid").disabled = !license.device_hash;
  $("set-hwid").disabled = !license.username;
  $("clear-specs").disabled = !license.username;
};
$("copy-hwid").onclick = async () => { try { if (selected?.device_hash) await navigator.clipboard.writeText(selected.device_hash); status("Hash de HWID copiado."); } catch { status("Não foi possível copiar o hash.", true); } };
$("set-hwid").onclick = async () => {
  if (!selected) return;
  const input = prompt("Informe o hash de HWID (64 caracteres hexadecimais):", selected.device_hash || "");
  if (input === null) return;
  const deviceHash = input.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(deviceHash)) return status("Hash de HWID inválido.", true);
  if (!confirm("Vincular esta conta ao hash informado?")) return;
  try { await action('/v1/admin/keys/' + selected.id + '/set-device', { deviceHash }, "HWID atualizado."); } catch (error) { status(error.message, true); }
};
function askExpiry() {
  const input = prompt("Data e hora de vencimento com fuso, por exemplo 2027-12-31T23:59:00-03:00:");
  if (input === null) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(input) || !Number.isFinite(Date.parse(input))) throw Error("Data inválida; inclua o fuso horário.");
  return new Date(input).toISOString();
}
$("set-expiry").onclick = async () => { if (!selected) return; try { const expiresAt = askExpiry(); if (expiresAt === undefined) return; if (!confirm("Definir vencimento para " + expiresAt + "?")) return; await action('/v1/admin/keys/' + selected.id + '/set-expiry', { expiresAt }, "Vencimento atualizado."); } catch (error) { status(error.message, true); } };
$("remove-expiry").onclick = async () => { if (!selected || !confirm("Remover o vencimento desta licença?")) return; try { await action('/v1/admin/keys/' + selected.id + '/set-expiry', { expiresAt: null }, "Vencimento removido."); } catch (error) { status(error.message, true); } };
$("clear-specs").onclick = async () => { if (!selected || !confirm("Limpar as especificações compartilhadas desta conta?")) return; try { await action('/v1/admin/keys/' + selected.id + '/clear-specs', {}, "Especificações removidas."); } catch (error) { status(error.message, true); } };

$("bulk-run").onclick = async () => {
  if (!token || !selectedIds.size) return status("Conecte-se e selecione licenças.", true);
  const op = $("bulk-operation").value;
  let endpoint = op, payload = {};
  try {
    if (op === "extend") {
      const input = prompt("Adicionar quantos dias?", "30"); if (input === null) return;
      const days = Number(input); if (!Number.isInteger(days) || days < 1 || days > 3650) throw Error("Informe de 1 a 3650 dias.");
      payload = { days };
    } else if (op === "rename") {
      const label = prompt("Nova identificação para as licenças selecionadas:"); if (label === null) return;
      if (label.length > 100) throw Error("Identificação muito longa."); payload = { label };
    } else if (op === "set-expiry") {
      const expiresAt = askExpiry(); if (expiresAt === undefined) return; payload = { expiresAt };
    } else if (op === "no-expiry") { endpoint = "set-expiry"; payload = { expiresAt: null }; }
    if (!confirm("Aplicar " + $("bulk-operation").selectedOptions[0].textContent + " a " + selectedIds.size + " licenças?")) return;
    $("bulk-run").disabled = true;
    let success = 0, failed = 0;
    for (const id of [...selectedIds]) {
      try { await api('/v1/admin/keys/' + id + '/' + endpoint, { method: 'POST', body: JSON.stringify(payload) }); selectedIds.delete(id); success++; }
      catch { failed++; }
      status(success + " concluídas; " + failed + " falharam. Aguarde...");
    }
    await refresh(); status(success + " concluídas; " + failed + " falharam. Falhas permanecem selecionadas.", failed > 0);
  } catch (error) { status(error.message, true); }
  finally { $("bulk-run").disabled = false; }
};

